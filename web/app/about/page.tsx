import Link from "next/link";
import type { Metadata } from "next";
import Header from "@/components/Header";
import SuggestSite from "@/components/SuggestSite";
import { getCounts } from "@/lib/data";
import { BRAND } from "@/lib/brand";
import { pageSchema } from "@/lib/schema";
import { JsonLd } from "@/components/ui";
import "../home.css";

export const revalidate = 3600;
export const metadata: Metadata = {
  title: "About us",
  description: `${BRAND} records how Australian online stores sell: returns, delivery, payments, loyalty, promotions and prices, dated and sourced, and how they change week by week.`,
  alternates: { canonical: "/about" },
};

const WHY: [string, string, string][] = [
  ["Australian only", "Stores selling to Australian shoppers, prices in AUD, and the payment options Australians use.", "M12 27l8-14 8 14M15 22h10"],
  ["Dated and sourced", "Every value shows the date it was seen and the store's own words it came from. If a store doesn't say something, we show \"Not stated\" rather than guessing.", "M13 12h14v16H13zM17 17h6M17 21h6M17 25h3"],
  ["Change over time", "One look at a website tells you little. Week after week, the changes add up to how a market competes: who discounts, when and by how much.", "M11 27l6-7 5 4 7-10M24 14h5v5"],
];
const AREAS = ["Who the business is", "Returns and refunds", "Warranty", "Shipping and delivery", "Products and prices", "Promotions", "Payment options",
  "Technology", "Shopping journey", "Trust and support", "Reviews", "Loyalty", "Content and marketing", "AI-readiness"];
const WHO: [string, string, string, string][] = [
  ["Ecommerce and marketing teams", "Keep an eye on competitors' offers, policies and promotions without checking every site by hand.", "Compare stores", "/compare"],
  ["Agencies", "Prepare audits, pitches and benchmarks for Australian clients from dated, sourced facts.", "See the benchmarks", "/benchmarks"],
  ["Payment, app and platform providers", "Find stores that use, or have just dropped, a product like yours.", "Browse payments and tech", "/payments"],
];

export default async function About() {
  const counts = await getCounts();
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
          <div className="ab-fact" aria-label="An example fact, as we record it">
            <p className="ab-small">One fact, as we record it</p>
            <p className="ab-quote">"You can return any unworn item within <mark>30 days</mark> of delivery for a refund."</p>
            <div className="kv"><span className="k">Returns window</span><span className="v" style={{ fontSize: 22, fontWeight: 800 }}>30 days</span></div>
            <p className="ab-small" style={{ marginTop: 10 }}>Linden Goods (an example store) · returns page · seen 27 Nov 2026</p>
          </div>
        </section>

        <section className="h-col" style={{ paddingBottom: 64 }}>
          <div className="i-figs ab-figs">{figs.map(([a, b]) => <div key={b} className="i-fig"><b>{a}</b><span>{b}</span></div>)}</div>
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
            <h2 id="cv-h" className="h-h2" style={{ fontSize: 30, color: "#FFFFFF" }}>Fourteen areas of every store, from its own pages.</h2>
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
      </main>
    </div>
  );
}
