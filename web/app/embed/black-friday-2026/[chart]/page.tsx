import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IndustryProvider } from "@/components/report/IndustryContext";
import PromiseDots from "@/components/report/PromiseDots";
import SaleEnded from "@/components/report/SaleEnded";
import { REPORT_PATH, REPORT_TITLE } from "@/lib/reports/bf2026";
import "../../../home.css";
import "../../../reports/report.css";

/** Embeddable charts from the Black Friday 2026 report: chart only, with a source line linking back (the point of
 *  embeds is the link). Not indexed; canonical is the report. */
const CHARTS: Record<string, { title: string; el: () => React.ReactNode }> = {
  promises: { title: "Black Friday 2026: what Australian online stores promised vs what prices did", el: () => <PromiseDots /> },
  "sale-ended": { title: "Cyber Monday 2026: the sale ended", el: () => <SaleEnded /> },
};
export const dynamicParams = false;
export function generateStaticParams() { return Object.keys(CHARTS).map((chart) => ({ chart })); }
export async function generateMetadata({ params }: { params: Promise<{ chart: string }> }): Promise<Metadata> {
  const c = CHARTS[(await params).chart];
  return { title: c?.title ?? REPORT_TITLE, robots: { index: false, follow: true }, alternates: { canonical: REPORT_PATH } };
}

export default async function Embed({ params }: { params: Promise<{ chart: string }> }) {
  const c = CHARTS[(await params).chart]; if (!c) notFound();
  return (
    <main className="h rp-embed">
      <IndustryProvider>{c.el()}</IndustryProvider>
      <p className="rp-embed-src">Source: <a href={REPORT_PATH} target="_blank" rel="noopener">SentientLogs, Black Friday 2026 report</a> · data 26–30 Nov 2026</p>
    </main>
  );
}
