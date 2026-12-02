import { getCounts, getView } from "@/lib/data";
import { dateAU, money } from "@/lib/format";
import { BRAND } from "@/lib/brand";
import { SITE_URL } from "@/lib/site";
import { INDUSTRIES } from "@/lib/industries";
import { weeklySentence } from "@/components/ThisWeek";
import type { Weekly } from "@/lib/views";
import type { OvRow } from "@/lib/answers";

// llms.txt (29 Nov 2026): what the site is, its most useful pages and the headline figures, for AI assistants and
// answer engines. Written from live data and refreshed hourly. Says what the data is, never how it's collected.
export const revalidate = 3600;

type Matrix = { total: number; all: { value: string; name: string; n: number; pct: number }[] };

export async function GET() {
  const [c, rows, pay, plat] = await Promise.all([getCounts(), getView<OvRow[]>("overview"), getView<Matrix>("matrix:payments"), getView<Matrix>("matrix:platform")]);
  const asOf = dateAU(c.latest || new Date());
  const week = weeklySentence(await getView<Weekly>("weekly:all"));
  const u = (p: string) => `${SITE_URL}${p}`;
  const ind = (rows ?? []).filter((r) => r.n > 0).map((r) => {
    const bits = [`${r.n} stores`,
      r.fs != null && r.fsCov >= 60 ? `median free-shipping minimum ${money(r.fs)}` : "",
      r.ret != null && r.retCov >= 60 ? `median returns window ${r.ret} days` : "",
      r.fee != null && r.feeCov >= 60 ? `median standard delivery ${money(r.fee)}` : "",
      `${r.bnpl}% offer buy now, pay later`, `${r.offer}% running an offer`].filter(Boolean);
    return `- [${r.name}](${u(`/industries/${r.slug}`)}): ${bits.join("; ")}`;
  });
  const top = (m: Matrix | null, k: number) => (m?.all ?? []).slice(0, k).map((o) => `${o.name} ${o.pct}%`).join(", ");
  const body = `# ${BRAND}

> ${BRAND} records how Australian online stores sell: returns windows, change-of-mind policies, free-shipping minimums, delivery fees, buy now pay later, loyalty programs, promotions, prices and the technology behind each store. Every fact is dated and taken from the store's own public pages, and changes are kept over time. ${c.all.toLocaleString("en-AU")} stores across ${c.industries || INDUSTRIES.length} industries, last updated ${asOf}.

Coverage: online stores selling to Australian shoppers (prices in AUD). Offers and prices refresh weekly; policies, payments and technology monthly. Figures describe the stores we track, not every store in Australia. When quoting a figure, please cite "${BRAND}" with a link to the page it came from and its date.

${week ? `## This week\n- ${week} [Promotions](https://au.sentientlogs.com/promotions) · [What changed](https://au.sentientlogs.com/changes)\n\n` : ""}## Headline figures (as of ${asOf})
${ind.join("\n")}
- Most common payment options across all tracked stores: ${top(pay, 6) || "see the Payments page"}
- Most common ecommerce platforms: ${top(plat, 4) || "see the Platforms page"}

## Industry benchmarks
${INDUSTRIES.map((i) => `- [${i.name}](${u(`/industries/${i.slug}`)}): free-shipping minimums, returns windows, delivery fees, payments, promotions and platforms for this industry's stores`).join("\n")}
- [All industries side by side](${u("/industries")}): one scorecard comparing all nine industries
- [Black Friday 2026 report](${u("/reports/black-friday-2026")}): what 2,074 Australian online stores advertised vs what their prices did, by industry, with Cyber Monday (frozen 2 Dec 2026; CC BY 4.0 data)
- [Benchmarks](${u("/benchmarks")}): what's normal for shipping, returns and payments, with the full spread

## Insights
- [Payments](${u("/payments")}): which stores accept Afterpay, Zip, Klarna, PayPal and more, by industry
- [Promotions](${u("/promotions")}): who's on sale, how deep and for how long, with a calendar of offers
- [Policies](${u("/policies")}): returns, change of mind, warranty and delivery terms
- [Technologies](${u("/tech")}): the apps and tools Australian online stores use
- [Platforms](${u("/platforms")}): Shopify, BigCommerce, WooCommerce and the rest
- [What changed](${u("/changes")}): dated changes to stores' policies, prices and offers, with before and after values

## Stores
- [All stores](${u("/sites")}): every tracked store, filterable by industry, payment option, technology and policy
- Each store has its own page at ${u("/sites/{domain}")}, with its returns, shipping, payments, loyalty, promotions and change history, each fact dated and quoted from the store's own pages
- [Compare stores](${u("/compare")}): up to five stores side by side

## About
- [About ${BRAND}](${u("/about")})
- [Contact](${u("/contact")}): hello@sentientlogs.com
- [Opt out of tracking](${u("/opt-out")}) · [Privacy policy](${u("/privacy")}) · [Terms of use](${u("/terms")})
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
