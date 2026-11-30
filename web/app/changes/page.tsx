import Link from "next/link";
import { ThisWeek } from "@/components/ThisWeek";
import { KeyFact, PageFaq, AboutData } from "@/components/Answers";
import { base } from "@/lib/answers";
import Header from "@/components/Header";
import IndustryFilter from "@/components/IndustryFilter";
import FilterSelect from "@/components/FilterSelect";
import FilterSearch from "@/components/FilterSearch";
import ComingSoon from "@/components/ComingSoon";
import { getCounts, getView } from "@/lib/data";
import { CHANGE_GROUPS, GROUP_CADENCE, dateAU } from "@/lib/format";
import { industryName } from "@/lib/industries";
import { FEED_MAX, type FeedItem, type Ref } from "@/lib/views";
import { pageSchema } from "@/lib/schema";
import { JsonLd } from "@/components/ui";
import "../home.css";

export const revalidate = 3600;
export const metadata = {
  title: "What changed",
  description: "Which Australian online stores changed their offers, payment options, shipping, returns, warranty, loyalty or technology, week by week, with what they said before and after.",
  alternates: { canonical: "/changes" },
};

type FeedView = { items: FeedItem[]; total: number; stores: Ref[] };

const PER = 50;
const DAY = 864e5;
// 30 Nov 2026 redesign: a table of what changed in a period (this week by default), filterable by industry, kind and store
const PERIODS = [
  { value: "week", label: "This week", days: 7 },
  { value: "month", label: "Last 30 days", days: 30 },
  { value: "60", label: "Last 60 days", days: 60 },
] as const;
const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-AU")} ${n === 1 ? one : many}`;

