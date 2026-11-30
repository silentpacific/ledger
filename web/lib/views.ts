// Page numbers worked out once, after each scan, by scripts/build-views.ts, and stored in web_views / web_site_index.
// Pages read only their own view, so no page ever downloads every store. Everything here must be plain JSON.
import type { Change, Promo, Site } from "./data";
import { filterSites, industryOf, promotionsFor } from "./data";
import {
  PROMO_TYPES, changeGroup, factLabel, dateAU, describeChange, changeValues, facets, isDiscount, label, list, maxPct, median, money, num, show, siteName, slug, val, WALLETS, facetHref,
} from "./format";
import { INDUSTRIES, industryName } from "./industries";
import { COVERAGE, groupStats } from "./stats";
import { PLUMBING, TECH_ORDER, techCategory } from "./tech";

export type FeedItem = { what?: string; at: string; tag: string; site: string; domain: string; i: string; ind: string; text: string; when: string; sig: string; from?: string; to?: string; offer?: boolean };
export type Card = { domain: string; name: string; industry: string; checked: string; rows: [string, string | null][]; peers: string[] };
/** One line of a stores table (sites list, industry page, list pages). */
export type StoreRow = {
  domain: string; name: string; industry: string;
  p: string | null; fs: number | null; ret: number | null; bn: string[]; lp: string | null; last: string;
};
export type IndexEntry = {
  domain: string; name: string; industry: string; pos: number; search: string; tags: string[];
  row: Omit<StoreRow, "domain" | "name" | "industry">; card: Card; last_scanned_at: string;
};
export type Bar = { label: string; n: number; text?: string; href?: string; color?: string };
export type Ref = { domain: string; name: string };
export type ChangeLine = { domain: string; store: string; text: string; at: string; i: string };

const DAY = 864e5;
const short = (d: string | Date) => dateAU(d, { day: "numeric", month: "short", year: "numeric" });
const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
export const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9% ]+/g, " ").replace(/\s+/g, " ").trim();
const latestOf = (xs: Site[]) => xs.reduce((a, s) => (s.last_scanned_at > a ? s.last_scanned_at : a), "");
const ref = (s: Site): Ref => ({ domain: s.domain, name: siteName(s) });
const changeLine = (c: Change, byDomain: Map<string, Site>): ChangeLine =>
  ({ domain: c.domain, store: siteName(c.domain), text: describeChange(c).text, at: c.at, i: industryOf(byDomain.get(c.domain) || {}) });
/** Scopes every filtered page is worked out for: all industries, then each industry. */
const SCOPES = ["all", ...INDUSTRIES.map((i) => i.slug)];
const scoped = (all: Site[], scope: string) => (scope === "all" ? all : filterSites(all, scope));
const coreCount = (s: Site) => ["shipping.free_shipping_threshold", "shipping.standard_shipping_cost", "policies.returns.period_days",
  "policies.returns.change_of_mind"].filter((k) => show(s, k) !== "Not stated").length;

// ---------- the per-store index ----------
function tagsOf(s: Site, fc: Record<string, any[]>): string[] {
  const out: string[] = [];
  for (const kind of ["payments", "tech", "platform", "policy"]) for (const f of fc[kind] || []) if (f.test(s)) out.push(`${kind}:${f.value}`);
  return out;
}

function cards(all: Site[], promos: Promo[], notFeatured: Set<string>): Map<string, Card> {
  const liveBest = new Map<string, Promo>();
  promos.filter((p) => p.live).forEach((p) => { const b = liveBest.get(p.domain); if (!b || maxPct(p) > maxPct(b) || (!isDiscount(b) && isDiscount(p))) liveBest.set(p.domain, p); });
  const peersBy = new Map<string, Site[]>(); // per industry, the most complete records first
  for (const s of all) peersBy.set(industryOf(s), [...(peersBy.get(industryOf(s)) || []), s]);
  for (const [k, xs] of peersBy) peersBy.set(k, xs.filter((x) => !notFeatured.has(x.domain)).sort((a, b) => coreCount(b) - coreCount(a)));
  const out = new Map<string, Card>();
  for (const s of all) {
    const fs = num(s, "shipping.free_shipping_threshold"), rd = num(s, "policies.returns.period_days");
    const offer = liveBest.get(s.domain);
    const tech = ((val(s, "tech_stack.technologies") as string[] | undefined) || []).filter((t) => !PLUMBING.has(techCategory(t)))
      .sort((a, b) => TECH_ORDER.indexOf(techCategory(a)) - TECH_ORDER.indexOf(techCategory(b))); // commerce tools before ad pixels
    const opt = (v: string) => (v === "Not stated" ? null : v);
    out.set(s.domain, {
      domain: s.domain, name: siteName(s), industry: industryName(industryOf(s)), checked: short(s.last_scanned_at),
      peers: (peersBy.get(industryOf(s)) || []).filter((x) => x.domain !== s.domain).slice(0, 2).map((x) => x.domain),
      rows: [
        ["Free shipping over", fs === undefined ? null : fs === 0 ? "Free on every order" : money(fs)],
        ["Standard delivery", opt(show(s, "shipping.standard_shipping_cost", (v) => money(v) ?? String(v)))],
        ["Returns window", rd === undefined ? null : `${rd} days`],
        ["Change of mind", opt(show(s, "policies.returns.change_of_mind"))],
        ["Buy now, pay later", list(s, "payments.bnpl_providers").map(label).join(", ") || null],
        ["Running now", offer ? `${offer.name}${offer.discount && !offer.name.toLowerCase().includes(offer.discount.toLowerCase().slice(0, 10)) ? `: ${offer.discount}` : ""}` : "No offer seen this week"],
        ["Tools", tech.length ? `${tech.slice(0, 2).join(", ")}${tech.length > 2 ? ` and ${tech.length - 2} more` : ""}` : null],
      ],
    });
  }
  return out;
}

