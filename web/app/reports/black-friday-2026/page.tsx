import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import { JsonLd } from "@/components/ui";
import { pageSchema, ORG_ID } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";
import { BF, CSV_URL, REPORT_PATH, REPORT_TITLE, SHORT, fmt, pct } from "@/lib/reports/bf2026";
import { IndustryProvider, IndustrySwitch } from "@/components/report/IndustryContext";
import GuessFirst from "@/components/report/GuessFirst";
import PromiseDots from "@/components/report/PromiseDots";
import SaleEnded from "@/components/report/SaleEnded";
import TacticTable from "@/components/report/TacticTable";
import CiteCard from "@/components/report/CiteCard";
import "../../home.css";
import "../report.css";

/*
 * Black Friday 2026 report (2 Dec 2026). Voice: plain-spoken expert (docs/style-guide.md). Neutral data report: no
 * opinions without Rahul's sign-off. Every figure comes from lib/reports/bf2026 (frozen), and every chart's numbers are
 * also in the server HTML as sentences or tables, because AI crawlers don't run scripts.
 */
const DESC = "We read the offers and prices of 2,074 Australian online stores over Black Friday 2026. The typical store advertised 30% off and cut its discounted best-sellers by 30%. The gap opened where the promises were biggest.";
export const metadata: Metadata = {
  title: REPORT_TITLE,
  description: DESC,
  alternates: { canonical: REPORT_PATH },
  openGraph: { type: "article", title: REPORT_TITLE, description: DESC, publishedTime: "2026-12-02T00:00:00+10:30" },
};

const A = BF.all, E = BF.industries.find((i) => i.industry === "electronics")!;
const S = (slug: string) => BF.industries.find((i) => i.industry === slug)!;
const C = BF.cyber;

const FAQ: [string, string][] = [
  ["What was the typical Black Friday discount in Australia in 2026?",
    `Across ${fmt(A.stores)} Australian online stores tracked by SentientLogs, the typical store's biggest advertised discount over Black Friday weekend (26–30 November 2026) was ${A.med_headline}% off. On the watched best-sellers stores actually marked down, the typical cut was also ${A.med_typ_md}%.`],
  ["Which industry advertised the deepest Black Friday discounts in 2026?",
    `Consumer electronics. The typical Australian electronics store advertised ${E.med_headline}% off and ${E.pct_50plus}% of electronics discounters advertised half off or more. On the best-sellers they marked down, the typical cut was ${E.med_typ_md}%.`],
  ["Did prices fall further on Cyber Monday 2026?",
    `Mostly not. Of ${fmt(C.stores_both)} stores read on both Black Friday weekend and Cyber Monday, ${fmt(C.rose)} watched products at ${C.rose_stores} stores went up by 5% or more on Monday, ${fmt(C.back_to_was)} of them back to exactly their "was" price. ${fmt(C.fell)} products at ${C.fell_stores} stores got 5% or more cheaper.`],
];

