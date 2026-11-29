"""Quality rule for new stores (Rahul, 27 Nov 2026): a store added by discovery is kept on the site only if its
scan found at least 2 of the 4 key facts (returns window, change of mind, free-shipping minimum, standard delivery
fee). Stores below that are switched off (scan_enabled = false, reason in last_scan_error; their data is kept),
like any other switched-off store. Applies to stores created on or after QUALITY_SINCE that have a finished scan.
Run after scans by .github/workflows/views.yml. Usage: python quality_gate.py [--dry-run]
"""
from __future__ import annotations

import sys

import requests

from ledger_scanner import config, db

QUALITY_SINCE = "2026-11-27T13:00:00Z"
KEY_FACTS = ["policies.returns.period_days", "policies.returns.change_of_mind",
             "shipping.free_shipping_threshold", "shipping.standard_shipping_cost"]
MIN_KEY_FACTS = 2
REASON = f"quality: fewer than {MIN_KEY_FACTS} of the 4 key facts found (returns window, change of mind, free-shipping minimum, delivery fee)"


def key_fact_counts(ids: list[int]) -> tuple[set[int], dict[int, int]]:
    """Which of these stores have a finished scan, and how many different key facts each has.
    Reads every page of results (the database API returns at most 1,000 rows per request)."""
    scanned: set[int] = set()
    have: dict[int, set[str]] = {}
    for i in range(0, len(ids), 200):
        part = ",".join(map(str, ids[i:i + 200]))
        for s in db.get_all("scans", {"select": "domain_id", "domain_id": f"in.({part})", "status": "in.(complete,partial)"}):
            scanned.add(s["domain_id"])
        for f in db.get_all("publishable_facts", {"select": "domain_id,fact_key", "domain_id": f"in.({part})",
                                                  "status": "in.(observed,not_offered)", "fact_key": f"in.({','.join(KEY_FACTS)})"}):
            have.setdefault(f["domain_id"], set()).add(f["fact_key"])
    return scanned, {k: len(v) for k, v in have.items()}


def main() -> int:
    dry = "--dry-run" in sys.argv
    h = {"apikey": config.SUPABASE_SERVICE_KEY, "Authorization": f"Bearer {config.SUPABASE_SERVICE_KEY}", "Content-Type": "application/json"}
    base = config.SUPABASE_URL + "/rest/v1"
    new = db.get_all("domains", {"select": "id,domain", "scan_enabled": "eq.true", "created_at": f"gte.{QUALITY_SINCE}", "order": "id"})
    # Stores this rule switched off earlier come back once a later scan gives them enough key facts (only this rule's
    # switch-offs: stores off for their terms or any other reason are never switched back on here).
    gated = db.get_all("domains", {"select": "id,domain", "scan_enabled": "eq.false", "last_scan_error": f"eq.{REASON}",
                                   "created_at": f"gte.{QUALITY_SINCE}", "order": "id"})
    scanned, have = key_fact_counts([d["id"] for d in new + gated])
    off = [d for d in new if d["id"] in scanned and have.get(d["id"], 0) < MIN_KEY_FACTS]
    back = [d for d in gated if have.get(d["id"], 0) >= MIN_KEY_FACTS]
    kept = sum(1 for d in new if d["id"] in scanned) - len(off)
    print(f"{len(new)} new stores, {sum(1 for d in new if d['id'] in scanned)} scanned: {kept} meet the rule, "
          f"{len(off)} switched off; {len(back)} of {len(gated)} earlier switch-offs now meet it and are switched back on", flush=True)
    if not dry:
        for rows, patch in ((off, {"scan_enabled": False, "last_scan_error": REASON}),
                            (back, {"scan_enabled": True, "last_scan_error": None})):
            for i in range(0, len(rows), 200):
                part = ",".join(str(d["id"]) for d in rows[i:i + 200])
                r = requests.patch(f"{base}/domains?id=in.({part})", headers=h, timeout=60, json=patch)
                r.raise_for_status()
    return 0


if __name__ == "__main__":
    sys.exit(main())
