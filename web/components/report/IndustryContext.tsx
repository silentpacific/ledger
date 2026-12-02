"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { BF, SHORT } from "@/lib/reports/bf2026";

/** The report's "pick your industry" switch. Every interactive section reads the chosen industry from here; the
 *  page's text and tables always cover every industry, so nothing is hidden from search engines or AI crawlers. */
const Ctx = createContext<{ slug: string; set: (s: string) => void }>({ slug: "all", set: () => {} });
export const useIndustry = () => useContext(Ctx);

export function IndustryProvider({ children }: { children: ReactNode }) {
  const [slug, setSlug] = useState("all");
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("industry");
    if (q && (q === "all" || SHORT[q])) setSlug(q);
  }, []);
  const set = (s: string) => {
    setSlug(s);
    const u = new URL(window.location.href);
    if (s === "all") u.searchParams.delete("industry"); else u.searchParams.set("industry", s);
    window.history.replaceState(null, "", u.toString());
    (window as unknown as { dataLayer?: unknown[] }).dataLayer?.push({ event: "report_industry", industry: s });
  };
  return <Ctx.Provider value={{ slug, set }}>{children}</Ctx.Provider>;
}

export function IndustrySwitch() {
  const { slug, set } = useIndustry();
  const opts: [string, string][] = [["all", "All stores"], ...BF.industries.map((i) => [i.industry!, SHORT[i.industry!]] as [string, string])];
  return (
    <nav className="rp-switch" aria-label="Show the report for one industry">
      <span className="rp-switch-l">Read it for</span>
      <div className="rp-chips" role="radiogroup">
        {opts.map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={slug === v} className={slug === v ? "on" : ""} onClick={() => set(v)}>{l}</button>
        ))}
      </div>
    </nav>
  );
}
