import { JsonLd } from "@/components/ui";
import type { QA } from "@/lib/answers";
import { aboutData } from "@/lib/answers";
import Share from "@/components/Share";

/** A one-sentence, dated fact under a page's headline: written to be quoted as it stands. */
export function KeyFact({ text, dark = false }: { text: string; dark?: boolean }) {
  return (
    <div id="key-fact" className={`kf-wrap${dark ? " dark" : ""}`}>
      <p className={`kf${dark ? " dark" : ""}`}><span className="kf-l">Key fact</span>{text}</p>
      <Share text={text} anchor="key-fact" dark={dark} label="Share this fact" />
    </div>
  );
}

/** Questions people ask, answered from the page's own data, with FAQPage structured data. */
export function PageFaq({ faqs, title = "Questions" }: { faqs: QA[]; title?: string }) {
  if (!faqs.length) return null;
  return (
    <section className="h-col faq2" aria-labelledby="faq-h">
      <h2 id="faq-h" className="h-h2" style={{ fontSize: 28 }}>{title}</h2>
      <div className="faq2-grid">
        {faqs.map((f) => <div key={f.q} className="i-panel"><h3>{f.q}</h3><p>{f.a}</p></div>)}
      </div>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) }} />
    </section>
  );
}

/** What the figures are and how fresh they are, with a citation to copy. Never how facts are collected or checked. */
export async function AboutData({ path, scope }: { path: string; scope?: string }) {
  const d = await aboutData(path);
  return (
    <section className="h-col ad" aria-labelledby="ad-h">
      <div className="ad-box">
        <div>
          <h2 id="ad-h">About our data</h2>
          <p>Every figure comes from Australian online stores' own public web pages, and each fact is dated. Offers and prices are refreshed weekly; policies, payments and technology monthly. Figures cover the {d.stores.toLocaleString("en-AU")} stores we track{scope ? ` (${scope})` : ""}, not every store in Australia. Last updated {d.asOf}.</p>
        </div>
        <div className="ad-cite">
          <span>Cite this page</span>
          <code>{d.cite}</code>
        </div>
      </div>
    </section>
  );
}