export function buildIndex(all: Site[], promos: Promo[], notFeatured: Set<string>): IndexEntry[] {
  const fc = facets(all);
  const cs = cards(all, promos, notFeatured);
  return [...all].sort((a, b) => siteName(a).localeCompare(siteName(b))).map((s, pos) => {
    const fs = num(s, "shipping.free_shipping_threshold"), rd = num(s, "policies.returns.period_days"), lp = val(s, "loyalty.program"), p = val(s, "tech_stack.platform");
    return {
      domain: s.domain, name: siteName(s), industry: industryOf(s), pos, search: norm(`${siteName(s)} ${s.domain}`), tags: tagsOf(s, fc),
      row: { p: typeof p === "string" ? p : null, fs: fs ?? null, ret: rd ?? null, bn: list(s, "payments.bnpl_providers"),
        lp: typeof lp === "string" ? lp : null, last: s.last_scanned_at },
      card: cs.get(s.domain)!, last_scanned_at: s.last_scanned_at,
    };
  });
}

// ---------- homepage ----------
function feedItems(subset: Site[], promosAll: Promo[], changes: Change[]): FeedItem[] {
  const byDomain = new Map(subset.map((s) => [s.domain, s]));
  const promos = promotionsFor(promosAll, subset);
  const items: FeedItem[] = [];
  // only the changes the site reports (format.changeGroup): payments weekly, shipping/returns/warranty/loyalty/tech monthly
  for (const c of changes.filter((c) => c.confirmed)) {
    const s = byDomain.get(c.domain);
    const group = changeGroup(c.key);
    if (!s || !group) continue;
    const d = describeChange(c), v = changeValues(c);
    if (v.from && v.to && v.from === v.to) continue; // reads differently but shows the same: not a change worth reporting
    items.push({ what: factLabel(c.key), at: c.at, tag: group, site: siteName(c.domain), domain: c.domain, i: industryOf(s), ind: industryName(industryOf(s)),
      text: d.text.charAt(0).toUpperCase() + d.text.slice(1), when: `Seen ${short(c.at)}`, sig: d.significance,
      from: v.from || undefined, to: v.to || undefined });
  }
  // offers that started or ended at each store's latest scan, one row per store and direction (a homepage often shows
  // several product sales at once). Stores with an earlier scan only, so a store we've just started tracking doesn't
  // count as starting all its offers.
  const H = 36e5, at = (x: string) => new Date(x).getTime();
  const name = (p: Promo) => `${p.name}${p.discount && !p.name.toLowerCase().includes(p.discount.toLowerCase().slice(0, 12)) ? `: ${p.discount}` : ""}`;
  const best = (ps: Promo[]) => [...ps].sort((a, b) => maxPct(b) - maxPct(a))[0];
  for (const s of subset) {
    const L = at(s.last_scanned_at);
    if (at(s.first_scanned_at) > L - 20 * H) continue;
    const mine = promos.filter((p) => p.domain === s.domain && isDiscount(p));
    const seenNow = (p: Promo) => at(p.last_seen) >= L - 6 * H;
    const started = mine.filter((p) => seenNow(p) && at(p.first_seen) >= L - 20 * H);
    const ended = mine.filter((p) => !seenNow(p) && at(p.last_seen) >= L - 9 * DAY && at(p.first_seen) < L - 20 * H);
    const row = (ps: Promo[], verb: string, when: string, atx: string) => {
      const b = best(ps);
      items.push({ at: atx, tag: "Offers", site: siteName(s.domain), domain: s.domain, i: industryOf(s), ind: industryName(industryOf(s)),
        text: ps.length === 1 ? `${verb} an offer: ${name(b)}` : `${verb} ${ps.length} offers, including ${name(b)}`,
        when, sig: maxPct(b) >= 30 ? "High" : "Medium", offer: true });
    };
    if (started.length) row(started, "Started", `First seen ${short(best(started).first_seen)}`, best(started).first_seen);
    if (ended.length) row(ended, "Ended", `Last seen ${short(best(ended).last_seen)}`, s.last_scanned_at);
  }
  return items;
}
/** The feed shows this many items per industry (or overall); older ones are on each store's page. */
export const FEED_MAX = 1500;