export default function BlackFriday2026() {
  const url = `${SITE_URL}${REPORT_PATH}`;
  const schema = pageSchema({
    type: "WebPage", name: REPORT_TITLE, path: REPORT_PATH, description: DESC, crumbs: [["Reports", "/reports"], ["Black Friday 2026"]],
    extra: [
      { "@type": "Article", "@id": `${url}#article`, headline: REPORT_TITLE, description: DESC, datePublished: "2026-12-02", dateModified: "2026-12-02",
        inLanguage: "en-AU", author: { "@id": ORG_ID }, publisher: { "@id": ORG_ID }, mainEntityOfPage: { "@id": `${url}#page` },
        about: ["Black Friday", "Cyber Monday", "Australian ecommerce", "retail discounts"] },
      { "@type": "Dataset", "@id": `${url}#data`, name: "Black Friday 2026 in Australian online stores, by industry", description: DESC,
        creator: { "@id": ORG_ID }, license: "https://creativecommons.org/licenses/by/4.0/", isAccessibleForFree: true,
        temporalCoverage: "2026-11-26/2026-11-30", spatialCoverage: { "@type": "Place", name: "Australia" },
        variableMeasured: ["stores with an offer", "typical headline discount", "typical cut on discounted best-sellers", "share of best-sellers marked down", "offer tactics"],
        distribution: [{ "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `${SITE_URL}${CSV_URL}` }] },
      { "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ],
  });

  return (
    <>
      <Header active="/reports" />
      <JsonLd data={schema} />
      <main className="h rp">
        <IndustryProvider>
          <article className="rp-col">
            <p className="rp-meta"><Link href="/reports">Reports</Link> · Published 2 December 2026 · Data 26–30 November 2026</p>
            <h1 className="rp-h1">Black Friday 2026: what 2,074 Australian online stores actually discounted</h1>
            <p className="rp-dek">The typical store advertised 30% off, and its discounted best-sellers were cut by 30%. Where the promises got bigger, the prices didn’t keep up.</p>

            <p>Black Friday is a promise made in big type. Between 26 and 30 November 2026 we read the offers, sale pages and best-selling products of {fmt(A.stores)} Australian online stores across nine industries, and compared what they said with what their prices did.</p>
            <p>The short version: most stores delivered roughly what they advertised. The exceptions were the loudest ones.</p>

            <GuessFirst />
            <p className="rp-answer">The answer for electronics was <strong>{E.med_headline}% off</strong>, the deepest headline of any industry. Across all stores it was {A.med_headline}%.</p>

            <IndustrySwitch />

            <h2 id="offers">Almost everyone ran an offer. Few called it Black Friday.</h2>
            <p>{fmt(A.with_offer)} of the {fmt(A.stores)} stores ({Math.round((100 * A.with_offer) / A.stores)}%) ran at least one offer over the weekend. Only {A.bf_pct}% used the words “Black Friday” anywhere in it. The rest ran a sale, a code or free shipping and left the label off.</p>
            <p>Homewares leaned in most: {S("homewares").bf_pct}% of homewares stores named the day. Pet stores leaned in least, at {S("pet").bf_pct}%.</p>
            <CiteCard id="cite-offers" figure={`${Math.round((100 * A.with_offer) / A.stores)}%`}
              text={`${Math.round((100 * A.with_offer) / A.stores)}% of ${fmt(A.stores)} Australian online stores ran an offer over Black Friday weekend 2026, but only ${A.bf_pct}% called it Black Friday.`} />

            <h2 id="promises">The bigger the promise, the bigger the gap</h2>
            <p>Across all stores, the typical headline was {A.med_headline}% off. On the watched best-sellers that stores actually marked down, the typical cut was also {A.med_typ_md}%. On average, the promise held.</p>
            <p>It didn’t hold evenly. Electronics advertised the most: the typical store’s headline was {E.med_headline}% off, and {E.pct_50plus}% of electronics discounters advertised half off or more. But on the best-sellers they marked down, the typical cut was {E.med_typ_md}%, and only {E.sitewide_pct}% made the sale sitewide. The big number sat on a small part of the range.</p>
            <p>Sports and outdoors followed the same pattern: {S("sports-outdoors").med_headline}% promised, {S("sports-outdoors").med_typ_md}% delivered. At the other end, fashion ({pct(S("fashion").med_headline)} and {pct(S("fashion").med_typ_md)}), pet ({pct(S("pet").med_headline)} and {pct(S("pet").med_typ_md)}) and jewellery ({pct(S("jewellery").med_headline)} and {pct(S("jewellery").med_typ_md)}) delivered about what they said.</p>
            <p className="rp-aside">A note on the comparison: a headline is the biggest number a store advertised, often “up to”. The typical cut is the middle markdown on its discounted best-sellers, measured against the store’s own “was” price. Some gap is expected. The size of the gap is the finding.</p>
          </article>

          <div className="rp-wide">
            <PromiseDots />
          </div>

          <article className="rp-col">
            <div className="rp-scroll">
              <table className="rp-table">
                <caption>Promised and delivered, by industry. Offers seen 26–30 Nov 2026; prices in force 27–30 Nov 2026.</caption>
                <thead><tr><th>Industry</th><th>Stores</th><th>Typical headline</th><th>Typical cut on discounted best-sellers</th><th>Best-sellers marked down</th><th>Called it Black Friday</th></tr></thead>
                <tbody>
                  {BF.industries.map((i) => (
                    <tr key={i.industry}><th scope="row"><Link href={`/industries/${i.industry}`}>{SHORT[i.industry!]}</Link></th><td>{fmt(i.stores)}</td><td>{pct(i.med_headline)}</td><td>{pct(i.med_typ_md)}</td><td>{i.watched_discounted_pct}%</td><td>{i.bf_pct}%</td></tr>
                  ))}
                  <tr className="total"><th scope="row">All stores</th><td>{fmt(A.stores)}</td><td>{pct(A.med_headline)}</td><td>{pct(A.med_typ_md)}</td><td>{A.watched_discounted_pct}%</td><td>{A.bf_pct}%</td></tr>
                </tbody>
              </table>
            </div>
            <CiteCard id="cite-electronics" embed="promises" figure={`${E.med_headline}% → ${E.med_typ_md}%`}
              text={`Australian electronics stores advertised a typical ${E.med_headline}% off for Black Friday 2026; on the best-sellers they marked down, the typical cut was ${E.med_typ_md}%.`} />

            <h2 id="tactics">How stores discounted</h2>
            <p>Percent off was used by {A.pct_off_pct}% of stores with an offer. Free shipping was even more common, at {A.free_ship_pct}%, and it was the main lever in beauty and jewellery, where {S("beauty").free_ship_pct}% of stores offered it.</p>
            <p>Beauty is where gifts replaced discounts. {S("beauty").gwp_pct}% of beauty stores with an offer gave a gift with purchase, nearly double the {A.gwp_pct}% across all stores. Health followed at {S("health").gwp_pct}%. Their headline discounts were among the smallest.</p>
            <p>Electronics talked in dollars: {E.dollar_off_pct}% ran a dollars-off offer, the most of any industry. Fashion was the most likely to go sitewide, at {S("fashion").sitewide_pct}%.</p>
            <TacticTable />

            <h2 id="deepest">Where prices really fell</h2>
            <p>Across {fmt(A.watched)} watched best-sellers, {A.watched_discounted_pct}% were marked down below the store’s own “was” price. Homewares discounted the most of its range ({S("homewares").watched_discounted_pct}%). Jewellery discounted the least ({S("jewellery").watched_discounted_pct}%).</p>
            <p>The deepest markdowns came from a handful of stores that cut almost everything. Measured as the middle markdown across all their watched best-sellers, these were the ten deepest:</p>
            <div className="rp-scroll">
              <table className="rp-table">
                <thead><tr><th>Store</th><th>Industry</th><th>Middle markdown</th><th>Best-sellers marked down</th></tr></thead>
                <tbody>
                  {BF.deepest.map((d) => (
                    <tr key={d.domain}><th scope="row"><Link href={`/sites/${d.domain}`}>{d.name}</Link></th><td>{SHORT[d.industry]}</td><td>{d.all_md}%</td><td>{d.discounted} of {d.watched}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>Two of the top five sell rugs. Every figure here is measured against the store’s own “was” price.</p>

            <h2 id="cyber-monday">Cyber Monday: the sale ended</h2>
            <p>Cyber Monday is meant to be the second act. In our data it looked more like the lights coming on.</p>
            <p>We read the prices of {fmt(C.stores_both)} stores on both Black Friday weekend and Cyber Monday. Between the two, {fmt(C.rose)} watched products at {C.rose_stores} stores went up by 5% or more, and {fmt(C.back_to_was)} of those went back to exactly their Black Friday “was” price. Going the other way, {fmt(C.fell)} products at {C.fell_stores} stores got 5% or more cheaper.</p>
          </article>

          <div className="rp-wide">
            <SaleEnded />
          </div>

          <article className="rp-col">
            <CiteCard id="cite-cyber" embed="sale-ended" figure={fmt(C.back_to_was)}
              text={`On Cyber Monday 2026, ${fmt(C.back_to_was)} watched products at Australian online stores went back to exactly their Black Friday "was" price, and ${fmt(C.rose)} rose by 5% or more, against ${fmt(C.fell)} that fell.`} />

            <h2 id="limits">What we can and can’t say</h2>
            <ul className="rp-limits">
              <li>We began tracking most stores on 26 November, so we can’t compare Black Friday prices with October’s, or test whether “was” prices were charged before the sale.</li>
              <li>We watch the top-selling products in each store’s main categories, not whole catalogues.</li>
              <li>“Was” prices are each store’s own claim.</li>
              <li>The Cyber Monday figures cover the {fmt(C.stores_both)} stores we read on both dates, not the whole market.</li>
              <li>The report covers the Australian online stores we track in nine industries. The numbers are frozen as published.</li>
            </ul>

            <h2 id="data">Use the data</h2>
            <p>The industry figures are free to use with credit and a link to this page (<a href="https://creativecommons.org/licenses/by/4.0/" rel="license">CC BY 4.0</a>). <a href={CSV_URL} download>Download the CSV</a>. Every store in this report has its own record on SentientLogs, updated weekly: <Link href="/promotions">see who’s on sale now</Link> or <Link href="/compare">compare stores</Link>.</p>

            <h2 id="questions">Questions</h2>
            {FAQ.map(([q, a]) => (<div key={q} className="rp-faq"><h3>{q}</h3><p>{a}</p></div>))}
          </article>
        </IndustryProvider>
      </main>
    </>
  );
}
