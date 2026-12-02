/**
 * Black Friday 2026 report (2 Dec 2026). The numbers are frozen: data/reports/black-friday-2026.json comes from
 * db/reports/black_friday_2026.sql and never changes after publishing, so citations stay true. The per-store dots
 * (public/reports/black-friday-2026-stores.json) load in the browser only when the chart scrolls into view.
 */
import raw from "@/data/reports/black-friday-2026.json";

export type IndStat = {
  industry: string | null; stores: number; with_offer: number; bf_pct: number; med_headline: number; pct_50plus: number;
  sitewide_pct: number; gwp_pct: number; free_ship_pct: number; pct_off_pct: number; dollar_off_pct: number;
  watched: number; discounted: number; watched_discounted_pct: number; med_typ_md: number;
};
export type Deep = { domain: string; name: string; industry: string; watched: number; discounted: number; all_md: number };
export type CyberEx = { domain: string; name: string; industry: string; title: string; p_bf: number; c_bf: number; p_cm: number };
/** One store dot: d domain, n name, i industry, h headline % advertised, t typical cut on its discounted watched
 *  products (0 = none discounted), w watched products, k discounted, b called it Black Friday, s sitewide, g gift. */
export type Dot = { d: string; n: string; i: string; h: number; t: number; w: number; k: number; b: boolean | null; s: boolean | null; g: boolean | null };

export const BF = raw as unknown as {
  frozen: string; window: { offers: string; prices: string };
  industries: IndStat[]; all: IndStat; deepest: Deep[];
  cyber: { rose: number; rose_stores: number; back_to_was: number; fell: number; fell_stores: number; stores_both: number };
  cyber_examples: CyberEx[];
};

export const REPORT_PATH = "/reports/black-friday-2026";
export const REPORT_TITLE = "Black Friday 2026: what 2,074 Australian online stores actually discounted";
export const DOTS_URL = "/reports/black-friday-2026-stores.json";
export const CSV_URL = "/reports/black-friday-2026-industries.csv";

export const SHORT: Record<string, string> = {
  electronics: "Electronics", "sports-outdoors": "Sports & outdoors", homewares: "Homewares", fashion: "Fashion",
  health: "Health", beauty: "Beauty", "baby-kids": "Baby & kids", pet: "Pet", jewellery: "Jewellery",
};
export const ind = (slug: string) => BF.industries.find((x) => x.industry === slug)!;
export const statFor = (slug: string) => (slug === "all" ? BF.all : ind(slug));
export const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`;
export const fmt = (n: number) => n.toLocaleString("en-AU");
export const aud = (n: number) => `$${n % 1 ? n.toFixed(2) : n}`;
/** The ready-to-paste credit line for any figure in the report. */
export const credit = (url: string) => `Source: SentientLogs, Black Friday 2026 report (data 26–30 Nov 2026), ${url}`;
