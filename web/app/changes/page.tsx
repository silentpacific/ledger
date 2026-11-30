import Link from "next/link";
import { ThisWeek } from "@/components/ThisWeek";
import { KeyFact, PageFaq, AboutData } from "@/components/Answers";
import { base } from "@/lib/answers";
import Header from "@/components/Header";
import IndustryFilter from "@/components/IndustryFilter";
import FilterSelect from "@/components/FilterSelect";
import ComingSoon from "@/components/ComingSoon";
import { getCounts, getView } from "@/lib/data";
import { dateAU, dayKey } from "@/lib/format";
import { industryName } from "@/lib/industries";
import { FEED_MAX, type FeedItem, type Ref } from "@/lib/views";
import { pageSchema } from "@/lib/schema";
import { JsonLd } from "@/components/ui";
import "../home.css";

export const revalidate = 3600;
export const metadata = { title: "What changed", description: "Every confirmed change at Australian online stores, with what it said before and what it says now: shipping, returns, payments, loyalty and offers.", alternates: { canonical: "/changes" } };

type Summary = { changes: number; stores: number; key: number; offers: number; byCat: [string, number][]; keys: FeedItem[] };
type FeedView = { items: FeedItem[]; total: number; stores: Ref[]; summary?: Summary };

const PER = 50;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function Changes({ searchParams }: { searchParams: Promise<{ f?: string; industry?: string; site?: string; fp?: string; key?: string }> }) {
  const { f = "all", industry, site, fp, key } = await searchParams;
  const [fv, counts] = await Promise.all([getView<FeedView>(`feed:${industry || "all"}`), getCounts()]);
  const feed = fv ?? { items: [], total: 0, stores: [] };
  const sm: Summary = feed.summary ?? { changes: 0, stores: 0, key: 0, offers: 0, byCat: [], keys: [] };
  const ind = industry ? industryName(industry) : "";

  const keyOnly = key === "1";
  const items = feed.items
    .filter((i) => !site || i.domain === site)
    .filter((i) => f === "all" || (f === "promotion" ? i.offer : i.tag.toLowerCase() === f))
    .filter((i) => !keyOnly || i.sig === "High");
  const pages = Math.max(1, Math.ceil(items.length / PER)), page = Math.min(Math.max(1, Number(fp) || 1), pages);
  const q = (o: Record<string, string | undefined>) => {
    const all = { f: f === "all" ? undefined : f, industry, site, key: keyOnly ? "1" : undefined, ...o };
    const p = new URLSearchParams(Object.entries(all).filter(([, x]) => x) as [string, string][]).toString();
    return `/changes${p ? `?${p}` : ""}#feed`;
  };
  const days = new Map<string, FeedItem[]>();
  items.slice((page - 1) * PER, page * PER).forEach((i) => { const k = dayKey(i.at); days.set(k, [...(days.get(k) || []), i]); });
  const kinds = [{ value: "", label: "Any" }, ...sm.byCat.map(([t, n]) => ({ value: t.toLowerCase(), label: `${t} (${n})` })),
    ...(sm.offers ? [{ value: "promotion", label: `Offers (${sm.offers})` }] : [])];
  const { asOf } = await base();
  const topCat = sm.byCat[0]?.[0], maxCat = sm.byCat[0]?.[1] || 1;
  const where = ind ? `${ind.toLowerCase()} stores` : "Australian online stores";

  const figs: [string, string][] = [
    [String(sm.changes), sm.changes === 1 ? "confirmed change" : "confirmed changes"],
    [String(sm.stores), sm.stores === 1 ? "store changed something" : "stores changed something"],
    [String(sm.key), sm.key === 1 ? "change to a key fact" : "changes to key facts"],
    [String(sm.offers), sm.offers === 1 ? "offer seen this week" : "offers seen this week"],
    [String(ind ? counts.ind?.[industry!] ?? 0 : counts.all), "stores watched"],
  ];

  return (
    <div className="h ov i-page">
      <Header />
      <JsonLd data={pageSchema({ type: "CollectionPage", name: "What changed at Australian online stores", path: "/changes", crumbs: [["What changed"]] })} />
      <main>
        <section className="h-col" style={{ paddingTop: 48, paddingBottom: 32 }}>
          <p className="h-eye">What changed{ind ? ` · ${ind}` : ""}</p>
          <h1 style={{ margin: 0, fontSize: "clamp(36px, 4vw, 48px)", lineHeight: 1.05, letterSpacing: "-1.6px", fontWeight: 800 }}>What changed at {where}</h1>
          <p className="i-stand" style={{ marginTop: 18 }}>{sm.changes
            ? `${plural(sm.changes, "confirmed change", "confirmed changes")} at ${plural(sm.stores, "store", "stores")} in the last 60 days.${topCat ? ` ${topCat} changed most.` : ""}`
            : "No confirmed changes in the last 60 days yet. They appear after the weekly scans."}</p>
          {sm.changes > 0 && <KeyFact text={`As of ${asOf}, SentientLogs recorded ${plural(sm.changes, "confirmed change", "confirmed changes")} at ${plural(sm.stores, "Australian online store", "Australian online stores")} in the last 60 days${topCat ? `; ${topCat.toLowerCase()} changed most often` : ""}.`} />}
          <p className="h-lede">Each change shows what the store said before and what it says now. Filter by industry or kind of change, or open a store for its full history.</p>
        </section>

        <section className="h-col" style={{ paddingBottom: 56 }}>
          <div className="i-figs">{figs.map(([a, b]) => <div key={b} className="i-fig"><b>{a}</b><span>{b}</span></div>)}</div>
        </section>

        <ThisWeek scope={industry || "all"} />

        <div className="h-col">
          <div className="ov-dark" aria-labelledby="km-h">
            <p className="h-eye" style={{ color: "#FACC15" }}>Key moves</p>
            <h2 id="km-h" className="h-h2" style={{ fontSize: 28, color: "#FFFFFF" }}>{sm.keys.length
              ? `${sm.keys.length === 1 ? "The latest change" : `The latest ${sm.keys.length} changes`} shoppers will notice.`
              : "No key facts have changed yet."}</h2>
            <p className="h-lede" style={{ color: "#D1D5DB" }}>Key facts are the returns window, change of mind, free-shipping minimum, delivery fee, buy now pay later and loyalty programme.</p>
            {sm.keys.length > 0 && (
              <div className="ch-keys">
                {sm.keys.map((k, n) => (
                  <Link key={n} href={`/sites/${k.domain}`} className="ch-key">
                    <span className="ch-meta">{k.ind} · {dateAU(k.at, { day: "numeric", month: "short" })}</span>
                    <b>{k.site}</b>
                    <span className="ch-what">{k.text}</span>
                    {k.from && k.to && <span className="ch-ft"><s>{k.from}</s><em>to</em><mark>{k.to}</mark></span>}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <section id="feed" className="h-col" style={{ paddingTop: 56, paddingBottom: 48 }}>
          <IndustryFilter path="/changes" counts={counts} industry={industry} keep={{ f: f === "all" ? undefined : f, key: keyOnly ? "1" : undefined }}
            extra={<>
              <FilterSelect label="Kind of change" param="f" value={f === "all" ? "" : f} path="/changes" query={{ industry, site, key: keyOnly ? "1" : undefined, f: f === "all" ? undefined : f }}
                options={kinds} width={200} />
              <FilterSelect label="Store" param="site" value={site} path="/changes" query={{ industry, site, key: keyOnly ? "1" : undefined, f: f === "all" ? undefined : f }}
                options={[{ value: "", label: `Any (${feed.stores.length})` }, ...feed.stores.map((s) => ({ value: s.domain, label: s.name }))]} width={220} />
              <Link scroll={false} href={q({ key: keyOnly ? undefined : "1", fp: undefined })} className={`ch-toggle${keyOnly ? " on" : ""}`} aria-pressed={keyOnly}>
                <i aria-hidden="true" />Key facts only
              </Link>
            </>} />

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 12, marginTop: 28 }}>
            <h2 className="h-h2" style={{ margin: 0, fontSize: 24 }}>{plural(items.length, "item", "items")}{keyOnly ? " · key facts" : ""}</h2>
            <ComingSoon label="Alert me on changes" />
          </div>

          {days.size === 0 && <p className="h-lede" style={{ marginTop: 20 }}>Nothing matches these filters yet. Try a wider industry or "Any" kind; new changes appear after each weekly scan.</p>}
          {[...days.entries()].map(([day, list]) => (
            <div key={day}>
              <p className="ch-day">{dateAU(day + "T12:00:00", { weekday: "long", day: "numeric", month: "long" })}</p>
              {list.map((i, n) => (
                <div key={n} className="ch-item">
                  <div><Link href={`/sites/${i.domain}`} className="ch-store">{i.site}</Link><span className="ch-sub">{i.ind}</span></div>
                  <div><p className="ch-text">{i.text}</p><span className="ch-sub">{i.tag} · {i.when}{i.sig === "High" && !i.offer ? " · key fact" : ""}</span></div>
                  <div className="ch-vals">{i.from && i.to && !i.offer ? <><s>{i.from}</s><span aria-hidden="true">→</span><mark>{i.to}</mark></> : null}</div>
                </div>
              ))}
            </div>
          ))}
          {pages > 1 && (
            <nav aria-label="Feed pages" style={{ display: "flex", gap: 10, justifyContent: "center", alignItems: "center", marginTop: 28, flexWrap: "wrap" }}>
              <span style={{ fontSize: 14, color: "#64748B" }}>{(page - 1) * PER + 1}–{Math.min(page * PER, items.length)} of {items.length}</span>
              {page > 1 && <Link scroll={false} className="h-btn" style={{ height: 42 }} href={q({ fp: page > 2 ? String(page - 1) : undefined })} rel="prev">Newer</Link>}
              {page < pages && <Link scroll={false} className="h-btn" style={{ height: 42 }} href={q({ fp: String(page + 1) })} rel="next">Older</Link>}
            </nav>
          )}
          {feed.total > FEED_MAX && <p style={{ textAlign: "center", fontSize: 13, color: "#64748B", marginTop: 14 }}>Showing the latest {FEED_MAX} of {feed.total}. Each store's page has its full history.</p>}
        </section>

        {sm.byCat.length > 0 && (
          <section className="h-band" aria-labelledby="bk-h"><div className="h-col h-sec" style={{ paddingTop: 64, paddingBottom: 72 }}>
            <p className="h-eye">By kind of change</p>
            <h2 id="bk-h" className="h-h2" style={{ fontSize: 30 }}>{topCat} changes most often.</h2>
            <p className="h-lede">Confirmed changes in the last 60 days, by what changed.</p>
            <div className="i-panel ch-bars">
              {sm.byCat.map(([t, n]) => (
                <Link key={t} scroll={false} href={q({ f: t.toLowerCase(), fp: undefined })} className="ch-bar">
                  <span>{t}</span><span className="ch-track"><i style={{ width: `${Math.max(2, (100 * n) / maxCat)}%` }} /></span><b>{n}</b>
                </Link>
              ))}
            </div>
          </div></section>
        )}
        <PageFaq faqs={[
          { q: "How often do Australian online stores change their policies?", a: sm.changes ? `In the last 60 days, ${plural(sm.stores, "store", "stores")} of the ${counts.all.toLocaleString("en-AU")} we track changed something we record, ${plural(sm.key, "change", "changes")} of them to a key fact such as the returns window or free-shipping minimum (SentientLogs, ${asOf}).` : `We started tracking recently; changes appear here as the weekly scans find them (SentientLogs, ${asOf}).` },
          { q: "What do Australian online stores change most often?", a: sm.byCat.length ? `${sm.byCat.slice(0, 3).map(([t, n]) => `${t} (${n})`).join(", ")} in the last 60 days (SentientLogs, ${asOf}).` : "Changes are grouped by kind here once the weekly scans find them." },
          { q: "How can I see what a store changed?", a: "Open the store's page: its change history lists each change with the date and what it said before and after." },
        ]} />
        <AboutData path="/changes" />

      </main>
    </div>
  );
}
