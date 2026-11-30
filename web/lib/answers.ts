import { weeklySentence } from "@/components/ThisWeek";
import type { Weekly } from "./views";
// Quotable facts and FAQs for each page (29 Nov 2026, for search and AI answers). Everything is written from live data:
// views.overview (one row per industry), matrix:<kind> (options per kind) and counts. Says WHAT the data shows and how
// fresh it is, never how facts are collected or checked (Rahul: method details stay private).
import { getCounts, getView } from "./data";
import { dateAU, money } from "./format";

export type QA = { q: string; a: string };
export type Answers = { lead: string; faqs: QA[] };
export type OvRow = { slug: string; name: string; n: number; fs: number | null; fsCov: number; fee: number | null; feeCov: number;
  ret: number | null; retCov: number; bnpl: number; offer: number; bf: number; shopify: number | null };
type Matrix = { total: number; all: { value: string; name: string; n: number; pct: number }[]; rows: { slug: string; name: string; n: number; vals: number[] }[]; cols: { name: string }[] };

const COVERAGE = 60; // a median is quoted only when at least 60% of the industry's stores state the value (lib/stats.ts rule)
const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const short = (name: string) => low(name.split(" & ")[0]);
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const n = (x: number) => x.toLocaleString("en-AU");

export async function base() {
  const [counts, rows] = await Promise.all([getCounts(), getView<OvRow[]>("overview")]);
  const asOf = dateAU(counts.latest || new Date());
  return { counts, rows: (rows ?? []).filter((r) => r.n > 0), asOf };
}
const withMedian = (rows: OvRow[], key: "fs" | "fee" | "ret", cov: "fsCov" | "feeCov" | "retCov") =>
  rows.filter((r) => r[key] != null && r[cov] >= COVERAGE) as (OvRow & Record<typeof key, number>)[];
const minBy = <T,>(xs: T[], f: (x: T) => number) => xs.reduce<T | undefined>((m, x) => (m === undefined || f(x) < f(m) ? x : m), undefined);
const maxBy = <T,>(xs: T[], f: (x: T) => number) => xs.reduce<T | undefined>((m, x) => (m === undefined || f(x) > f(m) ? x : m), undefined);
const weighted = (rows: OvRow[], f: (r: OvRow) => number) => {
  const tot = rows.reduce((a, r) => a + r.n, 0);
  return tot ? Math.round(rows.reduce((a, r) => a + f(r) * r.n, 0) / tot) : 0;
};

/** The Industries overview and the Benchmarks page. */
export async function industriesAnswers(): Promise<Answers> {
  const { counts, rows, asOf } = await base();
  const fs = withMedian(rows, "fs", "fsCov"), ret = withMedian(rows, "ret", "retCov"), fee = withMedian(rows, "fee", "feeCov");
  const fsLo = minBy(fs, (r) => r.fs), fsHi = maxBy(fs, (r) => r.fs), retHi = maxBy(ret, (r) => r.ret), retLo = minBy(ret, (r) => r.ret);
  const bn = maxBy(rows, (r) => r.bnpl), of = maxBy(rows, (r) => r.offer), feeLo = minBy(fee, (r) => r.fee);
  const lead = `As of ${asOf}, SentientLogs tracks ${n(counts.all)} Australian online stores across ${rows.length} industries.` +
    (fsLo ? ` ${fsLo.name} stores have the lowest median free-shipping minimum (${money(fsLo.fs)})` : "") +
    (bn ? `${fsLo ? "," : ""} and ${short(bn.name)} stores are the most likely to offer buy now, pay later (${bn.bnpl}%).` : ".");
  const faqs: QA[] = [];
  if (fsLo && fsHi) faqs.push({ q: "Which Australian online stores have the lowest free-shipping minimums?",
    a: `By industry, ${short(fsLo.name)} stores have the lowest median free-shipping minimum at ${money(fsLo.fs)}, and ${short(fsHi.name)} stores the highest at ${money(fsHi.fs)} (SentientLogs, ${asOf}).` });
  if (retHi && retLo) faqs.push({ q: "What is the typical returns window for Australian online stores?",
    a: `It depends on the industry: the median returns window ranges from ${retLo.ret} days for ${short(retLo.name)} stores to ${retHi.ret} days for ${short(retHi.name)} stores, across ${n(counts.all)} stores tracked by SentientLogs (${asOf}).` });
  if (feeLo) faqs.push({ q: "How much does standard delivery cost at Australian online stores?",
    a: `Median standard delivery fees by industry: ${fee.map((r) => `${short(r.name)} ${money(r.fee)}`).join(", ")} (SentientLogs, ${asOf}).` });
  faqs.push({ q: "How many Australian online stores offer buy now, pay later?",
    a: `About ${weighted(rows, (r) => r.bnpl)}% of the ${n(counts.all)} Australian online stores SentientLogs tracks offer at least one buy now, pay later option. ${bn ? `${bn.name} leads at ${bn.bnpl}%.` : ""}` });
  if (of) faqs.push({ q: "How many Australian online stores are running a sale right now?",
    a: `${weighted(rows, (r) => r.offer)}% of tracked stores have an offer running in the latest scans; ${short(of.name)} stores are the most likely to be on sale (${of.offer}%) (SentientLogs, ${asOf}).` });
  return { lead, faqs };
}

