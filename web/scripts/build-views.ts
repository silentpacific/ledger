// Works out every page's numbers from the latest scans and stores them in the database (web_views, web_site_index),
// so the website never downloads every store. Run after each scan by .github/workflows/views.yml:
//   SUPABASE_URL=... SUPABASE_SERVICE_KEY=... npx tsx scripts/build-views.ts [--dry-run]
// Stores in the not_featured table (plus NOT_FEATURED, comma-separated) are never put forward as examples.
import { getChanges, getPromotions, getSites, getSitesIn, type Site } from "../lib/data";
import { rememberNames } from "../lib/format";
import { buildAll } from "../lib/views";

async function notFeaturedTable(): Promise<string[]> {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return [];
  const res = await fetch(`${url}/rest/v1/not_featured?select=domain`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
  if (!res.ok) throw new Error(`not_featured: ${res.status} ${await res.text()}`);
  return ((await res.json()) as { domain: string }[]).map((r) => r.domain);
}

/** Row counts for the homepage's numbers strip (facts on record, changes caught, promotions logged). */
async function totals(): Promise<Record<string, number> | undefined> {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return undefined;
  const count = async (table: string, filter = "") => {
    const res = await fetch(`${url}/rest/v1/${table}?select=id${filter}`, { method: "HEAD", headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: "count=exact", Range: "0-0" } });
    const n = Number((res.headers.get("content-range") || "").split("/")[1]);
    return Number.isFinite(n) ? n : 0;
  };
  try {
    const [facts, changes, promotions] = await Promise.all([count("observations", "&status=eq.observed"), count("change_events"), count("promotions")]);
    return { facts, changes, promotions };
  } catch (e) { console.warn("totals skipped:", e); return undefined; }
}

/** Every live store with its facts. web_sites returns all of them in one database call, which ran past the
 * database's time limit at ~1,500 stores (28 Nov 2026), so with the service key we list the stores first and
 * fetch them 10 at a time (web_sites_in), 8 calls side by side. Local fixture builds still use web_sites. */
async function allSites(): Promise<Site[]> {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return getSites();
  // the database API returns at most 1,000 rows per request, so read the list a page at a time
  const domains: string[] = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${url}/rest/v1/domains?select=domain&scan_enabled=is.true&opted_out=not.is.true&order=domain&offset=${from}&limit=1000`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!res.ok) throw new Error(`domains: ${res.status} ${await res.text()}`);
    const page = ((await res.json()) as { domain: string }[]).map((r) => r.domain);
    domains.push(...page);
    if (page.length < 1000) break;
  }
  const chunks: string[][] = [];
  for (let i = 0; i < domains.length; i += 10) chunks.push(domains.slice(i, i + 10));
  const out: Site[][] = new Array(chunks.length);
  let next = 0;
  const worker = async () => {
    while (next < chunks.length) {
      const i = next++;
      for (let attempt = 1; ; attempt++) {
        try { out[i] = await getSitesIn(chunks[i]); break; }
        catch (e) { if (attempt >= 4) throw e; await new Promise((r) => setTimeout(r, 1500 * attempt)); }
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  const sites = out.flat();
  rememberNames(sites);
  return sites;
}

async function main() {
  const dry = process.argv.includes("--dry-run");
  const t0 = Date.now();
  const [sites, promos, changes] = await Promise.all([allSites(), getPromotions(), getChanges(365)]);
  const notFeatured = new Set([...(process.env.NOT_FEATURED || "").split(","), ...(await notFeaturedTable())].map((x) => x.trim()).filter(Boolean));
  const { index, views } = buildAll(sites, promos, changes, notFeatured, await totals());
  const size = (x: unknown) => JSON.stringify(x).length;
  const big = Object.entries(views).map(([k, v]) => [k, size(v)] as const).sort((a, b) => b[1] - a[1]).slice(0, 5);
  console.log(`${sites.length} stores, ${promos.length} promotions, ${changes.length} changes -> ${Object.keys(views).length} views; ` +
    `index ${(size(index) / 1e6).toFixed(2)} MB, views ${(size(views) / 1e6).toFixed(2)} MB; largest: ${big.map(([k, n]) => `${k} ${(n / 1e3).toFixed(0)} kB`).join(", ")}`);
  if (dry) { const fs = await import("node:fs"); fs.writeFileSync(process.env.VIEWS_OUT || "/tmp/views.json", JSON.stringify({ index, views })); return; }
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_KEY are needed to publish");
  const res = await fetch(`${url}/rest/v1/rpc/publish_web_data`, {
    method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_index: index, p_views: views }),
  });
  if (!res.ok) throw new Error(`publish failed: ${res.status} ${await res.text()}`);
  console.log("published", await res.json(), `in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
main().catch((e) => { console.error(e); process.exit(1); });
