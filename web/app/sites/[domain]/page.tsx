import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Header from "@/components/Header";
import { JsonLd } from "@/components/ui";
import ComingSoon from "@/components/ComingSoon";
import { getChanges, getProducts, getPromotions, getSite, getView } from "@/lib/data";
import { CARDS, dateAU, describeChange, fact, list, money, num, show, siteName, val } from "@/lib/format";
import { SITE_URL } from "@/lib/site";
import { industryName } from "@/lib/industries";
import { BRAND } from "@/lib/brand";
import { pageSchema, storeSchema } from "@/lib/schema";
import { industryPlates } from "@/lib/iso";
import { ACCENT } from "@/lib/accent";
import "../../home.css";

export const revalidate = 3600;
export const dynamicParams = true;

// Store pages are built the first time someone opens them (then refreshed hourly), not all at once on every deploy.
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: { params: Promise<{ domain: string }> }): Promise<Metadata> {
  const { domain } = await params;
  const s = await getSite(domain);
  if (!s) return { title: "Store not found" };
  const n = siteName(s);
  const bits = [num(s, "policies.returns.period_days") && `${num(s, "policies.returns.period_days")}-day returns`,
    num(s, "shipping.free_shipping_threshold") !== undefined && `free shipping over ${money(num(s, "shipping.free_shipping_threshold"))}`,
    list(s, "payments.bnpl_providers").length && `${list(s, "payments.bnpl_providers").length} BNPL options`].filter(Boolean).join(", ");
  return {
    title: `${n}: returns, shipping, Afterpay & promotions (updated ${dateAU(s.last_scanned_at)})`,
    description: `${n} (${s.domain}) facts, dated and sourced: ${bits || "returns, shipping, payments, loyalty and promotions"}. Tracked weekly by ${BRAND}.`,
    alternates: { canonical: `/sites/${s.domain}` },
  };
}

const YEAR_START = (y: number) => Date.UTC(y, 0, 1);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** Buy now, pay later providers as shown on the page (Afterpay, not afterpay). */
const bnplNames = (s: Parameters<typeof num>[0]) => (list(s, "payments.bnpl_providers").length ? show(s, "payments.bnpl_providers").split(/,\s*/) : []);

/** The store's key policies in one sentence, written from its own facts. */
function headline(s: Parameters<typeof num>[0]): string {
  const ret = num(s, "policies.returns.period_days"), fs = num(s, "shipping.free_shipping_threshold");
  const fee = num(s, "shipping.standard_shipping_cost"), bnpl = bnplNames(s);
  const parts = [
    ret !== undefined && `${ret}-day returns`,
    fs !== undefined && (fs === 0 ? "free shipping on every order" : `free shipping over ${money(fs)}`),
    fee !== undefined && fee > 0 && `${money(fee)} standard delivery`,
    fact(s, "payments.bnpl_providers") && (bnpl.length ? `${and(bnpl)} at checkout` : "no buy now, pay later"),
  ].filter(Boolean) as string[];
  if (!parts.length) return "We haven't found this store's key policies yet. They'll appear here once a scan reads them.";
  const t = parts.join(", ");
  return t[0].toUpperCase() + t.slice(1) + ".";
}

