import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import { BRAND } from "@/lib/brand";
import { pageSchema } from "@/lib/schema";
import { JsonLd } from "@/components/ui";

export const metadata: Metadata = { title: "Terms of use", description: `Terms for using ${BRAND}.`, alternates: { canonical: "/terms" } };

export default function Terms() {
  return (
    <>
      <Header />
      <JsonLd data={pageSchema({ name: "Terms of use", path: "/terms", crumbs: [["Terms of use"]] })} />
      <main className="narrow page prose">
        <div className="eyebrow">Policies</div>
        <h1 className="title">Terms of use</h1>
        <p style={{ marginTop: 14 }}>[Full terms of use to come, after legal review.]</p>
        <p>Facts on {BRAND} are observed on public web pages on the dates shown and may have changed since. They are provided for information and are not advice.</p>
        <p>Questions? <Link href="/contact">Contact us</Link>.</p>
      </main>
    </>
  );
}
