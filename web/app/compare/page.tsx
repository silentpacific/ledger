import Link from "next/link";
import type { Metadata } from "next";
import Header from "@/components/Header";
import ComingSoon from "@/components/ComingSoon";
import { getCounts, getPromotions, getSitesIn, getView, Site } from "@/lib/data";
import type { Ref } from "@/lib/views";
import SitePicker from "@/components/SitePicker";
import { industryName } from "@/lib/industries";
import { isDiscount, list, maxPct, money, num, show, siteName } from "@/lib/format";
import { storeLine } from "@/lib/storeLine";
import { ACCENT } from "@/lib/accent";
import { pageSchema } from "@/lib/schema";
import { JsonLd } from "@/components/ui";
import "../home.css";

export const metadata: Metadata = {
  title: "Compare Australian online stores side by side",
  description: "Compare returns, shipping, buy now pay later, loyalty and live promotions across Australian online stores, in any industry.",
  alternates: { canonical: "/compare" },
};

type RowDef = { label: string; get: (s: Site) => string; score?: (s: Site) => number | undefined; better?: "low" | "high"; med?: string };

export default async function Compare({ searchParams }: { searchParams: Promise<{ sites?: string; add?: string; diff?: string }> }) {
  const sp = await searchParams;
  let asked = (sp.sites ? sp.sites.split(",") : []).map((d) => d.trim().toLowerCase()).filter(Boolean);
  if (sp.add) asked.push(sp.add);
  asked = [...new Set(asked)].slice(0, 5);
  const [sites, promos, cv, medians] = await Promise.all([getSitesIn(asked), asked.length ? getPromotions(asked) : Promise.resolve([]),
    getView<{ suggestions: { name: string; sites: Ref[] }[] }>("compare"), getView<Record<string, Record<string, number | null>>>("medians")]);
  const counts = await getCounts();
  const onlyDiff = sp.diff === "1";
  const href = (diff: boolean) => `/compare?${new URLSearchParams({ sites: sites.map((s) => s.domain).join(","), ...(diff ? { diff: "1" } : {}) })}#lines`;

  // a median column when every chosen store is in the same industry
  const one = sites.length && sites.every((s) => s.industry === sites[0].industry) ? sites[0].industry : null;
  const med = (key: string, f: (n: number) => string) => { const m = one ? medians?.[one]?.[key] : null; return m == null ? "—" : f(m); };
  const days = (n: number) => `${n} days`;

  const headline = (s: Site) => {
    const p = promos.filter((x) => x.domain === s.domain && x.live && isDiscount(x)).sort((a, b) => maxPct(b) - maxPct(a))[0];
    return p ? `${p.name}${p.discount && !p.name.includes(p.discount) ? `: ${p.discount}` : ""}` : "None seen";
  };
  const groups: [string, RowDef[]][] = [
    ["Returns", [
      { label: "Returns window", get: (s) => (num(s, "policies.returns.period_days") !== undefined ? days(num(s, "policies.returns.period_days")!) : "Not stated"), score: (s) => num(s, "policies.returns.period_days"), better: "high", med: med("policies.returns.period_days", days) },
      { label: "Change of mind", get: (s) => show(s, "policies.returns.change_of_mind") },
      { label: "Free returns", get: (s) => show(s, "policies.returns.free_returns") }]],
    ["Shipping", [
      { label: "Free shipping over", get: (s) => (num(s, "shipping.free_shipping_threshold") !== undefined ? money(num(s, "shipping.free_shipping_threshold"))! : "Not stated"), score: (s) => num(s, "shipping.free_shipping_threshold"), better: "low", med: med("shipping.free_shipping_threshold", (n) => money(n)!) },
      { label: "Standard delivery", get: (s) => show(s, "shipping.standard_shipping_cost", (v) => money(v) ?? String(v)), score: (s) => num(s, "shipping.standard_shipping_cost"), better: "low", med: med("shipping.standard_shipping_cost", (n) => money(n)!) },
      { label: "Express", get: (s) => show(s, "shipping.express_available") },
      { label: "Click and collect", get: (s) => show(s, "shipping.click_and_collect") }]],
    ["Payments", [
      { label: "Buy now, pay later", get: (s) => show(s, "payments.bnpl_providers"), score: (s) => list(s, "payments.bnpl_providers").length || undefined, better: "high" }]],
    ["Loyalty", [
      { label: "Programme", get: (s) => show(s, "loyalty.program") },
      { label: "Welcome offer", get: (s) => show(s, "loyalty.welcome_offer") },
      { label: "Birthday", get: (s) => show(s, "loyalty.birthday_reward") }]],
    ["Promotions", [
      { label: "Headline offer now", get: headline },
      { label: "Discounts seen since tracking began", get: (s) => String(promos.filter((x) => x.domain === s.domain && isDiscount(x)).length) },
      { label: "Deepest discount seen", get: (s) => { const m = Math.max(0, ...promos.filter((x) => x.domain === s.domain).map(maxPct)); return m ? `Up to ${m}%` : "—"; } }]],
    ["The business", [
      { label: "Industry", get: (s) => industryName(s.industry) },
      { label: "Physical stores", get: (s) => show(s, "site_identity.store_count") },
      { label: "Platform", get: (s) => show(s, "tech_stack.platform") }]],
  ];
  const best = (r: RowDef) => {
    if (!r.score) return undefined;
    const xs = sites.map(r.score).filter((x): x is number => x !== undefined);
    if (xs.length < 2) return undefined;
    return r.better === "low" ? Math.min(...xs) : Math.max(...xs);
  };
  const scored = groups.flatMap(([, rows]) => rows).filter((r) => best(r) !== undefined);
  const wins = (s: Site) => scored.filter((r) => r.score!(s) === best(r)).length;

  // where they differ most: the spread on each number we can compare
  const spread = [
    { what: "Returns window", key: "policies.returns.period_days", f: days, good: "high" },
    { what: "Free-shipping minimum", key: "shipping.free_shipping_threshold", f: (n: number) => money(n)!, good: "low" },
    { what: "Standard delivery fee", key: "shipping.standard_shipping_cost", f: (n: number) => money(n)!, good: "low" },
  ].map((x) => {
    const vs = sites.map((s) => ({ s, v: num(s, x.key) })).filter((y): y is { s: Site; v: number } => y.v !== undefined).sort((a, b) => a.v - b.v);
    if (vs.length < 2 || vs[0].v === vs[vs.length - 1].v) return null;
    const lo = vs[0], hi = vs[vs.length - 1], bestOne = x.good === "low" ? lo : hi;
    const gap = lo.v === 0 ? Infinity : hi.v / lo.v;
    return { what: x.what, range: `${x.f(lo.v)} to ${x.f(hi.v)}`, gap,
      note: `${siteName(bestOne.s)} is best for shoppers${lo.v === 0 && x.good === "low" ? ", at nothing" : ""}.`,
      head: x.good === "high"
        ? `${siteName(hi.s)} gives shoppers ${gap >= 1.95 && gap < 2.05 ? "twice as long" : gap >= 2 && gap < Infinity ? `${Math.round(gap * 10) / 10} times as long` : "longer"} to return.`
        : `${siteName(lo.s)} has the lowest ${x.what.toLowerCase()}, at ${x.f(lo.v)}.` };
  }).filter((x): x is NonNullable<typeof x> => !!x);
  const bnpl = sites.map((s) => list(s, "payments.bnpl_providers").length);
  if (sites.length > 1 && Math.min(...bnpl) !== Math.max(...bnpl)) {
    const most = sites[bnpl.indexOf(Math.max(...bnpl))];
    spread.push({ what: "Buy now, pay later", range: `${Math.min(...bnpl)} to ${Math.max(...bnpl)} options`, gap: 0, note: `${siteName(most)} offers the most.`, head: `${siteName(most)} offers the most ways to pay later.` });
  }
  const lead = [...spread].sort((a, b) => b.gap - a.gap)[0];
  const suggestions = cv?.suggestions ?? [];
  const differs = (r: RowDef) => new Set(sites.map(r.get)).size > 1;

  return (
    <div className="h ov i-page">
      <Header active="/compare" />
      <JsonLd data={pageSchema({ name: "Compare stores side by side", path: "/compare", crumbs: [["Compare"]], items: sites.map((s) => ({ name: siteName(s), path: `/sites/${s.domain}` })) })} />
      <main>
        <section className="h-col" style={{ paddingTop: 48, paddingBottom: 36, textAlign: "center" }}>
          <p className="h-eye">Compare</p>
          <h1 style={{ margin: 0, fontSize: "clamp(36px, 4vw, 48px)", lineHeight: 1.05, letterSpacing: "-1.6px", fontWeight: 800 }}>Compare stores side by side</h1>
          <p className="h-lede" style={{ margin: "14px auto 0", fontSize: 18 }}>Add up to five stores from any industry. We line up their returns, shipping, payments and loyalty, and mark the best for shoppers on each line.</p>
          <div className="cmp-pick"><SitePicker chosen={sites.map((s) => ({ domain: s.domain, name: siteName(s) }))} counts={counts.ind} /></div>
        </section>

        {sites.length === 0 && (
          <section className="h-col" style={{ paddingBottom: 80 }}>
            <div className="cmp-start">
              <div className="i-panel">
                <p className="i-pt">Start with one of these</p>
                {suggestions.map((g) => (
                  <Link key={g.name} href={`/compare?sites=${g.sites.map((x) => x.domain).join(",")}`} className="cmp-sug">
                    <b>{g.name}</b><span>{g.sites.map((x) => x.name).join(", ")}</span>
                  </Link>
                ))}
              </div>
              <div className="i-panel">
                <p className="i-pt">Questions a comparison answers</p>
                {["Which competitor has the lowest free-shipping minimum?", "Who offers Afterpay, Zip or Klarna, and who doesn't?",
                  "Whose returns window is longest, and is change of mind accepted?", "Who discounts most often, and how deep?",
                  "Who has a loyalty programme, and what does joining get you?"].map((x) => <p key={x} className="cmp-q">{x}</p>)}
              </div>
            </div>
          </section>
        )}

        {sites.length > 0 && <>
          <section className="h-col" style={{ paddingBottom: 56 }}>
            <div className="cmp-cards" style={{ gridTemplateColumns: `repeat(${Math.min(sites.length, 3)}, minmax(0, 1fr))` }}>
              {sites.map((s) => (
                <Link key={s.domain} href={`/sites/${s.domain}`} className="cmp-card">
                  <span className="cmp-ind" style={{ color: (ACCENT[s.industry || ""] ?? ACCENT.electronics).ink }}>{industryName(s.industry)}</span>
                  <b>{siteName(s)}</b>
                  <span className="cmp-line">{storeLine(s)}</span>
                  {scored.length > 0 && <span className="cmp-wins"><strong>{wins(s)}</strong> of {scored.length} lines best</span>}
                </Link>
              ))}
            </div>
          </section>

          {spread.length > 0 && (
            <div className="h-col">
              <div className="ov-dark" aria-labelledby="df-h">
                <p className="h-eye" style={{ color: "#FACC15" }}>Where they differ most</p>
                <h2 id="df-h" className="h-h2" style={{ fontSize: 28, color: "#FFFFFF" }}>{lead.head}</h2>
                <div className="cmp-gaps">
                  {spread.map((g) => <div key={g.what}><span>{g.what}</span><b>{g.range}</b><span>{g.note}</span></div>)}
                </div>
              </div>
            </div>
          )}

          <section id="lines" className="h-col" style={{ paddingTop: 56, paddingBottom: 72 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16, textAlign: "left" }}>
              <div><h2 className="h-h2" style={{ fontSize: 28, margin: 0 }}>Line by line</h2>
                <p className="h-lede" style={{ marginTop: 8 }}>Yellow marks the best for shoppers on each line. Open a store for the wording behind every value.</p></div>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <Link scroll={false} href={href(!onlyDiff)} className={`ch-toggle${onlyDiff ? " on" : ""}`} aria-pressed={onlyDiff}><i aria-hidden="true" />Only show differences</Link>
                <ComingSoon label="Save" />
              </div>
            </div>
            <div className="i-panel" style={{ padding: "6px 6px 14px", marginTop: 20, overflowX: "auto" }}>
              <table className="t cmp2" style={{ minWidth: 220 + sites.length * 180 + (one ? 150 : 0) }}>
                <thead><tr><th style={{ width: 220 }}></th>
                  {sites.map((s) => <th key={s.domain}><Link href={`/sites/${s.domain}`}>{siteName(s)}</Link></th>)}
                  {one && <th className="cmp-med">{industryName(one)} median</th>}</tr></thead>
                <tbody>
                  {groups.map(([g, rows]) => {
                    const shown = rows.filter((r) => !onlyDiff || differs(r));
                    if (!shown.length) return null;
                    return [
                      <tr key={g} className="cmp-grp"><td colSpan={sites.length + 1 + (one ? 1 : 0)}>{g}</td></tr>,
                      ...shown.map((r) => {
                        const b = best(r);
                        return (
                          <tr key={g + r.label}>
                            <td>{r.label}</td>
                            {sites.map((s) => {
                              const v = r.get(s), isBest = b !== undefined && r.score!(s) === b;
                              return <td key={s.domain}><span className={isBest ? "cmp-best" : v === "Not stated" ? "cmp-none" : ""}>{v}</span></td>;
                            })}
                            {one && <td className="cmp-med">{r.med ?? ""}</td>}
                          </tr>
                        );
                      }),
                    ];
                  })}
                </tbody>
              </table>
            </div>
            <p style={{ margin: "14px 0 0", fontSize: 13, color: "#64748B", textAlign: "left" }}>"Not stated" means the store doesn't publish it, not that it isn't offered. Share this comparison by copying the page address.</p>
          </section>
        </>}
      </main>
    </div>
  );
}
