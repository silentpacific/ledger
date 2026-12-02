"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useIndustry } from "./IndustryContext";
import { BF, DOTS_URL, SHORT, type Dot } from "@/lib/reports/bf2026";

/**
 * "Every dot is a store" with the promised / prices toggle (folds the "promise vs price" chart in, Rahul 2 Dec 2026).
 * One strip per industry; each dot is a store placed by the biggest discount it advertised, or by the typical cut on
 * its discounted watched best-sellers. Dots glide between the two (CSS transform transition). Store names on hover
 * (approved 2 Dec 2026). Colour never carries identity: rows are labelled, highlights are amber + ring, and the same
 * numbers are in the table view and in the server-rendered table under the chart.
 */
const RIGHT = 24, ROW = 58, TOP = 34;
const MOBILE_LABEL: Record<string, string> = { "sports-outdoors": "Sports", "baby-kids": "Baby & kids", electronics: "Electronics", homewares: "Homewares" };
const jitter = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return ((Math.abs(h) % 1000) / 1000 - 0.5) * 30; };
type Mode = "promised" | "prices";
type Flag = "" | "s" | "g" | "b";

export default function PromiseDots() {
  const { slug } = useIndustry();
  const box = useRef<HTMLDivElement>(null);
  const [dots, setDots] = useState<Dot[] | null>(null);
  const [err, setErr] = useState(false);
  const [mode, setMode] = useState<Mode>("promised");
  const [flag, setFlag] = useState<Flag>("");
  const [q, setQ] = useState("");
  const [tip, setTip] = useState<{ d: Dot; x: number; y: number } | null>(null);
  const [W, setW] = useState(1000);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(300, Math.round(e.contentRect.width))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const narrow = W < 640, LEFT = narrow ? 92 : 170;
  const X = (v: number) => LEFT + (Math.max(0, Math.min(100, v)) / 100) * (W - LEFT - RIGHT);
  const label = (r: string) => (narrow ? MOBILE_LABEL[r] ?? SHORT[r] : SHORT[r]);

  // load the store dots only when the chart is near the screen
  useEffect(() => {
    const el = box.current; if (!el) return;
    const io = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      fetch(DOTS_URL).then((r) => r.json()).then(setDots).catch(() => setErr(true));
    }, { rootMargin: "400px" });
    io.observe(el); return () => io.disconnect();
  }, []);

  const rows = BF.industries.map((i) => i.industry!);
  const H = TOP + rows.length * ROW + 28;
  const ql = q.trim().toLowerCase();
  const found = useMemo(() => (ql.length < 2 || !dots ? [] : dots.filter((d) => d.n.toLowerCase().includes(ql) || d.d.includes(ql)).slice(0, 40)), [dots, ql]);
  const foundSet = new Set(found.map((d) => d.d));
  const lit = (d: Dot) => foundSet.has(d.d) || (flag !== "" && !!d[flag]);
  const val = (d: Dot) => (mode === "promised" ? d.h : d.t);
  const flagN = flag && dots ? dots.filter((d) => d[flag] && (slug === "all" || d.i === slug)).length : 0;

  const setM = (m: Mode) => { setMode(m); setTip(null); (window as unknown as { dataLayer?: unknown[] }).dataLayer?.push({ event: "report_toggle", mode: m }); };

  return (
    <div className="rp-dots" ref={box}>
      <div className="rp-dots-bar">
        <div className="rp-toggle" role="radiogroup" aria-label="Place each store by">
          <button type="button" role="radio" aria-checked={mode === "promised"} className={mode === "promised" ? "on" : ""} onClick={() => setM("promised")}>What they promised</button>
          <button type="button" role="radio" aria-checked={mode === "prices"} className={mode === "prices" ? "on" : ""} onClick={() => setM("prices")}>What prices did</button>
        </div>
        <div className="rp-filters" role="group" aria-label="Highlight stores that">
          {([["s", "Sitewide sale"], ["g", "Gift with purchase"], ["b", "Called it Black Friday"]] as [Flag, string][]).map(([f, l]) => (
            <button key={f} type="button" aria-pressed={flag === f} className={flag === f ? "on" : ""} onClick={() => setFlag(flag === f ? "" : f)}>{l}</button>
          ))}
        </div>
        <label className="rp-find"><span className="sr">Find a store</span>
          <input type="search" placeholder="Find a store" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>
      <p className="rp-dots-note" aria-live="polite">
        {mode === "promised"
          ? "Each dot is a store, placed at the biggest discount it advertised (“up to 50% off” sits at 50%). The line marks the typical store."
          : "Now each store sits at the typical cut on its discounted best-sellers, measured against its own “was” prices. Stores that marked none of them down sit at 0%. The line marks the typical store among those that cut prices."}
        {flag && dots ? ` ${flagN.toLocaleString("en-AU")} highlighted.` : ""}
        {ql.length >= 2 && dots ? (found.length ? ` ${found.length === 40 ? "40+" : found.length} matching ${found.length === 1 ? "store" : "stores"} highlighted.` : " No store by that name in this chart.") : ""}
      </p>

      <div className="rp-svgwrap" onPointerLeave={() => setTip(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Strip chart of ${dots ? dots.length.toLocaleString("en-AU") : "1,017"} stores by industry: ${mode === "promised" ? "advertised headline discount" : "typical cut on discounted best-sellers"}. The same figures are in the table below.`}>
          {(narrow ? [0, 50, 100] : [0, 25, 50, 75, 100]).map((t) => (
            <g key={t}>
              <line x1={X(t)} x2={X(t)} y1={TOP - 8} y2={H - 26} className="rp-grid" />
              <text x={X(t)} y={H - 8} textAnchor="middle" className="rp-axis">{t}%</text>
            </g>
          ))}
          {rows.map((r, ri) => { // every strip stays; a chosen industry is emphasised, the rest dimmed
            const s = BF.industries[ri], y = TOP + ri * ROW + ROW / 2, dim = slug !== "all" && slug !== r;
            const med = mode === "promised" ? s.med_headline : s.med_typ_md;
            return (
              <g key={r} className={dim ? "rp-row dim" : "rp-row"}>
                <text x={0} y={y + 4} className="rp-rowlabel">{label(r)}</text>
                <g className="rp-medg" style={{ transform: `translateX(${X(med)}px)` }}>
                  <line x1={0} x2={0} y1={y - 22} y2={y + 22} className="rp-med" />
                  <text x={5} y={y - 14} className="rp-medlabel">{Number.isInteger(med) ? med : med.toFixed(1)}%</text>
                </g>
              </g>
            );
          })}
          {dots && dots.map((d) => {
            const ri = rows.indexOf(d.i); if (ri < 0) return null;
            const y = TOP + ri * ROW + ROW / 2 + jitter(d.d), on = lit(d), dim = slug !== "all" && slug !== d.i;
            return (
              <g key={d.d} className={`rp-dot${on ? " lit" : ""}${dim ? " dim" : ""}${foundSet.has(d.d) ? " found" : ""}`}
                style={{ transform: `translate(${X(val(d))}px, ${y}px)` }}
                onPointerEnter={() => setTip({ d, x: X(val(d)), y })} onClick={() => setTip({ d, x: X(val(d)), y })}>
                <circle r={11} className="hit" />
                <circle r={on ? 5 : 3.6} className="mark" />
              </g>
            );
          })}
        </svg>
        {!dots && <p className="rp-loading">{err ? "The store dots couldn't load. Every figure is in the table below." : "Loading the stores…"}</p>}
        {tip && (
          <div className="rp-tip" style={{ left: `${(tip.x / W) * 100}%`, top: `${(tip.y / H) * 100}%` }} role="status">
            <strong>{tip.d.n}</strong>
            <span className="muted">{SHORT[tip.d.i]}</span>
            <span><b>{tip.d.h}%</b> advertised (biggest headline)</span>
            <span><b>{tip.d.t}%</b> typical cut on discounted best-sellers</span>
            <span>{tip.d.k} of {tip.d.w} watched best-sellers marked down</span>
            <Link href={`/sites/${tip.d.d}`}>See the store’s record</Link>
          </div>
        )}
      </div>

      <details className="rp-tableview">
        <summary>See {slug === "all" ? "every store" : `every ${SHORT[slug].toLowerCase()} store`} in this chart as a table</summary>
        {dots ? (
          <div className="rp-scroll">
            <table className="rp-table">
              <thead><tr><th>Store</th><th>Industry</th><th>Advertised</th><th>Typical cut</th><th>Best-sellers marked down</th></tr></thead>
              <tbody>
                {dots.filter((d) => slug === "all" || d.i === slug).sort((a, b) => b.h - a.h || b.t - a.t).map((d) => (
                  <tr key={d.d}><td><Link href={`/sites/${d.d}`}>{d.n}</Link></td><td>{SHORT[d.i]}</td><td>{d.h}%</td><td>{d.t}%</td><td>{d.k} of {d.w}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="muted">Loading…</p>}
      </details>
    </div>
  );
}
