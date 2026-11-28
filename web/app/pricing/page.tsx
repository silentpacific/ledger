import Link from "next/link";
import Header from "@/components/Header";
import { JsonLd } from "@/components/ui";
import { pageSchema } from "@/lib/schema";
import "../home.css";

export const metadata = {
  title: "Pricing",
  description: "Everything on SentientLogs is free right now. Paid plans arrive in early 2027 with change history, alerts and exports; today's facts stay free.",
  alternates: { canonical: "/pricing" },
};

const TIERS = [
  { name: "Free", who: "For checking a store or your industry now and then.", price: "$0", per: "", seats: "No account needed", cta: "Start browsing", href: "/sites", now: true,
    items: ["Every store's current facts, with the wording behind them", "Industry medians and benchmarks", "Recent changes and this week's offers", "Compare up to 5 stores", "Every list, filter and sort"] },
  { name: "Premium", who: "For managers watching competitors every week.", price: "To be announced", per: "", seats: "Up to 5 people", cta: "Early 2027", hi: true,
    items: ["Everything in Free", "Full change history for every store", "Alerts when stores you follow change", "Promotion history and sale patterns", "Saved comparisons"] },
  { name: "Pro", who: "For agencies and sales teams working with lists.", price: "To be announced", per: "", seats: "Up to 5 people", cta: "Early 2027",
    items: ["Everything in Premium", "CSV exports of any list", "Saved lists with combined filters", "The archived page behind each fact", "API access (later)"] },
];
const PROMISE = [
  ["Every store's current facts", "Returns, shipping, payments, loyalty and tech for every store we track, with the wording we read them from."],
  ["Industry benchmarks", "Medians and shares for every industry, refreshed after each weekly scan."],
  ["No account to browse", "Look up any store or list without signing up. Paid plans are for history, alerts and exports."],
];
const ROWS: [string, string, string, string][] = [
  ["Current facts for every store", "✓", "✓", "✓"],
  ["Industry medians and benchmarks", "✓", "✓", "✓"],
  ["Compare stores side by side", "Up to 5", "Up to 10", "Up to 10"],
  ["Change history", "Last 30 days", "Full", "Full"],
  ["Alerts on stores you follow", "—", "✓", "✓"],
  ["Promotion history", "This year", "Full", "Full"],
  ["CSV exports", "—", "—", "✓"],
  ["Archived page behind each fact", "—", "—", "✓"],
  ["People on the account", "—", "5", "5"],
  ["API access", "—", "—", "Later"],
];
const FAQ = [
  ["Is it really free right now?", "Yes. Everything on the site is free until paid plans launch in early 2027, and you don't need an account."],
  ["What will I lose when plans launch?", "Nothing you can see today about a store's current facts. Change history beyond 30 days, alerts and exports move to paid plans."],
  ["What will the plans cost?", "Prices will be announced here before paid plans launch, in Australian dollars with GST included."],
  ["Will my team be able to share an account?", "Yes. Premium and Pro each cover up to 5 people."],
];

const Tick = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" style={{ flex: "none", marginTop: 1 }}>
    <circle cx="9" cy="9" r="9" fill="#FACC15" /><path d="M5 9.2l2.6 2.6L13 6.4" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export default function Pricing() {
  return (
    <div className="h ov i-page">
      <Header active="/pricing" />
      <JsonLd data={pageSchema({ name: "Pricing", path: "/pricing", crumbs: [["Pricing"]] })} />
      <main>
        <section className="h-col" style={{ paddingTop: 56, paddingBottom: 40, textAlign: "center" }}>
          <p className="h-eye">Pricing</p>
          <h1 style={{ margin: 0, fontSize: "clamp(38px, 4.4vw, 52px)", lineHeight: 1.05, letterSpacing: "-1.8px", fontWeight: 800 }}>Everything is free right now.</h1>
          <p className="i-stand" style={{ margin: "16px auto 0", maxWidth: 820 }}>Paid plans start in early 2027. They add history, alerts and exports. Today's facts stay free.</p>
        </section>

        <section className="h-col" style={{ paddingBottom: 64 }}>
          <div className="pr-tiers">
            {TIERS.map((t) => (
              <div key={t.name} className={`pr-tier${t.hi ? " hi" : ""}`}>
                <div className="pr-top"><h2>{t.name}</h2>{t.now && <span className="pr-tag">Available now</span>}</div>
                <p className="pr-who">{t.who}</p>
                <p className="pr-price"><b className={t.price.length > 6 ? "tba" : ""}>{t.price}</b>{t.per && <span>{t.per}</span>}</p>
                <p className="pr-seats">{t.seats}</p>
                {t.href ? <Link href={t.href} className="pr-cta now">{t.cta}</Link> : <span className={`pr-cta${t.hi ? " hi" : ""}`}>{t.cta}</span>}
                <ul>{t.items.map((x) => <li key={x}><Tick />{x}</li>)}</ul>
              </div>
            ))}
          </div>
        </section>

        <div className="h-col">
          <div className="ov-dark" style={{ textAlign: "center" }} aria-labelledby="pm-h">
            <p className="h-eye" style={{ color: "#FACC15" }}>Our promise</p>
            <h2 id="pm-h" className="h-h2" style={{ fontSize: 30, color: "#FFFFFF" }}>What's free today stays free.</h2>
            <div className="pr-promise">{PROMISE.map(([a, b]) => <div key={a}><b>{a}</b><span>{b}</span></div>)}</div>
          </div>
        </div>

        <section className="h-col" style={{ paddingTop: 64, paddingBottom: 64 }} aria-labelledby="cp-h">
          <h2 id="cp-h" className="h-h2" style={{ fontSize: 30, textAlign: "center" }}>Compare plans</h2>
          <div className="i-panel" style={{ padding: 6, marginTop: 24, overflowX: "auto" }}>
            <table className="t pr-table" style={{ minWidth: 720 }}>
              <thead><tr><th></th><th>Free</th><th className="pr-hi">Premium</th><th>Pro</th></tr></thead>
              <tbody>{ROWS.map(([f, a, b, c]) => <tr key={f}><td>{f}</td><td>{a}</td><td className="pr-hi">{b}</td><td>{c}</td></tr>)}</tbody>
            </table>
          </div>
        </section>

        <section className="h-band" aria-labelledby="pq-h"><div className="h-col h-sec" style={{ paddingTop: 64, paddingBottom: 72 }}>
          <h2 id="pq-h" className="h-h2" style={{ fontSize: 30, textAlign: "center" }}>Pricing questions</h2>
          <div className="pr-faq">{FAQ.map(([q, a]) => <div key={q} className="i-panel"><b>{q}</b><span>{a}</span></div>)}</div>
        </div></section>
      </main>
    </div>
  );
}
