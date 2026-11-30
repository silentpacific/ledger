import Link from "next/link";
import { KeyFact, PageFaq, AboutData } from "@/components/Answers";
import { base } from "@/lib/answers";
import Header from "@/components/Header";
import IndustryFilter from "@/components/IndustryFilter";
import FilterSelect from "@/components/FilterSelect";
import FilterSearch from "@/components/FilterSearch";
import ComingSoon from "@/components/ComingSoon";
import { HBars, PairColumns } from "@/components/charts";
import { getCounts, getView } from "@/lib/data";
import { CHANGE_GROUPS, dateAU, type ChangeGroup } from "@/lib/format";
import { industryName } from "@/lib/industries";
import { FEED_MAX, type FeedItem, type Ref } from "@/lib/views";
import { pageSchema } from "@/lib/schema";
import { JsonLd } from "@/components/ui";
import "../home.css";

export const revalidate = 3600;
export const metadata = {
  title: "What changed",
  description: "Which Australian online stores started or ended offers and changed their payment options, shipping, returns, warranty, loyalty or technology, week by week, with what they said before and after.",
  alternates: { canonical: "/changes" },
};

type FeedView = { items: FeedItem[]; total: number; stores: Ref[] };

// What changed (30 Nov 2026 redesign, second pass). Every number on the page is counted from the same list of changes
// (feed:<industry>) for the chosen period, so the cards, charts and tables always agree.
const PER = 50;
const DAY = 864e5;
const PERIODS = [
  { value: "week", label: "This week", days: 7 },
  { value: "month", label: "Last 30 days", days: 30 },
  { value: "60", label: "Last 60 days", days: 60 },
] as const;
const POLICY: ChangeGroup[] = ["Shipping", "Returns", "Warranty"];
const OTHER: ChangeGroup[] = ["Payments", "Loyalty", "Technology"];
const n_ = (x: number) => x.toLocaleString("en-AU");
const plural = (n: number, one: string, many: string) => `${n_(n)} ${n === 1 ? one : many}`;
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const short = (t: number) => dateAU(new Date(t).toISOString(), { day: "numeric", month: "short" });