/** One industry's page. */
export async function industryAnswers(slug: string): Promise<Answers | null> {
  const { rows, asOf } = await base();
  const r = rows.find((x) => x.slug === slug);
  if (!r) return null;
  const who = `Australian ${short(r.name)} stores`;
  const parts = [
    r.fs != null && r.fsCov >= COVERAGE && `the median free-shipping minimum is ${money(r.fs)}`,
    r.ret != null && r.retCov >= COVERAGE && `the median returns window is ${r.ret} days`,
    `${r.bnpl}% offer buy now, pay later`,
    `${r.offer}% are running an offer`,
  ].filter(Boolean) as string[];
  const lead = `As of ${asOf}, across ${n(r.n)} ${who} tracked by SentientLogs, ${list(parts)}.`;
  const faqs: QA[] = [];
  if (r.fs != null && r.fsCov >= COVERAGE) faqs.push({ q: `What is the average free-shipping minimum for ${who}?`,
    a: `The median free-shipping minimum across ${n(r.n)} ${who} is ${money(r.fs)} (SentientLogs, ${asOf}).` });
  if (r.ret != null && r.retCov >= COVERAGE) faqs.push({ q: `How long do ${who} give you to return items?`,
    a: `The median returns window is ${r.ret} days across the ${who} SentientLogs tracks (${asOf}). Each store's own policy is on its page.` });
  if (r.fee != null && r.feeCov >= COVERAGE) faqs.push({ q: `How much is standard delivery at ${who}?`,
    a: `The median standard delivery fee is ${money(r.fee)} (SentientLogs, ${asOf}).` });
  faqs.push({ q: `Do ${who} offer Afterpay or other buy now, pay later options?`,
    a: `${r.bnpl}% of the ${n(r.n)} ${who} we track offer at least one buy now, pay later option at checkout (SentientLogs, ${asOf}).` });
  faqs.push({ q: `How many ${who} are on sale right now?`,
    a: `${r.offer}% have an offer running in the latest scans${r.bf ? `, and ${r.bf}% ran a Black Friday promotion` : ""} (SentientLogs, ${asOf}).` });
  if (r.shopify != null) faqs.push({ q: `What platform do most ${who} use?`,
    a: `${r.shopify}% of the ${who} whose platform we can identify run on Shopify (SentientLogs, ${asOf}).` });
  return { lead, faqs };
}

const KIND_WORDS: Record<string, { what: string; q: (o: string) => string }> = {
  payments: { what: "payment option", q: (o) => `Which Australian online stores accept ${o}?` },
  tech: { what: "tool", q: (o) => `How many Australian online stores use ${o}?` },
  platform: { what: "ecommerce platform", q: (o) => `How many Australian online stores run on ${o}?` },
  policy: { what: "policy", q: (o) => `How many Australian online stores offer ${low(o)}?` },
};

