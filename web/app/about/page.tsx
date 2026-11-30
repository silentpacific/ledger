import Link from "next/link";
import { KeyFact, PageFaq, AboutData } from "@/components/Answers";
import type { Metadata } from "next";
import Header from "@/components/Header";
import SuggestSite from "@/components/SuggestSite";
import { getCounts, getView } from "@/lib/data";
import type { FeedItem } from "@/lib/views";
import { BRAND } from "@/lib/brand";
import { pageSchema } from "@/lib/schema";
import { JsonLd } from "@/components/ui";
import "../home.css";
import Share from "@/components/Share";

export const revalidate = 3600;
export const metadata: Metadata = {
  title: "About us",
  description: `${BRAND} records how Australian online stores sell: returns, delivery, payments, loyalty, promotions and prices, dated and sourced, and how they change week by week.`,
  alternates: { canonical: "/about" },
};

const WHY: [string, string, string][] = [
  ["Australian stores, for now", "We track online stores selling to Australian shoppers, with prices in AUD and the payment options Australians use. More countries are coming soon.", "M12 27l8-14 8 14M15 22h10"],
  ["Dated and sourced", "Every value shows the date it was seen and the store's own words it came from. If a store doesn't say something, we show \"Not stated\" rather than guessing.", "M13 12h14v16H13zM17 17h6M17 21h6M17 25h3"],
  ["Change over time", "One look at a website tells you little. Week after week, the changes add up to how a market competes: who discounts, when and by how much.", "M11 27l6-7 5 4 7-10M24 14h5v5"],
];
const AREAS = ["Who the business is", "Returns and refunds", "Warranty", "Shipping and delivery", "Products and prices", "Promotions", "Payment options",
  "Technology", "Trust and support", "Loyalty", "Content and marketing", "AI-readiness"];
const WHO: [string, string, string, string][] = [
  ["Ecommerce and marketing teams", "Keep an eye on competitors' offers, policies and promotions without checking every site by hand.", "Compare stores", "/compare"],
  ["Agencies", "Prepare audits, pitches and benchmarks for Australian clients from dated, sourced facts.", "See the benchmarks", "/benchmarks"],
  ["Payment, app and platform providers", "Find stores that use, or have just dropped, a product like yours.", "Browse payments and tech", "/payments"],
];

const SHORT: Record<string, string> = { jewellery: "jewellery", fashion: "fashion", beauty: "beauty", health: "health", homewares: "homewares",
  pet: "pet", "baby-kids": "baby & kids", "sports-outdoors": "sports & outdoors", electronics: "electronics" };

/** "Spotted this week": one big live offer, a different industry each hour (the page refreshes hourly).
 *  Stores aren't named here (Rahul's rule for featuring stores), only their industry. */
function spotted(items: FeedItem[]) {
  const best = new Map<string, FeedItem>();
  for (const x of items) if (x.offer && x.sig === "High" && !best.has(x.i)) best.set(x.i, x);
  const list = [...best.values()].sort((a, b) => a.i.localeCompare(b.i));
  return list.length ? list[Math.floor(Date.now() / 3_600_000) % list.length] : null;
}
/** The offer's wording with the discount itself highlighted. */
function marked(text: string) {
  const m = text.match(/(up to\s+)?(\d{1,2}\s*[-–]\s*)?\d{1,2}%\s*off|save\s+(up to\s+)?\d{1,2}%|\$\d+(\.\d\d)?\s*off|half[- ]price|buy one,? get one free/i);
  if (!m || m.index === undefined) return <>"{text}"</>;
  return <>"{text.slice(0, m.index)}<mark>{m[0]}</mark>{text.slice(m.index + m[0].length)}"</>;
}