export default async function Changes({ searchParams }: {
  searchParams: Promise<{ f?: string; industry?: string; site?: string; fp?: string; p?: string }>;
}) {
  const { f, industry, site, fp, p = "week" } = await searchParams;
  const [fv, counts] = await Promise.all([getView<FeedView>(`feed:${industry || "all"}`), getCounts()]);
  const feed = fv ?? { items: [], total: 0, stores: [] };
  const period = PERIODS.find((x) => x.value === p) ?? PERIODS[0];
  const now = Date.now(), since = now - period.days * DAY;
  const ms = (i: FeedItem) => new Date(i.at).getTime();
  const inPeriod = feed.items.filter((i) => ms(i) >= since);
  const kind = CHANGE_GROUPS.find((g) => g.toLowerCase() === (f || "").toLowerCase());
  const ofKind = inPeriod.filter((i) => !kind || i.tag === kind);
  const items = ofKind.filter((i) => !site || i.domain === site);
  const ind = industry ? industryName(industry) : "";
  const who = ind ? `${ind.toLowerCase()} stores` : "Australian online stores";
  const { asOf } = await base();

  // the headline numbers, all from inPeriod
  const started = inPeriod.filter((i) => i.tag === "Offers" && i.text.startsWith("Started"));
  const ended = inPeriod.filter((i) => i.tag === "Offers" && i.text.startsWith("Ended"));
  const policy = inPeriod.filter((i) => POLICY.includes(i.tag as ChangeGroup));
  const other = inPeriod.filter((i) => OTHER.includes(i.tag as ChangeGroup));
  const stores = new Set(inPeriod.map((i) => i.domain)).size;
  const cards: [string, string, string][] = [
    [n_(started.length), started.length === 1 ? "store started an offer" : "stores started offers", "Checked weekly"],
    [n_(ended.length), ended.length === 1 ? "store ended an offer" : "stores ended offers", "Checked weekly"],
    ...(policy.length ? [[n_(policy.length), policy.length === 1 ? "policy change" : "policy changes", "Shipping, returns, warranty"] as [string, string, string]] : []),
    ...(other.length ? [[n_(other.length), other.length === 1 ? "other change" : "other changes", "Payments, loyalty, technology"] as [string, string, string]] : []),
  ];
  const moves = [
    started.length ? `${plural(started.length, "store", "stores")} started offers` : "",
    ended.length ? `${plural(ended.length, "store", "stores")} ended offers` : "",
    policy.length ? plural(policy.length, "policy change", "policy changes") : "",
    other.length ? `${plural(other.length, "change", "changes")} to payments, loyalty or technology` : "",
  ].filter(Boolean);
  const when = period.value === "week" ? "This week" : `In the ${period.label.toLowerCase()}`;
  const lead = inPeriod.length
    ? `${when}, ${list(moves)}${stores ? `, across ${plural(stores, "store", "stores")}` : ""}.`
    : "Nothing has changed in this period yet.";
  const keyFact = inPeriod.length
    ? `In the ${period.value === "week" ? "week" : period.label.toLowerCase().replace("last ", "")} to ${asOf}, among the ${who} tracked by SentientLogs, ${list(moves)}.`
    : "";
  // key call-outs: changes shoppers notice (returns window, free-shipping minimum, delivery fee, BNPL, loyalty...)
  const callouts = [...policy, ...other].filter((i) => i.sig === "High" && i.from && i.to).slice(0, 3);

  // charts: changes by kind (this period), and offers started/ended week by week (the last 8 weeks)
  const byKind = CHANGE_GROUPS.map((g) => [g, inPeriod.filter((i) => i.tag === g).length] as [string, number]);
  const weeks: [string, number, number][] = [];
  for (let w = 7; w >= 0; w--) {
    const to = now - w * 7 * DAY, from = to - 7 * DAY;
    const inW = (i: FeedItem) => ms(i) >= from && ms(i) < to;
    weeks.push([short(to - DAY), feed.items.filter((i) => inW(i) && i.text.startsWith("Started")).length,
      feed.items.filter((i) => inW(i) && i.text.startsWith("Ended")).length]);
  }
  const weeksWithData = weeks.filter(([, a, b]) => a + b > 0).length;

  // how stores changed: identical before -> after moves grouped, with the number of stores making each
  const groups = new Map<string, { tag: string; what: string; from: string; to: string; n: number }>();
  for (const i of ofKind) {
    if (i.offer || !i.from || !i.to) continue;
    const k = [i.tag, i.what, i.from, i.to].join("|");
    const g = groups.get(k) ?? { tag: i.tag, what: i.what ?? "", from: i.from, to: i.to, n: 0 };
    g.n++; groups.set(k, g);
  }
  const grouped = [...groups.values()].sort((a, b) => b.n - a.n).slice(0, 20);

  const pages = Math.max(1, Math.ceil(items.length / PER)), page = Math.min(Math.max(1, Number(fp) || 1), pages);
  const keep = { p: p === "week" ? undefined : p, f: kind?.toLowerCase(), industry, site };
  const q = (o: Record<string, string | undefined>) => {
    const all = { ...keep, ...o };
    const s = new URLSearchParams(Object.entries(all).filter(([, x]) => x) as [string, string][]).toString();
    return `/changes${s ? `?${s}` : ""}`;
  };
  const storeOpts = [...new Map(ofKind.map((i) => [i.domain, i.site])).entries()].sort((a, b) => a[1].localeCompare(b[1]));

  return (
    <div className="h ov i-page">
      <Header />
      <JsonLd data={pageSchema({ type: "CollectionPage", name: "What changed at Australian online stores", path: "/changes", crumbs: [["What changed"]] })} />
      <main>
        <section className="h-col" style={{ paddingTop: 48, paddingBottom: 8 }}>
          <p className="h-eye">What changed{ind ? ` · ${ind}` : ""}</p>
          <h1 style={{ margin: 0, fontSize: "clamp(36px, 4vw, 48px)", lineHeight: 1.05, letterSpacing: "-1.6px", fontWeight: 800 }}>What changed at {who}</h1>
          <nav className="ch-periods" aria-label="Period">
            {PERIODS.map((x) => (
              <Link key={x.value} scroll={false} href={q({ p: x.value === "week" ? undefined : x.value, fp: undefined })}
                className={x.value === period.value ? "on" : ""} aria-current={x.value === period.value ? "page" : undefined}>
                <b>{x.label}</b><small>{short(now - x.days * DAY)} – {short(now)}</small>
              </Link>
            ))}
          </nav>
          <p className="i-stand" style={{ marginTop: 20 }}>{lead}</p>
          {keyFact && <KeyFact text={keyFact} />}
        </section>

        <section className="h-col" style={{ paddingTop: 8 }}>
          <IndustryFilter path="/changes" counts={counts} industry={industry} keep={{ p: keep.p }} />
          <div className="ch-cards">
            {cards.map(([big, lab, sub]) => <div key={lab} className="ch-card"><b>{big}</b><span>{lab}</span><small>{sub}</small></div>)}
          </div>
          <p className="ch-note">Offers and payment options are checked every week; shipping, returns, warranty, loyalty and technology every month.</p>
        </section>

        {callouts.length > 0 && (
          <div className="h-col" style={{ marginTop: 32 }}>
            <div className="ov-dark" aria-labelledby="km-h">
              <h2 id="km-h" className="h-h2" style={{ fontSize: 26, color: "#FFFFFF", margin: 0 }}>Worth knowing</h2>
              <div className="ch-keys">
                {callouts.map((k, n) => (
                  <Link key={n} href={`/sites/${k.domain}`} className="ch-key">
                    <span className="ch-meta">{k.ind} · {dateAU(k.at, { day: "numeric", month: "short" })}</span>
                    <b>{k.site}</b>
                    <span className="ch-what">{k.text}</span>
                    <span className="ch-ft"><s>{k.from}</s><em>to</em><mark>{k.to}</mark></span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        )}

        {inPeriod.length > 0 && (
          <section className="h-col ch-charts" aria-label="Charts">
            <div className="i-panel">
              <h2>Changes by kind</h2>
              <p className="ch-sub2">{period.label}, {who}</p>
              <HBars rows={byKind.filter(([, n]) => n > 0)} of={Math.max(...byKind.map(([, n]) => n))} colors="#0F172A" pct={false} />
            </div>
            <div className="i-panel">
              <h2>Offers started and ended, week by week</h2>
              <p className="ch-sub2">{weeksWithData >= 2 ? "Stores, weeks ending on the date shown" : `Stores. This chart fills in as the weeks add up: ${weeksWithData === 1 ? "one week" : "no weeks"} of offer changes so far.`}</p>
              <PairColumns data={weeksWithData >= 2 ? weeks : weeks.slice(-1)} names={["Started", "Ended"]} colors={["#FACC15", "#94A3B8"]} label="Stores starting and ending offers by week" />
            </div>
          </section>
        )}

        <section id="feed" className="h-col" style={{ paddingTop: 48, paddingBottom: 48 }}>
          <div className="ch-filters">
            <FilterSelect label="Kind of change" param="f" value={kind?.toLowerCase() ?? ""} path="/changes" query={keep} reset={["site", "fp"]}
              options={[{ value: "", label: `Any (${n_(inPeriod.length)})` }, ...byKind.filter(([, n]) => n).map(([g, n]) => ({ value: g.toLowerCase(), label: `${g} (${n_(n)})` }))]} width={220} />
            <FilterSearch label="Store" param="site" value={site} path="/changes" query={keep}
              options={storeOpts.map(([domain, name]) => ({ value: domain, label: name }))} width={260} />
          </div>

          {grouped.length > 0 && (
            <>
              <h2 className="h-h2" style={{ fontSize: 24, margin: "32px 0 0" }}>How stores changed</h2>
              <p className="ch-sub2">The same change at several stores is shown once, with the number of stores that made it.</p>
              <div className="ch-table-wrap">
                <table className="t ch-table">
                  <thead><tr><th>Kind</th><th>What</th><th>Before</th><th>After</th><th style={{ textAlign: "right" }}>Stores</th></tr></thead>
                  <tbody>
                    {grouped.map((g, n) => (
                      <tr key={n}>
                        <td><span className="ch-tag">{g.tag}</span></td>
                        <td>{g.what}</td>
                        <td><s>{g.from}</s></td>
                        <td><mark>{g.to}</mark></td>
                        <td style={{ textAlign: "right", fontWeight: 700 }}>{n_(g.n)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 12, marginTop: 40 }}>
            <h2 className="h-h2" style={{ margin: 0, fontSize: 24 }}>Every change, store by store</h2>
            <ComingSoon label="Alert me on changes" />
          </div>
          <p className="ch-sub2">{plural(items.length, "change", "changes")}{kind ? ` · ${kind.toLowerCase()}` : ""}{site ? ` · ${storeOpts.find(([d]) => d === site)?.[1] ?? site}` : ""}</p>

          {items.length === 0
            ? <p className="h-lede" style={{ marginTop: 20 }}>Nothing matches these filters in this period. Try a longer period, another kind of change or all industries.</p>
            : (
              <div className="ch-table-wrap">
                <table className="t ch-table">
                  <thead><tr><th>Store</th><th>Kind</th><th>What changed</th><th>Before</th><th>After</th><th>Seen</th></tr></thead>
                  <tbody>
                    {items.slice((page - 1) * PER, page * PER).map((i, n) => (
                      <tr key={n}>
                        <td><Link href={`/sites/${i.domain}`} className="ch-store">{i.site}</Link>{!industry && <span className="ch-sub">{i.ind}</span>}</td>
                        <td><span className="ch-tag">{i.tag}</span></td>
                        <td>{i.text}</td>
                        <td>{i.from && !i.offer ? <s>{i.from}</s> : ""}</td>
                        <td>{i.to && !i.offer ? <mark>{i.to}</mark> : ""}</td>
                        <td className="ch-date">{dateAU(i.at, { day: "numeric", month: "short" })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          {pages > 1 && (
            <nav aria-label="Pages" style={{ display: "flex", gap: 10, justifyContent: "center", alignItems: "center", marginTop: 28, flexWrap: "wrap" }}>
              <span style={{ fontSize: 14, color: "#64748B" }}>{(page - 1) * PER + 1}–{Math.min(page * PER, items.length)} of {n_(items.length)}</span>
              {page > 1 && <Link scroll={false} className="h-btn" style={{ height: 42 }} href={q({ fp: page > 2 ? String(page - 1) : undefined }) + "#feed"} rel="prev">Newer</Link>}
              {page < pages && <Link scroll={false} className="h-btn" style={{ height: 42 }} href={q({ fp: String(page + 1) }) + "#feed"} rel="next">Older</Link>}
            </nav>
          )}
          {feed.total > FEED_MAX && <p style={{ textAlign: "center", fontSize: 13, color: "#64748B", marginTop: 14 }}>Showing the latest {n_(FEED_MAX)} changes. Each store's page has its full history.</p>}
        </section>

        <PageFaq faqs={[
          { q: "How many Australian online stores started a sale this week?", a: started.length && period.value === "week" ? `${plural(started.length, "store", "stores")} tracked by SentientLogs started an offer in the week to ${asOf}, and ${plural(ended.length, "store", "stores")} ended one.` : `See the cards at the top of this page for the period you choose (SentientLogs, ${asOf}).` },
          { q: "How often are stores checked for changes?", a: "Offers and payment options every week; shipping, returns, warranty, loyalty and technology every month." },
          { q: "How can I follow one store?", a: "Pick it in the Store filter, or open the store's page: its change history lists every change with the date and what it said before and after." },
        ]} />
        <AboutData path="/changes" />
      </main>
    </div>
  );
}