function home(all: Site[], promosAll: Promo[], changes: Change[], cs: Map<string, Card>, notFeatured: Set<string>) {
  const byDomainAll = new Map(all.map((s) => [s.domain, s]));
  const allStats = groupStats(all, promosAll);
  const bnplSites = all.filter((s) => list(s, "payments.bnpl_providers").length);
  const afterpay = bnplSites.filter((s) => list(s, "payments.bnpl_providers").includes("afterpay")).length;
  const thresholds = all.map((s) => num(s, "shipping.free_shipping_threshold")).filter((x): x is number => x !== undefined);
  const groups = INDUSTRIES.map((i) => ({ i, xs: filterSites(all, i.slug) })).filter((g) => g.xs.length >= 5)
    .map((g) => ({ ...g, st: groupStats(g.xs, promotionsFor(promosAll, g.xs)) }));
  const mostOnSale = [...groups].sort((a, b) => (b.st.onSale.sort ?? 0) - (a.st.onSale.sort ?? 0))[0];
  const cheapestShip = groups.filter((g) => g.st.freeShipping.enough).sort((a, b) => (a.st.freeShipping.sort ?? 0) - (b.st.freeShipping.sort ?? 0))[0];
  const firstScan = new Map(all.map((s) => [s.domain, new Date(s.first_scanned_at).getTime()]));
  const newOffers = new Set(promosAll.filter((p) => p.live && isDiscount(p) && Date.now() - new Date(p.first_seen).getTime() < 7 * DAY
    && new Date(p.first_seen).getTime() - (firstScan.get(p.domain) ?? 0) > 36e5).map((p) => p.domain));
  const deepest = promosAll.filter((p) => p.live && isDiscount(p) && byDomainAll.has(p.domain)).sort((a, b) => maxPct(b) - maxPct(a))[0];
  const findings: { text: string; href: string }[] = [];
  if (mostOnSale) findings.push({ text: `${mostOnSale.i.name} has the most stores on sale right now: ${mostOnSale.st.onSale.text} of ${mostOnSale.xs.length}.`, href: `/promotions?industry=${mostOnSale.i.slug}` });
  if (cheapestShip) findings.push({ text: `${cheapestShip.i.name} has the lowest median free-shipping minimum, at ${cheapestShip.st.freeShipping.text}.`, href: `/benchmarks?industry=${cheapestShip.i.slug}#ship` });
  findings.push(newOffers.size
    ? { text: `${newOffers.size} ${newOffers.size === 1 ? "store has an offer" : "stores have offers"} we first saw in the last 7 days. With tracking this new, some may have been running before we started.`, href: "/promotions" }
    : deepest ? { text: `Deepest discount advertised right now: up to ${maxPct(deepest)}% at ${siteName(deepest.domain)}.`, href: `/sites/${deepest.domain}` }
    : { text: "No discounts are running at the moment.", href: "/promotions" });
  if (bnplSites.length) findings.push({ text: `Afterpay is the most common buy now, pay later option: ${Math.round((100 * afterpay) / bnplSites.length)}% of stores where we found one.`, href: "/payments/afterpay" });

  const overview = feedItems(all, promosAll, changes);
  const rank = (x: FeedItem) => (x.sig === "High" ? 2 : x.sig === "Medium" ? 1 : 0);
  const top = [...overview].sort((a, b) => rank(b) - rank(a) || (a.at < b.at ? 1 : -1)).slice(0, 6);
  const richest = (xs: Site[]) => [...xs].filter((s) => !notFeatured.has(s.domain)).sort((a, b) => Object.keys(b.facts).length - Object.keys(a.facts).length).slice(0, 3);
  const suggestions = [...groups].sort((a, b) => b.xs.length - a.xs.length).slice(0, 3)
    .map((g) => ({ name: g.i.name, sites: richest(g.xs).map(ref) })).filter((g) => g.sites.length >= 2);
  const fc = facets(all);
  const bnplRows: Bar[] = fc.payments.filter((x) => !["apple-pay", "google-pay", "paypal", "shop-pay"].includes(x.value))
    .map((x: any) => ({ label: x.name, n: x.n, text: `${x.n} of ${bnplSites.length}`, href: `/payments/${x.value}` }));
  const tools = fc.tech.filter((x) => !PLUMBING.has(techCategory(x.name))).slice(0, 8).map((x: any) => ({ value: x.value, name: x.name, n: x.n }));
  const complete = all.filter((s) => !notFeatured.has(s.domain) && coreCount(s) === 4).sort((a, b) => a.domain.localeCompare(b.domain));
  const start = (complete[new Date().getUTCDate() % Math.max(1, complete.length)] ?? all[0])?.domain; // a different full record each day
  const FAMOUS = ["lovisa.com.au", "koala.com", "adorebeauty.com.au", "princesspolly.com.au", "petcircle.com.au", "jbhifi.com.au"];
  const tryThese = FAMOUS.map((d) => byDomainAll.get(d)).filter((s): s is Site => !!s && s.domain !== start && coreCount(s) >= 2).slice(0, 3).map(ref);
  // the homepage's "which one is normal?" chart: returns windows in the biggest industry, and the most common window overall
  const biggest = [...groups].sort((a, b) => b.xs.length - a.xs.length)[0];
  const tally = (xs: Site[]) => { const m = new Map<number, number>(); xs.forEach((x) => { const d = num(x, "policies.returns.period_days"); if (d !== undefined) m.set(d, (m.get(d) || 0) + 1); }); return m; };
  const bh = biggest ? tally(biggest.xs) : new Map<number, number>();
  const bvals = [...bh.entries()].flatMap(([d, n]) => Array(n).fill(d));
  const retHist = biggest ? { slug: biggest.i.slug, name: biggest.i.name, n: bvals.length, median: median(bvals) ?? null,
    bins: [...bh.entries()].sort((a, b) => a[0] - b[0]) } : null;
  const retMode = [...tally(all).entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return {
    retHist, retMode, bnplPct: pct(bnplSites.length, all.length),
    total: all.length, industries: new Set(all.map(industryOf)).size,
    onSale: { text: allStats.onSale.text, sub: allStats.onSale.sub }, afterpay, bnplN: bnplSites.length,
    fsMedian: thresholds.length ? money(median(thresholds))! : "—", fsN: thresholds.length,
    findings, top, anyConfirmed: changes.some((c) => c.confirmed), bnplRows, tools, suggestions,
    start: start ? cs.get(start)! : null, tryThese: tryThese.map((t) => cs.get(t.domain)!),
  };
}

function feed(all: Site[], promosAll: Promo[], changes: Change[], scope: string) {
  const items = feedItems(scoped(all, scope), promosAll, changes).sort((a, b) => (a.at < b.at ? 1 : -1));
  const stores = new Map(items.map((i) => [i.domain, i.site]));
  // the What changed page's headline numbers (29 Nov 2026 redesign): store changes only, offers counted apart
  const ch = items.filter((i) => !i.offer);
  const cats = new Map<string, number>();
  ch.forEach((i) => cats.set(i.tag, (cats.get(i.tag) || 0) + 1));
  const summary = { changes: ch.length, stores: new Set(ch.map((i) => i.domain)).size, key: ch.filter((i) => i.sig === "High").length,
    offers: items.length - ch.length, byCat: [...cats.entries()].sort((a, b) => b[1] - a[1]),
    keys: ch.filter((i) => i.sig === "High").slice(0, 3) };
  return { items: items.slice(0, FEED_MAX), total: items.length, summary,
    stores: [...stores.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([domain, name]) => ({ domain, name })) };
}

// ---------- this week (30 Nov 2026) ----------
// What moved in each store's latest scan, compared like for like: only stores scanned in the last 7 days that also had
// an earlier scan count, so stores we only just started tracking don't look like changes.
function weekly(all: Site[], promosAll: Promo[], changes: Change[], scope: string) {
  const now = Date.now(), H = 36e5;
  const subset = scoped(all, scope);
  const latest = new Map(subset.map((s) => [s.domain, new Date(s.last_scanned_at).getTime()]));
  const compared = subset.filter((s) => {
    const L = latest.get(s.domain)!;
    return now - L < 7 * DAY && new Date(s.first_scanned_at).getTime() < L - 20 * H;
  });
  const dom = new Set(compared.map((s) => s.domain));
  const disc = promosAll.filter((p) => dom.has(p.domain) && isDiscount(p));
  const at = (x: string) => new Date(x).getTime();
  const seenNow = (p: Promo) => at(p.last_seen) >= latest.get(p.domain)! - 6 * H;
  const isNew = (p: Promo) => seenNow(p) && at(p.first_seen) >= latest.get(p.domain)! - 20 * H;
  const before = (p: Promo) => at(p.first_seen) < latest.get(p.domain)! - 20 * H && at(p.last_seen) >= latest.get(p.domain)! - 9 * DAY;
  const ended = (p: Promo) => before(p) && !seenNow(p);
  const best = (ps: Promo[]) => { const m = new Map<string, number>(); ps.forEach((p) => m.set(p.domain, Math.max(m.get(p.domain) ?? 0, maxPct(p)))); return m; };
  const nowM = best(disc.filter((p) => seenNow(p) && p.live)), beforeM = best(disc.filter(before));
  const newStores = new Set(disc.filter(isNew).map((p) => p.domain));
  const endedStores = new Set(disc.filter(ended).map((p) => p.domain));
  const depth = (m: Map<string, number>) => median([...m.values()].filter((x) => x > 0)) ?? null;
  const cut = now - 7 * DAY;
  // same rules as the What changed page: only reportable changes, and only where before and after read differently
  const ch = changes.filter((c) => {
    if (!c.confirmed || at(c.at) <= cut || !latest.has(c.domain) || !changeGroup(c.key)) return false;
    const v = changeValues(c);
    return !(v.from && v.to && v.from === v.to);
  });
  const cats = new Map<string, number>();
  ch.forEach((c) => { const k = changeGroup(c.key)!; cats.set(k, (cats.get(k) || 0) + 1); });
  const scans = compared.map((s) => latest.get(s.domain)!);
  const deepest = [...nowM.entries()].sort((a, b) => b[1] - a[1])[0];
  return {
    compared: compared.length, from: scans.length ? new Date(Math.min(...scans)).toISOString() : null,
    to: scans.length ? new Date(Math.max(...scans)).toISOString() : null,
    onSaleNow: nowM.size, onSaleBefore: beforeM.size,
    pctNow: pct(nowM.size, compared.length), pctBefore: pct(beforeM.size, compared.length),
    depthNow: depth(nowM), depthBefore: depth(beforeM), deepestPct: deepest?.[1] ?? null,
    newOffers: newStores.size, endedOffers: endedStores.size,
    changes: ch.length, changedStores: new Set(ch.map((c) => c.domain)).size,
    byCat: [...cats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5),
    // stores scanned this week for the first time only: they join the comparison after their next scan
    newlyTracked: subset.filter((s) => now - latest.get(s.domain)! < 7 * DAY).length - compared.length,
  };
}
export type Weekly = ReturnType<typeof weekly>;

// ---------- industries ----------
function industryPage(all: Site[], promosAll: Promo[], slug_: string) {
  const sites = all.filter((s) => industryOf(s) === slug_);
  const dom = new Set(sites.map((s) => s.domain));
  const live = promosAll.filter((p) => dom.has(p.domain) && p.live);
  const fs = sites.map((s) => num(s, "shipping.free_shipping_threshold")).filter((x): x is number => x !== undefined);
  const ret = sites.map((s) => num(s, "policies.returns.period_days")).filter((x): x is number => x !== undefined);
  const bnplSites = sites.filter((s) => list(s, "payments.bnpl_providers").length);
  const prov = new Map<string, number>();
  bnplSites.forEach((s) => list(s, "payments.bnpl_providers").forEach((p) => prov.set(p, (prov.get(p) || 0) + 1)));
  const best = new Map<string, Promo>();
  live.filter(isDiscount).forEach((p) => { const b = best.get(p.domain); if (!b || maxPct(p) > maxPct(b)) best.set(p.domain, p); });
  // charts for the redesigned page (28 Nov 2026): fixed bands so every industry reads the same way
  const band = (xs: number[], edges: [string, (x: number) => boolean][]) => edges.map(([l, t]) => [l, xs.filter(t).length] as [string, number]);
  const fee = sites.map((s) => num(s, "shipping.standard_shipping_cost")).filter((x): x is number => x !== undefined);
  const split = (key: string, order: [string, string][]) => { const m = new Map<string, number>();
    sites.forEach((s) => { const v = val(s, key); if (typeof v === "string") m.set(v, (m.get(v) || 0) + 1); });
    return order.map(([k, l]) => [l, m.get(k) || 0] as [string, number]).filter(([, n]) => n > 0); };
  const plat = new Map<string, number>();
  sites.forEach((s) => { const v = val(s, "tech_stack.platform"); if (typeof v === "string" && v.trim()) plat.set(v, (plat.get(v) || 0) + 1); });
  const offerSites = new Set(live.map((p) => p.domain));
  const deepest = new Map<string, number>();
  live.forEach((p) => deepest.set(p.domain, Math.max(deepest.get(p.domain) ?? 0, maxPct(p))));
  const dv = [...offerSites].map((d) => deepest.get(d) ?? 0);
  const kinds = new Map<string, Set<string>>();
  live.forEach((p) => { const k = p.type || "other"; if (!kinds.has(k)) kinds.set(k, new Set()); kinds.get(k)!.add(p.domain); });
  const charts = {
    fsBins: band(fs, [["Free", (x) => x === 0], ["< $75", (x) => x > 0 && x < 75], ["$75–99", (x) => x >= 75 && x < 100], ["$100–149", (x) => x >= 100 && x < 150],
      ["$150–199", (x) => x >= 150 && x < 200], ["$200–249", (x) => x >= 200 && x < 250], ["$250+", (x) => x >= 250]]),
    feeBins: band(fee, [["Free", (x) => x === 0], ["< $7", (x) => x > 0 && x < 7], ["$7–8.99", (x) => x >= 7 && x < 9], ["$9–9.99", (x) => x >= 9 && x < 10],
      ["$10–11.99", (x) => x >= 10 && x < 12], ["$12–14.99", (x) => x >= 12 && x < 15], ["$15+", (x) => x >= 15]]),
    retBins: band(ret, [["7 or less", (x) => x <= 7], ["8–14", (x) => x > 7 && x <= 14], ["15–28", (x) => x > 14 && x <= 28], ["29–30", (x) => x > 28 && x <= 30],
      ["31–59", (x) => x > 30 && x < 60], ["60–89", (x) => x >= 60 && x < 90], ["90+", (x) => x >= 90]]),
    fee: fee.length ? money(median(fee)) : null, feeN: fee.length, feeNum: fee.length ? median(fee) : null, fsNum: fs.length ? median(fs) : null,
    com: split("policies.returns.change_of_mind", [["conditional", "With conditions"], ["yes", "Yes"], ["no", "No"], ["online_only", "Online orders only"]]),
    payer: split("policies.returns.return_shipping_payer", [["customer", "Shopper"], ["conditional", "Depends"], ["merchant", "Store"]]),
    platforms: [...plat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6), platformN: [...plat.values()].reduce((a, b) => a + b, 0),
    offerN: offerSites.size, bf: new Set(live.filter((p) => /black friday|cyber/i.test(`${p.name} ${p.discount ?? ""}`)).map((p) => p.domain)).size,
    depth: band(dv, [["No %", (x) => x === 0], ["< 20%", (x) => x > 0 && x < 20], ["20–29%", (x) => x >= 20 && x < 30], ["30–39%", (x) => x >= 30 && x < 40],
      ["40–49%", (x) => x >= 40 && x < 50], ["50–59%", (x) => x >= 50 && x < 60], ["60%+", (x) => x >= 60]]),
    kinds: [...kinds.entries()].map(([k, v]) => [({ ...PROMO_TYPES, percent_off: "Percent off", dollar_off: "Dollar off", other: "Other" } as Record<string, string>)[k] ?? label(k), v.size] as [string, number]).sort((a, b) => b[1] - a[1]).slice(0, 8),
  };
  return {
    ...charts,
    n: sites.length, latest: latestOf(sites), liveN: live.length, bestN: best.size,
    deals: [...best.values()].sort((a, b) => maxPct(b) - maxPct(a)).slice(0, 8).map((p) => ({ domain: p.domain, store: siteName(p.domain), name: p.name, discount: p.discount })),
    fs: fs.length ? money(median(fs))! : null, fsN: fs.length, ret: ret.length ? median(ret)! : null, retN: ret.length,
    bnplN: bnplSites.length, prov: [...prov.entries()].sort((a, b) => b[1] - a[1]).map(([p, n]) => ({ label: label(p), n })),
  };
}

/** "What stands out" for each industry page: where it is highest or lowest of the industries (5+ stores; medians only where
 * at least COVERAGE of its stores state the value; ties don't count). Up to two, joined with "but" when one is good for
 * shoppers and the other isn't. Falls back to a sentence about the typical store. */
function standOut(views: Record<string, any>) {
  const ids = INDUSTRIES.map((i) => i.slug).filter((sl) => (views[`industry:${sl}`]?.n ?? 0) >= 5);
  const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
  type M = { key: string; get: (v: any) => number | null; high: string; low: string; goodHigh: boolean; fmt: (x: number) => string };
  const ok = (v: any, n: number) => n / Math.max(1, v.n) >= COVERAGE;
  const ms: M[] = [
    { key: "fs", get: (v) => (ok(v, v.fsN) ? v.fsNum : null), high: "The highest free-shipping minimum of any industry, at %", low: "The lowest free-shipping minimum of any industry, at %", goodHigh: false, fmt: (x) => money(x)! },
    { key: "fee", get: (v) => (ok(v, v.feeN ?? 0) ? v.feeNum : null), high: "The most expensive standard delivery of any industry, at %", low: "The cheapest standard delivery of any industry, at %", goodHigh: false, fmt: (x) => money(x)! },
    { key: "ret", get: (v) => (ok(v, v.retN) ? v.ret : null), high: "The longest returns windows of any industry: % is typical", low: "The shortest returns windows of any industry: % is typical", goodHigh: true, fmt: (x) => `${x} days` },
    { key: "bnpl", get: (v) => pct(v.bnplN, v.n), high: "The most stores offering buy now, pay later: %", low: "The fewest stores offering buy now, pay later: %", goodHigh: true, fmt: (x) => `${x}%` },
    { key: "sale", get: (v) => pct(v.offerN ?? 0, v.n), high: "The most stores running an offer this week: %", low: "The fewest stores running an offer this week: %", goodHigh: true, fmt: (x) => `${x}%` },
    { key: "bf", get: (v) => pct(v.bf ?? 0, v.n), high: "The most Black Friday sales, at % of stores", low: "The fewest Black Friday sales, at % of stores", goodHigh: true, fmt: (x) => `${x}%` },
  ];
  for (const sl of ids) {
    const v = views[`industry:${sl}`];
    const found: { text: string; good: boolean }[] = [];
    for (const m of ms) {
      const mine = m.get(v);
      if (mine === null || mine === undefined) continue;
      const others = ids.filter((x) => x !== sl).map((x) => m.get(views[`industry:${x}`])).filter((x): x is number => x !== null && x !== undefined);
      if (others.length < 3) continue;
      if (mine > Math.max(...others)) found.push({ text: m.high.replace("%", m.fmt(mine)), good: m.goodHigh });
      else if (mine < Math.min(...others)) found.push({ text: m.low.replace("%", m.fmt(mine)), good: !m.goodHigh });
    }
    let line: string | null = null;
    if (found.length >= 2) {
      const [a, b] = found;
      line = `${a.text}, ${a.good === b.good ? "and" : "but"} ${b.text.charAt(0).toLowerCase()}${b.text.slice(1)}.`;
    } else if (found.length === 1) line = `${found[0].text}.`;
    else if (v.ret != null && v.prov?.[0]) line = `The typical store here takes returns within ${v.ret} days${v.fs ? ` and offers free shipping over ${v.fs}` : ""}; ${v.prov[0].label} is the most common way to pay later.`;
    v.standOut = line;
  }
}

// ---------- payments, platforms, policies, tech ----------
function leadFor(all: Site[], test: (s: Site) => boolean) {
  return INDUSTRIES.map((i) => { const xs = filterSites(all, i.slug); return { i, p: pct(xs.filter(test).length, xs.length), n: xs.length }; })
    .filter((x) => x.n >= 5).sort((a, b) => b.p - a.p)[0];
}

function payments(all: Site[], changes: Change[], scope: string) {
  const industry = scope === "all" ? undefined : scope;
  const sites = scoped(all, scope);
  const byDomain = new Map(all.map((s) => [s.domain, s]));
  const bnpl = (s: Site) => list(s, "payments.bnpl_providers");
  const withBnpl = sites.filter((s) => bnpl(s).length);
  const options = facets(sites).payments || [];
  const combos = new Map<string, number>();
  withBnpl.forEach((s) => { const k = bnpl(s).map(label).sort().join(" + "); combos.set(k, (combos.get(k) || 0) + 1); });
  const dom = new Set(sites.map((s) => s.domain));
  const q = industry ? `?industry=${industry}` : "";
  const rows = options.map((o: any) => {
    const n = o.n as number, lead = leadFor(all, o.test);
    return { id: o.value, cells: {
      name: { text: o.name, sort: o.name, href: `/payments/${o.value}${q}` },
      n: { text: String(n), sort: n },
      share: { text: `${pct(n, sites.length)}%`, sort: pct(n, sites.length) },
      bnplShare: WALLETS.map(slug).includes(o.value)
        ? { text: "wallet", sort: null, muted: true }
        : { text: withBnpl.length ? `${pct(n, withBnpl.length)}%` : "–", sort: pct(n, withBnpl.length) },
      lead: { text: lead && !industry ? `${lead.i.name} (${lead.p}%)` : "–", sort: lead?.p ?? null, muted: !lead || !!industry },
    } };
  });
  return {
    n: sites.length, withBnpl: withBnpl.length,
    avg: withBnpl.length ? (withBnpl.reduce((a, s) => a + bnpl(s).length, 0) / withBnpl.length).toFixed(1) : "–",
    top: options[0] ? { name: options[0].name, n: (options[0] as any).n } : null, rows,
    options: options.map((o) => ({ name: o.name, value: o.value })),
    byInd: industry ? [] : INDUSTRIES.map((i) => { const xs = filterSites(all, i.slug); const b = xs.filter((s) => bnpl(s).length).length;
      return { label: i.name, n: pct(b, xs.length), text: `${pct(b, xs.length)}% · ${b} of ${xs.length}`, href: `/payments?industry=${i.slug}` }; })
      .filter((r) => !r.text.endsWith("of 0")),
    combos: [...combos.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6),
    changes: changes.filter((c) => c.key === "payments.bnpl_providers" && dom.has(c.domain)).slice(0, 12).map((c) => changeLine(c, byDomain)),
    represented: new Set(withBnpl.map(industryOf)).size,
  };
}

function facetIndex(all: Site[], kind: string, scope: string) {
  const industry = scope === "all" ? undefined : scope;
  const sites = scoped(all, scope);
  const options = facets(sites)[kind] || [];
  const q = industry ? `?industry=${industry}` : "";
  return {
    n: sites.length, options: options.map((o) => ({ name: o.name, value: o.value })),
    rows: options.map((o: any) => {
      const lead = leadFor(all, o.test);
      return { id: o.value, cells: {
        name: { text: o.name, sort: o.name, href: `${facetHref(kind, o.value)}${q}` },
        n: { text: String(o.n), sort: o.n },
        share: { text: `${pct(o.n, sites.length)}%`, sort: pct(o.n, sites.length) },
        lead: { text: lead && !industry ? `${lead.i.name} (${lead.p}%)` : "–", sort: lead?.p ?? null, muted: !lead || !!industry },
      } };
    }),
  };
}

/** One payment option, technology, platform or policy, across every industry; pages filter to one industry. */
function facetDetail(all: Site[], changes: Change[], f: any) {
  const byDomain = new Map(all.map((s) => [s.domain, s]));
  const counts: Record<string, { m: number; n: number }> = { all: { m: all.filter(f.test).length, n: all.length } };
  for (const i of INDUSTRIES) { const xs = filterSites(all, i.slug); counts[i.slug] = { m: xs.filter(f.test).length, n: xs.length }; }
  const value = f.value as string, kind = f.kind as string;
  const ch = changes.filter((c) => {
    if (kind === "payments") return c.key === "payments.bnpl_providers" && JSON.stringify([c.from, c.to]).toLowerCase().includes(value.replace(/-/g, "_"));
    if (kind === "tech") return c.key === "tech_stack.technologies" && JSON.stringify([c.from, c.to]).toLowerCase().includes(String(f.name).toLowerCase());
    return false;
  });
  const prospects = kind === "payments" ? all.filter((s) => !f.test(s) && list(s, "payments.bnpl_providers").length >= 2)
    .sort((a, b) => siteName(a).localeCompare(siteName(b))).map((s) => ({ ...ref(s), i: industryOf(s) })) : [];
  return { kind, value, name: f.name, cat: kind === "tech" ? techCategory(f.name) : null, counts,
    changes: ch.slice(0, 200).map((c) => changeLine(c, byDomain)), prospects };
}

function tech(all: Site[], changesAll: Change[], scope: string) {
  const industry = scope === "all" ? undefined : scope;
  const sites = scoped(all, scope), n = sites.length;
  const byDomain = new Map(all.map((s) => [s.domain, s]));
  const tools = facets(sites).tech as any[];
  const groups = new Map<string, any[]>();
  tools.forEach((t) => { const c = techCategory(t.name); groups.set(c, [...(groups.get(c) || []), t]); });
  const plat = new Map<string, number>();
  sites.forEach((s) => { const p = val(s, "tech_stack.platform"); const k = typeof p === "string" ? p : "Not detected"; plat.set(k, (plat.get(k) || 0) + 1); });
  const dom = new Set(sites.map((s) => s.domain));
  const changes = changesAll.filter((c) => c.confirmed && dom.has(c.domain) && (c.key === "tech_stack.technologies" || c.key === "tech_stack.platform"));
  const lead = (name: string) => {
    if (industry) return null;
    let best: { ind: string; pct: number } | null = null;
    for (const i of INDUSTRIES) {
      const xs = filterSites(all, i.slug);
      if (xs.length < 5) continue;
      const p = pct(xs.filter((s) => ((val(s, "tech_stack.technologies") as string[]) || []).includes(name)).length, xs.length);
      if (!best || p > best.pct) best = { ind: i.name, pct: p };
    }
    return best && best.pct > 0 ? best : null;
  };
  return {
    n, toolsN: tools.length,
    perSite: n ? (sites.reduce((a, s) => a + ((val(s, "tech_stack.technologies") as string[] | undefined)?.length || 0), 0) / n).toFixed(1) : "—",
    cats: TECH_ORDER.filter((c) => groups.has(c)).map((cat) => ({ cat, tools: groups.get(cat)!.map((t) => ({ value: t.value, name: t.name, n: t.n, lead: lead(t.name) })) })),
    plat: [...plat.entries()].sort((a, b) => b[1] - a[1]),
    changesN: changes.length, changes: changes.slice(0, 10).map((c) => changeLine(c, byDomain)),
  };
}

// ---------- benchmarks ----------
function benchmarks(all: Site[], scope: string) {
  const industry = scope === "all" ? undefined : scope;
  const sites = scoped(all, scope);
  const groups = INDUSTRIES.map((i) => ({ i, xs: filterSites(all, i.slug) })).filter((g) => g.xs.length);
  const series = (xs: Site[], key: string) => xs.map((s) => [s, num(s, key)] as const).filter(([, n]) => n !== undefined).sort((a, b) => a[1]! - b[1]!) as [Site, number][];
  const numeric = (id: string, key: string, fmt: (n: number) => string, color?: string, lowIsGood = true) => {
    const s = series(sites, key), m = median(s.map((x) => x[1]));
    const rows: Bar[] = industry
      ? s.map(([x, n]) => ({ label: siteName(x), n, text: fmt(n), href: `/sites/${x.domain}`, color: !color && m !== undefined ? ((lowIsGood ? n <= m : n >= m) ? "var(--accent)" : "var(--accent-light)") : undefined }))
      : groups.map(({ i, xs }) => {
          const v = series(xs, key), md = median(v.map((x) => x[1]));
          const ok = v.length / xs.length >= COVERAGE && md !== undefined;
          return { label: i.name, n: ok ? md! : 0, text: ok ? `${fmt(md!)} · ${v.length} of ${xs.length}` : `Not enough data · ${v.length} of ${xs.length}`, href: `/benchmarks?industry=${i.slug}#${id}` };
        });
    return { count: s.length, median: s.length ? fmt(m!) : null,
      low: s.length ? { v: fmt(s[0][1]), name: siteName(s[0][0]) } : null,
      high: s.length ? { v: fmt(s[s.length - 1][1]), name: siteName(s[s.length - 1][0]) } : null, rows };
  };
  const ret = series(sites, "policies.returns.period_days");
  const buckets = new Map<number, number>(); ret.forEach(([, n]) => buckets.set(n, (buckets.get(n) || 0) + 1));
  const bnplSites = sites.filter((s) => list(s, "payments.bnpl_providers").length);
  const fc = facets(sites);
  const loyal = (xs: Site[]) => xs.filter((s) => typeof val(s, "loyalty.program") === "string");
  return {
    n: sites.length, latest: latestOf(sites),
    ship: numeric("ship", "shipping.free_shipping_threshold", (n) => money(n)!),
    fee: numeric("fee", "shipping.standard_shipping_cost", (n) => money(n)!, "var(--blue)"),
    ret: {
      count: ret.length, buckets: [...buckets.entries()].sort((a, b) => b[0] - a[0]),
      names: industry ? Object.fromEntries([...buckets.keys()].map((d) => [d, ret.filter(([, n]) => n === d).map(([s]) => siteName(s)).join(", ")])) : {},
      byInd: industry ? [] : groups.map(({ i, xs }) => {
        const v = series(xs, "policies.returns.period_days"), md = median(v.map((x) => x[1]));
        const ok = v.length / xs.length >= COVERAGE && md !== undefined;
        return { label: i.name, n: ok ? md! : 0, text: ok ? `${md} days · ${v.length} of ${xs.length}` : `Not enough data · ${v.length} of ${xs.length}`, href: `/benchmarks?industry=${i.slug}#ret` };
      }),
    },
    pay: {
      count: bnplSites.length,
      rows: fc.payments.filter((x) => !["apple-pay", "google-pay", "paypal", "shop-pay"].includes(x.value))
        .map((x: any) => ({ label: x.name, n: x.n, text: `${pct(x.n, bnplSites.length)}%`, href: `/payments/${x.value}${industry ? `?industry=${industry}` : ""}` })),
      avg: bnplSites.length ? (bnplSites.reduce((a, s) => a + list(s, "payments.bnpl_providers").length, 0) / bnplSites.length).toFixed(1) : "—",
      byInd: industry ? [] : groups.map(({ i, xs }) => { const b = xs.filter((s) => list(s, "payments.bnpl_providers").length).length;
        return { label: i.name, n: pct(b, xs.length), text: `${pct(b, xs.length)}% · ${b} of ${xs.length}`, href: `/benchmarks?industry=${i.slug}#pay` }; }),
    },
    loy: {
      count: loyal(sites).length,
      tags: industry ? loyal(sites).map((s) => ({ domain: s.domain, program: String(val(s, "loyalty.program")), name: siteName(s) })) : [],
      byInd: industry ? [] : groups.map(({ i, xs }) => ({ label: i.name, n: pct(loyal(xs).length, xs.length), text: `${pct(loyal(xs).length, xs.length)}% · ${loyal(xs).length} of ${xs.length}`, href: `/benchmarks?industry=${i.slug}#loy` })),
    },
    tools: (fc.tech as any[]).filter((t) => !PLUMBING.has(techCategory(t.name))).slice(0, 9).map((t) => ({ value: t.value, name: t.name, pct: pct(t.n, sites.length) })),
  };
}

// ---------- sites list filters ----------
function filterOptions(all: Site[], promosAll: Promo[], scope: string) {
  const sites = scoped(all, scope);
  const fc = facets(sites);
  const has = (s: Site, p: string) => list(s, "payments.bnpl_providers").includes(p);
  const promos = promotionsFor(promosAll, sites);
  const out: Record<string, any> = {};
  for (const k of ["payments", "tech", "platform", "policy"]) out[k] = (fc[k] || []).map((x: any) => ({ value: x.value, name: x.name, n: x.n }));
  out.azNoHumm = sites.filter((s) => has(s, "afterpay") && has(s, "zip") && !has(s, "humm")).length;
  out.bf = new Set(promos.filter((p) => p.live && /black friday|cyber/i.test(`${p.name} ${p.discount}`)).map((p) => p.domain)).size;
  return out;
}

/** Everything the builder publishes: the per-store index and one view per page (and filter). */
export function buildAll(all: Site[], promos: Promo[], changes365: Change[], notFeatured: Set<string>, totals?: Record<string, number>) {
  const index = buildIndex(all, promos, notFeatured);
  const cs = new Map(index.map((x) => [x.domain, x.card]));
  const cut60 = Date.now() - 60 * DAY;
  const changes60 = changes365.filter((c) => new Date(c.at).getTime() > cut60);
  const views: Record<string, unknown> = {};
  const ind: Record<string, number> = {};
  all.forEach((s) => (ind[industryOf(s)] = (ind[industryOf(s)] || 0) + 1));
  views.counts = { all: all.length, ind, industries: Object.keys(ind).length, latest: latestOf(all) };
  views.medians = Object.fromEntries(INDUSTRIES.map((i) => {
    const xs = filterSites(all, i.slug);
    const m = (key: string) => median(xs.map((x) => num(x, key)).filter((n): n is number => n !== undefined)) ?? null;
    return [i.slug, { "shipping.free_shipping_threshold": m("shipping.free_shipping_threshold"), "shipping.standard_shipping_cost": m("shipping.standard_shipping_cost"),
      "policies.returns.period_days": m("policies.returns.period_days") }];
  }));
  views.home = { ...home(all, promos, changes60, cs, notFeatured), totals: totals ?? null };
  views.industries = { all: groupStats(all, promos), ind: Object.fromEntries(INDUSTRIES.map((i) => [i.slug, groupStats(filterSites(all, i.slug), promos)])) };
  for (const i of INDUSTRIES) views[`industry:${i.slug}`] = industryPage(all, promos, i.slug);
  standOut(views);
  const fcAll = facets(all);
  // overview pages (28 Nov 2026 redesign): for payments, tech, platforms and policies, the share of each industry's stores using
  // each of the most common options (the heat-map scorecard), plus every option's overall share for the bars and cards
  for (const kind of ["payments", "tech", "platform", "policy"]) {
    const opts = ((fcAll[kind] || []) as any[]).filter((o) => kind !== "tech" || !PLUMBING.has(techCategory(o.name)));
    const groups = INDUSTRIES.map((i) => ({ i, xs: filterSites(all, i.slug) })).filter((g) => g.xs.length > 0);
    const top = opts.slice(0, kind === "platform" ? 6 : 7);
    views[`matrix:${kind}`] = {
      total: all.length,
      all: opts.map((o) => ({ value: o.value, name: o.name, n: o.n, pct: pct(o.n, all.length) })),
      cols: top.map((o) => ({ value: o.value, name: o.name })),
      rows: groups.map(({ i, xs }) => ({ slug: i.slug, name: i.name, n: xs.length, vals: top.map((o) => pct(xs.filter(o.test).length, xs.length)) })),
    };
  }
  // the Industries overview (28 Nov 2026 redesign): one row per industry for the scorecard, dot charts and cards
  views.overview = INDUSTRIES.map((i) => {
    const v: any = views[`industry:${i.slug}`] ?? {};
    const n = v.n ?? 0, pc = (a: number) => (n ? Math.round((100 * a) / n) : 0);
    const shop = (v.platforms ?? []).find((p: [string, number]) => p[0] === "Shopify")?.[1] ?? 0;
    return { slug: i.slug, name: i.name, n, fs: v.fsNum ?? null, fsCov: pc(v.fsN ?? 0), fee: v.feeNum ?? null, feeCov: pc(v.feeN ?? 0),
      ret: v.ret ?? null, retCov: pc(v.retN ?? 0), bnpl: pc(v.bnplN ?? 0), offer: pc(v.offerN ?? 0), bf: pc(v.bf ?? 0),
      shopify: v.platformN ? Math.round((100 * shop) / v.platformN) : null, standOut: v.standOut ?? null,
      deep: v.offerN ? Math.round((100 * (v.depth ?? []).slice(5).reduce((a: number, d: [string, number]) => a + d[1], 0)) / v.offerN) : 0,
      topKind: v.kinds?.[0]?.[0] ?? null };
  });
  for (const sc of SCOPES) {
    views[`feed:${sc}`] = feed(all, promos, changes60, sc);
    views[`weekly:${sc}`] = weekly(all, promos, changes60, sc);
    views[`payments:${sc}`] = payments(all, changes365, sc);
    views[`tech:${sc}`] = tech(all, changes365, sc);
    views[`benchmarks:${sc}`] = benchmarks(all, sc);
    views[`platform:${sc}`] = facetIndex(all, "platform", sc);
    views[`policy:${sc}`] = facetIndex(all, "policy", sc);
    views[`filters:${sc}`] = filterOptions(all, promos, sc);
  }
  const fc = facets(all);
  views.facets = Object.entries(fc).filter(([k]) => k !== "segment").flatMap(([kind, xs]) => xs.map((x: any) => ({ kind, value: x.value, name: x.name, n: x.n })));
  for (const kind of ["payments", "tech", "platform", "policy"]) for (const f of fc[kind] || []) views[`facet:${kind}:${f.value}`] = facetDetail(all, changes365, f);
  views.compare = {
    suggestions: INDUSTRIES.map((i) => ({ name: i.name, sites: filterSites(all, i.slug).filter((x) => !notFeatured.has(x.domain))
      .sort((a, b) => Object.keys(b.facts).length - Object.keys(a.facts).length).slice(0, 3).map(ref) })).filter((g) => g.sites.length >= 2),
  };
  return { index, views };
}
