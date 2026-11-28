import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import { BRAND } from "@/lib/brand";
import { pageSchema } from "@/lib/schema";
import { JsonLd } from "@/components/ui";

export const metadata: Metadata = { title: "Privacy policy", description: `How ${BRAND} handles personal information.`, alternates: { canonical: "/privacy" } };

export default function Privacy() {
  return (
    <>
      <Header />
      <JsonLd data={pageSchema({ name: "Privacy policy", path: "/privacy", crumbs: [["Privacy policy"]] })} />
      <main className="narrow page prose">
        <div className="eyebrow">Policies</div>
        <h1 className="title">Privacy policy</h1>
        <p style={{ marginTop: 14 }}>[Full privacy policy to come, after legal review.]</p>
        <p>We don't collect personal information from the stores we track: we record their public business policies, prices and offers.</p>
        <p>When you contact us or give us your email address, we use your details to reply to you. If you agree to hear from us, we also send you emails about {BRAND}, such as product news, updates and offers. Every email has an unsubscribe link, and you can ask us to stop at any time.</p>
        <p>Questions about your information? <Link href="/contact">Contact us</Link>.</p>
      </main>
    </>
  );
}
