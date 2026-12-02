import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import { JsonLd } from "@/components/ui";
import { pageSchema } from "@/lib/schema";
import { REPORT_PATH, REPORT_TITLE } from "@/lib/reports/bf2026";
import "../home.css";
import "./report.css";

export const metadata: Metadata = {
  title: "Reports: Australian ecommerce data stories",
  description: "Data reports from SentientLogs on how Australian online stores sell: sales events, discounts, policies and prices, with free data to cite.",
  alternates: { canonical: "/reports" },
};

const REPORTS = [{ path: REPORT_PATH, title: REPORT_TITLE, date: "2 December 2026",
  dek: "The typical store advertised 30% off and cut its discounted best-sellers by 30%. The gap opened where the promises were biggest." }];

export default function Reports() {
  return (
    <>
      <Header active="/reports" />
      <JsonLd data={pageSchema({ type: "CollectionPage", name: "Reports", path: "/reports", crumbs: [["Reports"]],
        items: REPORTS.map((r) => ({ name: r.title, path: r.path })) })} />
      <main className="h rp">
        <div className="rp-col">
          <h1 className="rp-h1" style={{ marginTop: 48 }}>Reports</h1>
          <p className="rp-dek">Data stories on how Australian online stores sell. Every figure is dated and free to cite.</p>
          {REPORTS.map((r) => (
            <article key={r.path} className="rp-cite">
              <p className="rp-cite-src">{r.date}</p>
              <h2 style={{ margin: "0 0 8px", fontSize: 24 }}><Link href={r.path}>{r.title}</Link></h2>
              <p style={{ margin: 0 }}>{r.dek}</p>
            </article>
          ))}
        </div>
      </main>
    </>
  );
}
