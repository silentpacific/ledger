import Link from "next/link";
import type { Metadata } from "next";
import Header from "@/components/Header";
import ContactForm from "@/components/ContactForm";
import { BRAND } from "@/lib/brand";
import { pageSchema } from "@/lib/schema";
import { JsonLd } from "@/components/ui";
import "../home.css";

export const metadata: Metadata = { title: "Contact us", description: `Questions about the data, a fact that looks wrong, or early access to ${BRAND}.`, alternates: { canonical: "/contact" } };

const ROUTES: [string, string, string, string, string][] = [
  ["Report a wrong fact", "Spotted a value that doesn't match the store's site? Tell us which one and we'll look at the page again.", "Report a fact", "/contact?topic=wrong-fact#form", "M20 12v10M20 27v.5M11 29l9-17 9 17z"],
  ["Early access", "Paid plans with change history, alerts and exports start in early 2027. Ask to be among the first.", "Ask about early access", "/contact?topic=early-access#form", "M13 21l5 5 9-11"],
  ["Suggest a store", "Know an Australian store we should track? We check its terms and add it if they allow it.", "Suggest a store", "/about#suggest", "M20 13v14M13 20h14"],
];

export default async function Contact({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const { topic } = await searchParams;
  return (
    <div className="h ov i-page">
      <Header />
      <JsonLd data={pageSchema({ type: "ContactPage", name: "Contact us", path: "/contact", crumbs: [["Contact"]] })} />
      <main>
        <section className="h-col" style={{ paddingTop: 56, paddingBottom: 40 }}>
          <p className="h-eye">Contact us</p>
          <h1 style={{ margin: 0, fontSize: "clamp(38px, 4.4vw, 52px)", lineHeight: 1.04, letterSpacing: "-1.8px", fontWeight: 800 }}>Talk to us.</h1>
          <p className="i-stand" style={{ marginTop: 16 }}>A small Australian team. We read every message and reply within 1–2 business days.</p>
        </section>

        <section className="h-col" style={{ paddingBottom: 64 }}>
          <div className="ab-three" style={{ marginTop: 0 }}>
            {ROUTES.map(([a, b, l, href, d]) => (
              <Link key={a} href={href} className="ct-route">
                <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="10" fill="#0F172A" /><path d={d} fill="none" stroke="#FACC15" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <b>{a}</b><span>{b}</span><em>{l}</em>
              </Link>
            ))}
          </div>
        </section>

        <section id="form" className="h-band"><div className="h-col ct-two" style={{ paddingTop: 64, paddingBottom: 72 }}>
          <div>
            <p className="h-eye">Send a message</p>
            <h2 className="h-h2" style={{ fontSize: 30 }}>Questions about the data, or early access.</h2>
            <p className="h-lede">Tell us what you're after. If it's about one store, include its website so we can look at the exact fact.</p>
            <div className="ct-details">
              <div className="kv"><span className="k">Email</span><span className="v"><a href="mailto:hello@sentientlogs.com">hello@sentientlogs.com</a></span></div>
              <div className="kv"><span className="k">Based in</span><span className="v">Adelaide, Australia</span></div>
              <div className="kv"><span className="k">ABN</span><span className="v">35 340 346 478</span></div>
            </div>
          </div>
          <div><ContactForm topic={topic} /></div>
        </div></section>

        <div className="h-col">
          <div className="ov-dark ct-owners" aria-labelledby="so-h">
            <div>
              <p className="h-eye" style={{ color: "#FACC15" }}>Site owners</p>
              <h2 id="so-h" className="h-h2" style={{ fontSize: 28, color: "#FFFFFF" }}>Want us to stop tracking your store?</h2>
              <p className="h-lede" style={{ color: "#D1D5DB" }}>Blocking our crawler in your robots.txt stops us at the next scan. To remove what we already hold, use the opt-out form from an email address at your store's domain.</p>
            </div>
            <div className="ct-code">
              <span>robots.txt</span>
              <pre>{"User-agent: SentientLogsBot\nDisallow: /"}</pre>
              <Link href="/opt-out" className="pr-cta now" style={{ display: "inline-block", padding: "12px 18px", marginTop: 14 }}>Open the opt-out form</Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
