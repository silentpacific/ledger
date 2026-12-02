import { INDUSTRIES } from "@/lib/industries";

/** The site's menus, shared by the header and the footer. */
export const INDUSTRY_LINKS: [string, string][] = [...INDUSTRIES].sort((a, b) => a.name.localeCompare(b.name)).map((i) => [`/industries/${i.slug}`, i.name]);
export const INSIGHTS: [string, string, string][] = [
  ["/reports", "Reports", "Data stories, like Black Friday 2026"],
  ["/payments", "Payments", "Cards, wallets and buy now, pay later"],
  ["/promotions", "Promotions", "Who's on sale, how deep, how long"],
  ["/policies", "Policies", "Returns, warranty and delivery terms"],
  ["/tech", "Technologies", "Apps and tools behind each store"],
  ["/platforms", "Platforms", "Shopify, BigCommerce and the rest"],
  ["/benchmarks", "Benchmarks", "What's normal, with the full spread"],
  ["/changes", "What changed", "Every change, dated"],
];
export const COMPANY: [string, string, string][] = [
  ["/about", "About us", "Who we are and what we track"],
  ["/contact", "Contact us", "Questions, corrections and opt-outs"],
];
export const LEGAL: [string, string][] = [
  ["/privacy", "Privacy policy"], ["/terms", "Terms of use"],
  ["/opt-out", "Opt out of tracking"], ["/contact?topic=wrong-fact", "Report a wrong fact"],
];