/** Payments, Tech, Platforms and Policies overviews. */
export async function facetAnswers(kind: string): Promise<Answers | null> {
  const [{ counts, rows, asOf }, m] = await Promise.all([base(), getView<Matrix>(`matrix:${kind}`)]);
  if (!m || !m.all.length) return null;
  const w = KIND_WORDS[kind] ?? KIND_WORDS.tech;
  const [a, b, c] = m.all;
  const lead = `As of ${asOf}, the most common ${w.what} among ${n(m.total)} Australian online stores tracked by SentientLogs is ${a.name} (${a.pct}%)` +
    (b ? `, followed by ${b.name} (${b.pct}%)${c ? ` and ${c.name} (${c.pct}%)` : ""}.` : ".");
  const faqs: QA[] = m.all.slice(0, 4).map((o) => ({ q: w.q(o.name),
    a: `${n(o.n)} of the ${n(m.total)} Australian online stores SentientLogs tracks (${o.pct}%) ${kind === "platform" ? "run on" : kind === "policy" ? "state" : kind === "payments" ? "accept" : "use"} ${o.name} (${asOf}). The full list is on its page.` }));
  if (kind === "payments") {
    const bn = maxBy(rows, (r) => r.bnpl);
    faqs.unshift({ q: "What share of Australian online stores offer buy now, pay later?",
      a: `About ${weighted(rows, (r) => r.bnpl)}% of the ${n(counts.all)} stores we track offer at least one buy now, pay later option${bn ? `; ${short(bn.name)} stores lead at ${bn.bnpl}%` : ""} (SentientLogs, ${asOf}).` });
  }
  if (m.rows.length && m.cols.length) {
    const top = m.cols[0].name, best = maxBy(m.rows, (r) => r.vals[0] ?? 0);
    if (best) faqs.push({ q: `Which industry uses ${top} the most?`, a: `${best.name}: ${best.vals[0]}% of its ${n(best.n)} tracked stores (SentientLogs, ${asOf}).` });
  }
  return { lead, faqs: faqs.slice(0, 6) };
}

/** The Promotions page. */
export async function promoAnswers(): Promise<Answers> {
  const { counts, rows, asOf } = await base();
  const of = maxBy(rows, (r) => r.offer), ofLo = minBy(rows, (r) => r.offer), bf = maxBy(rows, (r) => r.bf);
  const share = weighted(rows, (r) => r.offer);
  const lead = `As of ${asOf}, ${share}% of the ${n(counts.all)} Australian online stores tracked by SentientLogs have an offer running${of ? `, led by ${short(of.name)} stores (${of.offer}%)` : ""}.`;
  const faqs: QA[] = [
    { q: "How many Australian online stores are on sale right now?", a: `${share}% of the ${n(counts.all)} stores SentientLogs tracks have an offer running in the latest scans (${asOf}).` },
  ];
  if (of && ofLo) faqs.push({ q: "Which industries discount the most?", a: `${of.name} stores are the most likely to be running an offer (${of.offer}%); ${short(ofLo.name)} stores the least (${ofLo.offer}%) (SentientLogs, ${asOf}).` });
  if (bf && bf.bf) faqs.push({ q: "How many Australian online stores ran a Black Friday sale?", a: `${weighted(rows, (r) => r.bf)}% of tracked stores ran a Black Friday promotion; ${short(bf.name)} stores the most (${bf.bf}%) (SentientLogs, ${asOf}).` });
  const wk = weeklySentence(await getView<Weekly>("weekly:all"));
  if (wk) faqs.splice(1, 0, { q: "Did more Australian online stores go on sale this week?", a: `${wk} Only stores with an earlier scan are compared (SentientLogs).` });
  faqs.push({ q: "When do Australian online stores run sales?", a: "The promotions calendar on this page shows every offer we've seen, with the date it was first seen and when it ended, by industry." });
  return { lead, faqs };
}

/** About our data: what the figures are and how fresh, plus a ready-made citation. No method details. */
export async function aboutData(path: string) {
  const { counts, asOf } = await base();
  return { asOf, stores: counts.all, cite: `SentientLogs, ${asOf}. https://au.sentientlogs.com${path}` };
}
