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

/** The homepage's numbers strip, read from site_counters (db/016: real counts refreshed daily by pg_cron, stores on
 *  the site only). Live exact counts timed out on the big tables and showed 0, so they're never counted here. If the
 *  table can't be read or a counter is missing, the strip is left out rather than showing a made-up or zero number. */
async function totals(): Promise<Record<string, number> | undefined> {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return undefined;
  try {
    const res = await fetch(`${url}/rest/v1/site_counters?select=key,value`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!res.ok) throw new Error(`site_counters: ${res.status} ${await res.text()}`);
    const c = Object.fromEntries(((await res.json()) as { key: string; value: number }[]).map((r) => [r.key, Number(r.value)]));
    const facts = c.facts_on_record, promotions = c.promotions_logged, stores = c.stores_on_site, products = c.products_tracked;
    if (![facts, promotions, stores, products].every((n) => Number.isFinite(n) && n > 0)) throw new Error("site_counters incomplete");
    return { facts, promotions, stores, products };
  } catch (e) { console.warn("totals skipped:", e); return undefined; }
}

/** Every live store with its facts. web_sites returns all of them in one database call, which ran past the
 * database's time limit at ~1,500 stores (28 Nov 2026), so with the service key we list the stores first and
 * fetch them 10 at a time (web_sites_in), 8 calls side by side. Local fixture builds still use web_sites. */
async function allSites(): Promise<{ sites: Site[]; domains: string[] | null }> {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) return { sites: await getSites(), domains: null }; // local fixture builds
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
  const sites = (await inChunks(domains, 10, getSitesIn)).flat();
  rememberNames(sites);
  return { sites, domains };
}

// Runs fn over the list in chunks with 8 workers and retries, so no single database call gets big enough to time out.
async function inChunks<T>(list: string[], size: number, fn: (chunk: string[]) => Promise<T[]>): Promise<T[]> {
  const chunks: string[][] = [];
  for (let i = 0; i < list.length; i += size) chunks.push(list.slice(i, i + size));
  const out: T[][] = new Array(chunks.length);
  let next = 0;
  const worker = async () => {
    while (next < chunks.length) {
      const i = next++;
      for (let attempt = 1; ; attempt++) {
        try { out[i] = await fn(chunks[i]); break; }
        catch (e) { if (attempt >= 4) throw e; await new Promise((r) => setTimeout(r, 1500 * attempt)); }
      }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  return out.flat();
}

async function main() {
  const dry = process.argv.includes("--dry-run");
  const t0 = Date.now();
  const { sites, domains } = await allSites();
  // Promotions and changes are fetched 100 stores at a time: one call for every store timed out at ~2,000 stores.
  const [promos, changes] = await Promise.all(domains
    ? [inChunks(domains, 100, (d) => getPromotions(d)), inChunks(domains, 100, (d) => getChanges(365, d))]
    : [getPromotions(), getChanges(365)]);
  const notFeatured = new Set([...(process.env.NOT_FEATURED || "").split(","), ...(await notFeaturedTable())].map((x) => x.trim()).filter(Boolean));
  const { index, views } = buildAll(sites, promos, changes, notFeatured, await totals());
  const size = (x: unknown) => JSON.stringify(x).length;
  const big = Object.entries(views).map(([k, v]) => [k, size(v)] as const).sort((a, b) => b[1] - a[1]).slice(0, 5);
  console.log(`${sites.length} stores, ${promos.length} promotions, ${changes.length} changes -> ${Object.keys(views).length} views; ` +
    `index ${(size(index) / 1e6).toFixed(2)} MB, views ${(size(views) / 1e6).toFixed(2)} MB; largest: ${big.map(([k, n]) => `${k} ${(n / 1e3).toFixed(0)} kB`).join(", ")}`);
  if (dry) { const fs = await import("node:fs"); fs.writeFileSync(process.env.VIEWS_OUT || "/tmp/views.json", JSON.stringify({ index, views })); return; }
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SERVICE_KEY are needed to publish");
  // Publishing replaces every page row in one call; while scans are writing it sometimes hits the statement timeout, so retry.
  const body = JSON.stringify({ p_index: index, p_views: views });
  let res: Response;
  for (let attempt = 1; ; attempt++) {
    res = await fetch(`${url}/rest/v1/rpc/publish_web_data`, {
      method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body,
    });
    if (res.ok || attempt >= 4 || res.status < 500) break;
    console.log(`publish attempt ${attempt} failed (${res.status} ${(await res.text()).slice(0, 120)}); retrying`);
    await new Promise((r) => setTimeout(r, 15000 * attempt));
  }
  if (!res.ok) throw new Error(`publish failed: ${res.status} ${await res.text()}`);
  console.log("published", await res.json(), `in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  await saveSnapshot(url, key, views);
}
// Weekly copy of the headline figures (db/013), kept so pages can show "since last week". Same week = overwritten.
const SNAPSHOT_KEYS = (k: string) => ["counts", "medians", "overview", "industries"].includes(k) || k.startsWith("matrix:") || k.startsWith("weekly:");
function weekOf(d: Date): string {
  const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  m.setUTCDate(m.getUTCDate() - ((m.getUTCDay() + 6) % 7));
  return m.toISOString().slice(0, 10);
}
async function saveSnapshot(url: string, key: string, views: Record<string, unknown>) {
  const week = weekOf(new Date());
  const rows = Object.entries(views).filter(([k]) => SNAPSHOT_KEYS(k)).map(([k, data]) => ({ week, key: k, data, saved_at: new Date().toISOString() }));
  const res = await fetch(`${url}/rest/v1/web_view_snapshots?on_conflict=week,key`, {
    method: "POST", body: JSON.stringify(rows),
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
  });
  // A failed snapshot doesn't fail the run: the pages are already published.
  console.log(res.ok ? `snapshot saved: ${rows.length} views for the week of ${week}` : `snapshot NOT saved: ${res.status} ${(await res.text()).slice(0, 200)}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
