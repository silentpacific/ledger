import type { Metadata } from "next";
import Header from "@/components/Header";
import ContactForm from "@/components/ContactForm";
import { BRAND } from "@/lib/brand";
import { pageSchema } from "@/lib/schema";
import { JsonLd } from "@/components/ui";

export const metadata: Metadata = { title: "Opt out of tracking", description: `How store owners can stop ${BRAND} tracking their site and remove what we hold.`, alternates: { canonical: "/opt-out" } };

export default function OptOut() {
  return (
    <>
      <Header />
      <JsonLd data={pageSchema({ name: "Opt out of tracking", path: "/opt-out", crumbs: [["Opt out"]] })} />
      <main className="narrow page">
        <div className="eyebrow">Site owners</div>
        <h1 className="title">Opt out of tracking</h1>
        <p className="prose" style={{ marginTop: 14 }}>To stop us reading your store, block our crawler in your robots.txt. We stop at the next scan.</p>
        <pre style={{ margin: "18px 0 0", padding: "16px 18px", borderRadius: 12, background: "#1F2937", color: "#FACC15", font: "600 15px/1.6 ui-monospace, Menlo, monospace" }}>{"User-agent: SentientLogsBot\nDisallow: /"}</pre>
        <p className="prose" style={{ marginTop: 18 }}>To remove what we already hold about your store, send the form below from an email address at your store's domain, so we can confirm it's yours. We'll remove it within 1–2 business days and confirm by email.</p>
        <div style={{ marginTop: 20 }}><ContactForm kind="opt_out" /></div>
      </main>
    </>
  );
}