export default async function SitePage({ params }: { params: Promise<{ domain: string }> }) {
  const { domain } = await params;
  const [s, promos, changes, products, medians] = await Promise.all([getSite(domain), getPromotions([domain]), getChanges(365, [domain]),
    getProducts(domain), getView<Record<string, Record<string, number | null>>>("medians")]);
  if (!s) notFound();
  const name = siteName(s);
  const slug = s.industry || "jewellery", ind = industryName(slug), short = ind.split(" & ")[0].toLowerCase();
  const acc = ACCENT[slug] ?? ACCENT.electronics, plate = industryPlates({}, slug)[0];

  // how it compares with the market: the industry's medians, worked out after each scan
  const market = (key: string) => medians?.[slug]?.[key] ?? undefined;
  const cmp = [
    { label: "Free-shipping minimum", key: "shipping.free_shipping_threshold", unit: "$", better: "lower" },
    { label: "Standard delivery fee", key: "shipping.standard_shipping_cost", unit: "$", better: "lower" },
    { label: "Returns window", key: "policies.returns.period_days", unit: "days", better: "higher" },
  ].map((c) => ({ ...c, mine: num(s, c.key), med: market(c.key) ?? undefined }));
  const fmtv = (c: { unit: string }, v?: number) => (v === undefined ? "Not stated" : c.unit === "$" ? money(v)! : `${v} ${c.unit}`);
  const bnpl = bnplNames(s);

  // promotions timeline for the current year
  const year = new Date().getUTCFullYear();
  const y0 = YEAR_START(year), y1 = YEAR_START(year + 1), span = y1 - y0;
  const bars = promos.map((p) => {
    const a = new Date(p.starts || p.first_seen).getTime();
    const b = p.ends ? new Date(p.ends).getTime() + 864e5 : p.live ? Date.now() : new Date(p.last_seen).getTime() + 864e5;
    return { p, a: Math.max(a, y0), b: Math.min(b, y1), known: !!p.starts };
  }).filter((x) => x.b > x.a && x.b > y0 && x.a < y1).sort((x, y) => x.a - y.a);
  const live = promos.filter((p) => p.live);

  const stores = num(s, "site_identity.store_count");
  const states = val(s, "site_identity.states_with_stores");
  const platform = val(s, "tech_stack.platform");
  const comparable = cmp.filter((c) => c.mine !== undefined && c.med !== undefined);
  const better = comparable.filter((c) => (c.better === "lower" ? c.mine! < c.med! : c.mine! > c.med!));

  const figs: [string, string, string][] = [
    ...cmp.map((c) => [fmtv(c, c.mine), c.label.toLowerCase(), c.med !== undefined ? `${ind} median ${fmtv(c, c.med)}` : "No industry median yet"] as [string, string, string]),
    [fact(s, "payments.bnpl_providers") ? String(bnpl.length) : "—", bnpl.length === 1 ? "buy now, pay later option" : "buy now, pay later options", bnpl.length ? and(bnpl) : "None found"],
    [String(promos.length), promos.length === 1 ? "promotion recorded" : "promotions recorded", `${live.length} live now`],
  ];

  return (
    <div className="h i-page">
      <Header active="/sites" />
      <JsonLd data={pageSchema({ type: "ProfilePage", name: `${name}: returns, shipping, payments and promotions`, path: `/sites/${s.domain}`,
        crumbs: [["Industries", "/industries"], [ind, `/industries/${slug}`], [name]],
        dateModified: s.last_scanned_at, extra: [{ ...storeSchema(s, name), mainEntityOfPage: { "@id": `${SITE_URL}/sites/${s.domain}#page` } }] })} />
      <main>
        <section style={{ background: acc.wash, borderBottom: "1px solid #F1F5F9", overflow: "hidden" }}>
          <div className="h-col i-hero">
            <div className="i-hero-text">
              <p style={{ margin: "0 0 18px", fontSize: 13, color: "#64748B" }}>
                <Link href="/sites" style={{ color: "#64748B" }}>Stores</Link> / <Link href={`/industries/${slug}`} style={{ color: "#64748B" }}>{ind}</Link> / {name}</p>
              <p style={{ margin: "0 0 10px", fontSize: 14, fontWeight: 700, color: acc.ink }}>{ind} store</p>
              <h1 style={{ margin: 0, fontSize: "clamp(36px, 4vw, 52px)", lineHeight: 1.04, letterSpacing: "-1.8px", fontWeight: 800, overflowWrap: "anywhere" }}>{name}</h1>
              <div className="i-rule" style={{ background: acc.line }} />
              <p className="i-stand" style={{ marginTop: 22 }}>{headline(s)}</p>
              <div className="st-tags">
                <a href={s.homepage_url || `https://${s.domain}`} rel="nofollow noopener" target="_blank">{s.domain}</a>
                {platform && <span>{String(platform)}</span>}
                {stores !== undefined && <span>{stores} physical stores{Array.isArray(states) && states.length ? ` · ${states.map((x: string) => x.toUpperCase()).join(", ")}` : ""}</span>}
              </div>
              <p style={{ margin: "14px 0 0", fontSize: 14, color: "#64748B" }}>Tracked since {dateAU(s.first_scanned_at)}. Last read {dateAU(s.last_scanned_at)}.</p>
              <div className="i-actions" style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 22 }}>
                <Link href={`/compare?sites=${s.domain}`} className="h-btn" style={{ height: 46, fontSize: 15 }}>Compare with other stores</Link>
                <ComingSoon label="Get alerts" />
              </div>
            </div>
            {plate && (
              <svg className="i-plate" viewBox="0 0 260 240" aria-hidden="true">
                {plate.shapes.map((x, k) => <path key={k} d={x.d} fill={x.f} stroke={x.st} strokeWidth={x.sw} opacity={x.o} strokeLinejoin="round" strokeLinecap="round" />)}
                {plate.texts.map((t, k) => <text key={k} transform={t.m} fontFamily="Inter" fontWeight={t.w} fontSize={t.size} fill={t.f} textAnchor="middle">{t.s}</text>)}
              </svg>
            )}
          </div>
        </section>

        <nav className="h-col st-nav" aria-label="On this page">
          <a href="#compare">How it compares</a><a href="#record">The record</a><a href="#changes">Changes</a>
          <a href="#promos">Promotions</a><a href="#products">Prices</a>
        </nav>

        <section className="h-col" style={{ paddingTop: 32, paddingBottom: 56 }}>
          <div className="i-figs">
            {figs.map(([a, b, c]) => <div key={b} className="i-fig"><b>{a}</b><span>{b}</span><small>{c}</small></div>)}
          </div>
        </section>

        <section id="compare" className="h-band" aria-labelledby="cmp-h"><div className="h-col h-sec" style={{ paddingTop: 64, paddingBottom: 64 }}>
          <p className="h-eye">How it compares</p>
          <h2 id="cmp-h" className="h-h2" style={{ fontSize: 30 }}>{comparable.length
            ? `Better than the ${short} median on ${better.length} of ${comparable.length}.`
            : `Not enough facts yet to compare with other ${short} stores.`}</h2>
          <p className="h-lede">Each line runs from nothing to the higher of the two values. The yellow dot is {name}; the grey mark is the median for {ind.toLowerCase()} stores.</p>
          <div className="i-panel st-cmp">
            {cmp.map((c) => {
              const m = Math.max(c.mine ?? 0, c.med ?? 0) * 1.15 || 1;
              const good = c.mine !== undefined && c.med !== undefined && (c.better === "lower" ? c.mine <= c.med : c.mine >= c.med);
              return (
                <div key={c.key} className="st-crow">
                  <div className="st-l"><b>{c.label}</b><span>{c.better === "lower" ? "Lower is better for shoppers" : "Longer is better for shoppers"}</span></div>
                  <div className="st-track" role="img" aria-label={`${c.label}: ${name} ${fmtv(c, c.mine)}, median ${fmtv(c, c.med)}`}>
                    {c.med !== undefined && <i className="st-med" style={{ left: `${(c.med / m) * 100}%` }}><em>Median {fmtv(c, c.med)}</em></i>}
                    {c.mine !== undefined && <i className="st-dot" style={{ left: `${(c.mine / m) * 100}%` }} />}
                  </div>
                  <div className="st-v"><b>{fmtv(c, c.mine)}</b><span>{c.mine === undefined || c.med === undefined ? "" : c.mine === c.med ? "Same as median" : good ? "Better than median" : "Behind median"}</span></div>
                </div>
              );
            })}
          </div>
        </div></section>

        <section id="record" className="h-col h-sec" style={{ paddingTop: 64, paddingBottom: 64 }} aria-labelledby="rec-h">
          <p className="h-eye">The record</p>
          <h2 id="rec-h" className="h-h2" style={{ fontSize: 30 }}>Everything we've read on {name}.</h2>
          <p className="h-lede">Each fact comes from the store's own pages. Open "Sources" under a card for the exact wording, highlighted, and a link to the page.</p>
          <div className="st-cards">
            {CARDS.map((c) => {
              const rows = c.rows.filter(([k]) => fact(s, k));
              if (!rows.length) return null;
              const quotes = rows.map(([k, l]) => ({ l, f: fact(s, k)! })).filter((x) => x.f.q || x.f.u);
              return (
                <div key={c.id} className="i-panel st-card">
                  <p className="i-pt">{c.title}</p>
                  {rows.map(([k, l, as]) => (
                    <div key={k} className="kv"><span className="k">{l}</span><span className="v">{show(s, k, as)}</span></div>
                  ))}
                  {quotes.length > 0 && (
                    <details className="st-src">
                      <summary>Sources · seen {dateAU(rows.map(([k]) => fact(s, k)!.at).sort().pop()!)}</summary>
                      {quotes.map(({ l, f }) => (
                        <p key={l}><b>{l}:</b> {f.q ? <mark>“{f.q}”</mark> : <span style={{ color: "#64748B" }}>read by code from the page</span>}
                          {f.u && <> · <a href={f.u} rel="nofollow noopener" target="_blank">page</a></>}</p>
                      ))}
                    </details>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section id="changes" className="h-break" aria-labelledby="ch-h"><div className="h-col h-sec" style={{ paddingTop: 64, paddingBottom: 64 }}>
          <p className="h-eye" style={{ color: "#FACC15" }}>Changes</p>
          <h2 id="ch-h" className="h-h2" style={{ fontSize: 30, color: "#FFFFFF" }}>{changes.length
            ? `${changes.length} ${changes.length === 1 ? "change" : "changes"} in the last year.`
            : "No changes yet."}</h2>
          {changes.length === 0 ? (
            <p className="h-lede" style={{ color: "#D1D5DB" }}>History for {name} started on {dateAU(s.first_scanned_at)}. Changes appear here once a later scan sees them, each with the before and after values.</p>
          ) : (
            <ol className="st-feed">
              {changes.map((c, i) => {
                const d = describeChange(c);
                return (
                  <li key={i}>
                    <time>{dateAU(c.at)}</time>
                    <div><p>{name} {d.text}</p><span>{c.category.replace(/_/g, " ")} · {c.confirmed ? "confirmed on the next scan" : "waiting for the next scan to confirm"}</span></div>
                    {d.significance === "High" && <em>Key fact</em>}
                  </li>
                );
              })}
            </ol>
          )}
        </div></section>

        <section id="promos" className="h-col h-sec" style={{ paddingTop: 64, paddingBottom: 64 }} aria-labelledby="pr-h">
          <p className="h-eye">Promotions</p>
          <h2 id="pr-h" className="h-h2" style={{ fontSize: 30 }}>{bars.length ? `${bars.length} ${bars.length === 1 ? "promotion" : "promotions"} in ${year}, ${live.length} live now.` : `No promotions recorded for ${year} yet.`}</h2>
          {bars.length > 0 && (
            <div className="i-panel st-time">
              <div className="st-time-in">
                <div className="st-months">{MONTHS.map((m) => <span key={m}>{m}</span>)}</div>
                {bars.slice(0, 40).map(({ p, a, b, known }, i) => (
                  <div key={i} className="st-bar">
                    <span title={p.discount || ""}>{p.name}</span>
                    <span><i title={`${dateAU(a)} – ${dateAU(b)}`} style={{ left: `${((a - y0) / span) * 100}%`, width: `${Math.max(0.6, ((b - a) / span) * 100)}%`, background: p.live ? "#FACC15" : known ? "#0F172A" : "#CBD5E1" }} /></span>
                  </div>
                ))}
              </div>
              <p className="st-key"><i style={{ background: "#FACC15" }} />Live now <i style={{ background: "#0F172A" }} />Dates stated by the store <i style={{ background: "#CBD5E1" }} />Dates from when we saw it</p>
            </div>
          )}
        </section>

        <section id="products" className="h-band" aria-labelledby="pd-h"><div className="h-col h-sec" style={{ paddingTop: 64, paddingBottom: 80 }}>
          <p className="h-eye">Prices</p>
          <h2 id="pd-h" className="h-h2" style={{ fontSize: 30 }}>{products.length ? `${products.length} products on the watch list.` : "No product prices for this store yet."}</h2>
          <p className="h-lede">The top products in each of the store's main categories, checked weekly. Prices come from the store's own product data.</p>
          {products.length > 0 && (
            <div className="i-panel" style={{ padding: 0, overflowX: "auto", textAlign: "left" }}>
              <table className="t" style={{ minWidth: 640 }}>
                <thead><tr><th style={{ paddingLeft: 20 }}>Product</th><th>Category</th><th>Price</th><th>Price history</th></tr></thead>
                <tbody>
                  {products.slice(0, 60).map((p, i) => {
                    const ps = p.prices || [];
                    const cur = ps[ps.length - 1];
                    const prev = ps.length > 1 ? ps[ps.length - 2] : undefined;
                    return (
                      <tr key={i}>
                        <td style={{ paddingLeft: 20 }}>{p.url ? <a href={p.url} rel="nofollow noopener" target="_blank" style={{ color: "#0F172A" }}>{p.title}</a> : p.title}</td>
                        <td style={{ color: "#64748B" }}>{p.type || "—"}</td>
                        <td style={{ fontWeight: 700 }}>{cur?.price != null ? money(Number(cur.price)) : "—"}{cur?.compare_at && Number(cur.compare_at) > Number(cur.price) ? <div style={{ fontSize: 12, color: "#94A3B8", textDecoration: "line-through" }}>{money(Number(cur.compare_at))}</div> : null}</td>
                        <td style={{ color: "#64748B", fontSize: 13 }}>{prev ? `Was ${money(Number(prev.price))} until ${dateAU(cur.from)}` : `Unchanged since ${dateAU(cur?.from || p.first_seen)}`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div></section>
      </main>
    </div>
  );
}
