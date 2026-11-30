"""After a scan of every store: did it actually reach them? (30 Nov 2026, after runs silently covered 1,000 of 2,151
stores and a weekly job couldn't finish.) Counts stores with a scan_costs row since the run started against the stores
switched on, prints the numbers and exits 5 (so GitHub emails Rahul) when fewer than MIN_SHARE were reached.
Usage: python coverage_check.py <run start, ISO time>
"""
from __future__ import annotations

import sys

from ledger_scanner import db

MIN_SHARE = 0.90


def main() -> int:
    since = sys.argv[1]
    enabled = {r["domain"] for r in db.get_all("domains", {"select": "domain", "scan_enabled": "eq.true", "order": "id"})}
    rows = db.get_all("scan_costs", {"select": "domain,outcome", "created_at": f"gte.{since}", "order": "created_at"})
    reached = {r["domain"] for r in rows}
    stored = {r["domain"] for r in rows if r.get("outcome") == "stored"}
    share = len(reached & enabled) / max(1, len(enabled))
    print(f"Coverage since {since}: {len(reached & enabled)} of {len(enabled)} switched-on stores reached ({share:.0%}), "
          f"{len(stored & enabled)} stored")
    if share < MIN_SHARE:
        missing = sorted(enabled - reached)
        print(f"LOW COVERAGE: {len(missing)} stores not reached, e.g. {', '.join(missing[:20])}")
        return 5
    return 0


if __name__ == "__main__":
    sys.exit(main())