export default async function Changes({ searchParams }: {
  searchParams: Promise<{ f?: string; industry?: string; site?: string; fp?: string; p?: string }>;
}) {
  const { f, industry, site, fp, p = "week" } = await searchParams;
  const [fv, counts] = await Promise.all([getView<FeedView>(`feed:${industry || "all"}`), getCounts()]);
  const feed = fv ?? { items: [], total: 0, stores: [] };
  const period = PERIODS.find((x) => x.value === p) ?? PERIODS[0];
  const since = Date.now() - period.days * DAY;
  const inPeriod = feed.items.filter((i) => new Date(i.at).getTime() >= since);
  const kind = CHANGE_GROUPS.find((g) => g.toLowerCase() === (f || "").toLowerCase());
  const items = inPeriod.filter((i) => !site || i.domain === site).filter((i) => !kind || i.tag === kind);
  const byKind = CHANGE_GROUPS.map((g) => [g, inPeriod.filter((i) => i.tag === g).length] as const);
  const stores = new Set(inPeriod.map((i) => i.domain)).size;
  const ind = industry ? industryName(industry) : "";
  const where = ind ? `${ind.toLowerCase()} stores` : "Australian online stores";
  const { asOf } = await base();

  const pages = Math.max(1, Math.ceil(items.length / PER)), page = Math.min(Math.max(1, Number(fp) || 1), pages);
  const keep = { p: p === "week" ? undefined : p, f: kind?.toLowerCase(), industry, site };
  const q = (o: Record<string, string | undefined>) => {
    const all = { ...keep, ...o };
    const s = new URLSearchParams(Object.entries(all).filter(([, x]) => x) as [string, string][]).toString();
    return `/changes${s ? `?${s}` : ""}#feed`;
  };
  // the Store filter lists only stores with a change of the selected kind in the period
  const storeOpts = [...new Map(inPeriod.filter((i) => !kind || i.tag === kind).map((i) => [i.domain, i.site])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const offersStarted = inPeriod.filter((i) => i.tag === "Offers" && i.text.startsWith("Started")).length;
  const offersEnded = inPeriod.filter((i) => i.tag === "Offers" && i.text.startsWith("Ended")).length;
  const others = byKind.filter(([g, n]) => g !== "Offers" && n > 0);
  const n_ = (x: number) => x.toLocaleString("en-AU");
  const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const moves = [
    offersStarted ? `${n_(offersStarted)} started ${offersStarted === 1 ? "an offer" : "offers"}` : "",
    offersEnded ? `${n_(offersEnded)} ended ${offersEnded === 1 ? "one" : "offers"}` : "",
    ...others.map(([g, n]) => `${n_(n)} ${n === 1 ? "change" : "changes"} to ${g.toLowerCase()}`),
  ].filter(Boolean);
  const when = period.value === "week" ? "This week" : `In the ${period.label.toLowerCase()}`;
  const lead = inPeriod.length
    ? `${when}, ${plural(stores, "store", "stores")} changed something: ${list(moves)}.`
    : "Nothing has changed in this period yet. Offers and payments are checked every week; shipping, returns, warranty, loyalty and technology every month.";
  const keyFact = inPeriod.length
    ? `${period.value === "week" ? `In the week to ${asOf}` : `In the ${period.label.toLowerCase()} to ${asOf}`}, ${plural(stores, ind ? `${ind.toLowerCase()} store` : "Australian online store", ind ? `${ind.toLowerCase()} stores` : "Australian online stores")} tracked by SentientLogs changed something: ${list(moves)}.`
    : "";

  return (
    <div className="h ov i-page">
      <Header />
      <JsonLd data={pageSchema({ type: "CollectionPage", name: "What changed at Australian online stores", path: "/changes", crumbs: [["What changed"]] })} />
      <main>
        <section className="h-col" style={{ paddingTop: 48, paddingBottom: 24 }}>
          <p className="h-eye">What changed{ind ? ` · ${ind}` : ""}</p>
          <h1 style={{ margin: 0, fontSize: "clamp(36px, 4vw, 48px)", lineHeight: 1.05, letterSpacing: "-1.6px", fontWeight: 800 }}>What changed at {where}</h1>
          <p className="i-stand" style={{ marginTop: 18 }}>{lead}</p>
          {keyFact && <KeyFact text={keyFact} />}
          <p className="h-lede">Offers and payment options are checked every week; shipping, returns, warranty, loyalty and technology every month. Each change shows what the store said before and what it says now.</p>
        </section>

        <ThisWeek scope={industry || "all"} link={false} />

        <section id="feed" className="h-col" style={{ paddingTop: 24, paddingBottom: 48 }}>
          <nav className="ch-periods" aria-label="Period">
            {PERIODS.map((x) => (
              <Link key={x.value} scroll={false} href={q({ p: x.value === "week" ? undefined : x.value, fp: undefined })}
                className={x.value === period.value ? "on" : ""} aria-current={x.value === period.value ? "page" : undefined}>{x.label}</Link>
            ))}
          </nav>
          <IndustryFilter path="/changes" counts={counts} industry={industry} keep={{ p: keep.p, f: keep.f }}
            extra={<>
              <FilterSelect label="Kind of change" param="f" value={kind?.toLowerCase() ?? ""} path="/changes" query={{ ...keep, f: kind?.toLowerCase() }}
                reset={["site", "fp"]} options={[{ value: "", label: `Any (${inPeriod.length})` }, ...byKind.filter(([, n]) => n).map(([g, n]) => ({ value: g.toLowerCase(), label: `${g} (${n})` }))]} width={200} />
              <FilterSearch label="Store" param="site" value={site} path="/changes" query={keep}
                options={storeOpts.map(([domain, name]) => ({ value: domain, label: name }))} width={240} />
            </>} />

          <div className="ch-kinds" role="list">
            {byKind.map(([g, n]) => (
              <Link role="listitem" key={g} scroll={false} href={q({ f: kind === g ? undefined : g.toLowerCase(), site: undefined, fp: undefined })} className={`ch-kind${kind === g ? " on" : ""}${n ? "" : " zero"}`}>
                <b>{n.toLocaleString("en-AU")}</b><span>{g}</span><small>checked {GROUP_CADENCE[g]}</small>
              </Link>
            ))}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 12, marginTop: 28 }}>
            <h2 className="h-h2" style={{ margin: 0, fontSize: 24 }}>{plural(items.length, "change", "changes")}{kind ? ` · ${kind.toLowerCase()}` : ""}{site ? ` · ${storeOpts.find(([d]) => d === site)?.[1] ?? site}` : ""}</h2>
            <ComingSoon label="Alert me on changes" />
          </div>

          {items.length === 0
            ? <p className="h-lede" style={{ marginTop: 20 }}>Nothing matches these filters in this period. Try a longer period, another kind of change or all industries.</p>
            : (
              <div className="ch-table-wrap">
                <table className="t ch-table">
                  <thead><tr><th>Store</th><th>Kind</th><th>What changed</th><th>Before</th><th>Now</th><th>Seen</th></tr></thead>
                  <tbody>
                    {items.slice((page - 1) * PER, page * PER).map((i, n) => (
                      <tr key={n}>
                        <td><Link href={`/sites/${i.domain}`} className="ch-store">{i.site}</Link>{!industry && <span className="ch-sub">{i.ind}</span>}</td>
                        <td><Link scroll={false} href={q({ f: i.tag.toLowerCase(), fp: undefined })} className="ch-tag">{i.tag}</Link></td>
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
              <span style={{ fontSize: 14, color: "#64748B" }}>{(page - 1) * PER + 1}–{Math.min(page * PER, items.length)} of {items.length}</span>
              {page > 1 && <Link scroll={false} className="h-btn" style={{ height: 42 }} href={q({ fp: page > 2 ? String(page - 1) : undefined })} rel="prev">Newer</Link>}
              {page < pages && <Link scroll={false} className="h-btn" style={{ height: 42 }} href={q({ fp: String(page + 1) })} rel="next">Older</Link>}
            </nav>
          )}
          {feed.total > FEED_MAX && <p style={{ textAlign: "center", fontSize: 13, color: "#64748B", marginTop: 14 }}>Showing the latest {FEED_MAX.toLocaleString("en-AU")} changes. Each store's page has its full history.</p>}
        </section>

        <PageFaq faqs={[
          { q: "Which Australian online stores changed their offers this week?", a: offersStarted ? `${plural(offersStarted, "store", "stores")} tracked by SentientLogs started an offer in the period shown; the table on this page lists each store and its best offer (SentientLogs, ${asOf}).` : `None in the period shown yet (SentientLogs, ${asOf}).` },
          { q: "How often are stores checked for changes?", a: "Offers and payment options every week; shipping, returns, warranty, loyalty and technology every month." },
          { q: "How can I follow one store?", a: "Pick it in the Store filter above, or open the store's page: its change history lists every change with the date and what it said before and after." },
        ]} />
        <AboutData path="/changes" />
      </main>
    </div>
  );
}
