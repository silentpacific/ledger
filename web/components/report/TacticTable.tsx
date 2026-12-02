"use client";
import { useIndustry } from "./IndustryContext";
import { BF, SHORT } from "@/lib/reports/bf2026";

/** How stores discounted: share of each industry's stores (with an offer) using each tactic. One hue, bars in cells,
 *  the number always printed beside its bar. The chosen industry's row is emphasised. Server-rendered as a table. */
const COLS: [keyof typeof BF.all, string][] = [["pct_off_pct", "Percent off"], ["free_ship_pct", "Free shipping"], ["dollar_off_pct", "Dollars off"], ["gwp_pct", "Gift with purchase"], ["sitewide_pct", "Sitewide"]];

export default function TacticTable() {
  const { slug } = useIndustry();
  const rows = [...BF.industries].sort((a, b) => b.gwp_pct - a.gwp_pct);
  return (
    <div className="rp-scroll">
      <table className="rp-table rp-tactics">
        <caption className="sr">Share of stores running an offer that used each tactic, 26–30 November 2026</caption>
        <thead><tr><th>Industry</th>{COLS.map(([, l]) => <th key={l}>{l}</th>)}</tr></thead>
        <tbody>
          {[...rows, BF.all].map((r) => {
            const key = r.industry ?? "all";
            return (
              <tr key={key} className={`${slug === key ? "on" : ""}${key === "all" ? " total" : ""}`}>
                <th scope="row">{key === "all" ? "All stores" : SHORT[key]}</th>
                {COLS.map(([k]) => {
                  const v = Number(r[k]);
                  return <td key={k}><span className="rp-cellbar"><i style={{ width: `${v}%` }} /></span><span className="rp-cellv">{v}%</span></td>;
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