export default async function About() {
  const [counts, feed] = await Promise.all([getCounts(), getView<{ items: FeedItem[] }>("feed:all")]);
  const spot = spotted(feed?.items ?? []);
  const figs: [string, string][] = [
    [counts.all.toLocaleString("en-AU"), "stores tracked"], [String(counts.industries || 9), "industries"],
    ["Weekly", "offers and prices updated"], ["Monthly", "policies read in full"],
  ];
  return (
    <div className="h ov i-page">
      <Header />
      <JsonLd data={pageSchema({ type: "AboutPage", name: `About ${BRAND}`, path: "/about", crumbs: [["About"]] })} />
      <main>
        <section className="h-col ab-hero">
          <div>
            <p className="h-eye">About us</p>
            <h1>The record of how Australian online stores sell.</h1>
            <p className="i-stand" style={{ marginTop: 18 }}>And how that changes, week by week.</p>
            <p className="h-lede" style={{ fontSize: 18 }}>Returns windows, delivery fees, buy now pay later, loyalty, promotions, prices and the tools behind each store. Every fact is dated, sourced from the store's own words, and kept when it changes.</p>
          </div>
          {spot ? (
            <div className="ab-fact" aria-label="An offer spotted in this week's scans">
              <p className="ab-small" style={{ display: "flex", justifyContent: "space-between", gap: 12 }}><span>Spotted this week</span><span>A {SHORT[spot.i] ?? spot.ind.toLowerCase()} store</span></p>
              <p className="ab-quote" style={{ fontSize: 17, fontWeight: 600, color: "#0F172A" }}>{marked(spot.text)}</p>
              <p className="ab-small">{spot.when}</p>
              <p style={{ margin: "14px 0 0", fontSize: 14 }}><Link href="/promotions" style={{ fontWeight: 700, color: "#0F172A" }}>See every live offer, with store names</Link></p>
            </div>
          ) : (
            <div className="ab-fact" aria-label="An example fact, as we record it">
              <p className="ab-small">One fact, as we record it</p>
              <p className="ab-quote">"You can return any unworn item within <mark>30 days</mark> of delivery for a refund."</p>
              <div className="kv"><span className="k">Returns window</span><span className="v" style={{ fontSize: 22, fontWeight: 800 }}>30 days</span></div>
              <p className="ab-small" style={{ marginTop: 10 }}>An example store · returns page</p>
            </div>
          )}
        </section>

        <section className="h-col" style={{ paddingBottom: 64 }}>
          <div className="i-figs ab-figs">{figs.map(([a, b]) => <div key={b} className="i-fig"><b>{a}</b><span>{b}</span></div>)}</div>
          <div style={{ marginTop: 14 }}><Share anchor="about-figures" label="Share SentientLogs" text={`SentientLogs tracks ${counts.all.toLocaleString("en-AU")} Australian online stores across ${counts.industries || 9} industries: offers and prices weekly, policies monthly, every fact dated.`} /></div>
        </section>

        <section className="h-band"><div className="h-col h-sec" style={{ paddingTop: 64, paddingBottom: 64 }}>
          <p className="h-eye">What makes it different</p>
          <h2 className="h-h2" style={{ fontSize: 30 }}>Three things we hold to.</h2>
          <div className="ab-three">
            {WHY.map(([a, b, d]) => (
              <div key={a} className="i-panel">
                <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="10" fill="#0F172A" /><path d={d} fill="none" stroke="#FACC15" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <b>{a}</b><span>{b}</span>
              </div>
            ))}
          </div>
        </div></section>

        <div className="h-col">
          <div className="ov-dark" aria-labelledby="cv-h">
            <p className="h-eye" style={{ color: "#FACC15" }}>What we cover</p>
            <h2 id="cv-h" className="h-h2" style={{ fontSize: 30, color: "#FFFFFF" }}>{AREAS.length === 12 ? "Twelve" : AREAS.length} areas of every store, from its own pages.</h2>
            <div className="ab-areas">{AREAS.map((a) => <span key={a}>{a}</span>)}</div>
            <p className="h-lede" style={{ color: "#D1D5DB", marginTop: 22 }}>We read public pages only, follow each site's robots.txt and identify our crawler. Site owners can <Link href="/opt-out" style={{ color: "#FACC15" }}>opt out</Link> at any time.</p>
          </div>
        </div>

        <section className="h-col h-sec" style={{ paddingTop: 64, paddingBottom: 64 }}>
          <p className="h-eye">Who it's for</p>
          <h2 className="h-h2" style={{ fontSize: 30 }}>Built for people who watch a market for a living.</h2>
          <div className="ab-three ab-who">
            {WHO.map(([a, b, l, href]) => <div key={a}><b>{a}</b><span>{b}</span><Link href={href}>{l}</Link></div>)}
          </div>
        </section>

        <section id="suggest" className="h-band"><div className="h-col h-sec" style={{ paddingTop: 56, paddingBottom: 72 }}>
          <h2 className="h-h2" style={{ fontSize: 30 }}>Know a store we should track?</h2>
          <p className="h-lede">We check its terms automatically and add it if they allow it.</p>
          <div style={{ maxWidth: 620, margin: "22px auto 0", textAlign: "left" }}><SuggestSite dark={false} /></div>
        </div></section>
        <PageFaq faqs={[
          { q: "What is SentientLogs?", a: `SentientLogs records how Australian online stores sell: returns, delivery, buy now pay later, loyalty, promotions, prices and technology, dated and sourced from each store's own pages, for ${counts.all.toLocaleString("en-AU")} stores across ${counts.industries || 9} industries.` },
          { q: "Which stores does SentientLogs track?", a: "Online stores selling to Australian shoppers across baby & kids, beauty, electronics, fashion, health, homewares, jewellery, pet and sports & outdoors. More countries are coming." },
          { q: "How often is the data updated?", a: "Offers and prices weekly; policies, payments and technology monthly. Every fact shows the date it was seen." },
          { q: "Is SentientLogs free?", a: "Yes, everything is free right now. Paid plans with change history, alerts and exports start in early 2027." },
        ]} />
        <AboutData path="/about" />

      </main>
    </div>
  );
}
