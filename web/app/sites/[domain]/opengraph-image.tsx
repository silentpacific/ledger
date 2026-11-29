import { getSite } from "@/lib/data";
import { dateAU, money, num, siteName } from "@/lib/format";
import { industryName } from "@/lib/industries";
import { bnplNames } from "@/lib/storeLine";
import { ogImage, OG_SIZE } from "@/lib/og";

export const alt = "A store's returns, shipping and payments on SentientLogs";
export const size = OG_SIZE;
export const contentType = "image/png";
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ domain: string }> }) {
  const { domain } = await params;
  const s = await getSite(domain);
  if (!s) return ogImage({ eyebrow: "SentientLogs", title: domain, facts: [] });
  const ret = num(s, "policies.returns.period_days"), fs = num(s, "shipping.free_shipping_threshold"), fee = num(s, "shipping.standard_shipping_cost");
  const bn = bnplNames(s);
  const facts: [string, string][] = [
    ...(ret !== undefined ? [[`${ret} days`, "to return"] as [string, string]] : []),
    ...(fs !== undefined ? [[fs === 0 ? "Free" : money(fs)!, fs === 0 ? "shipping on every order" : "free-shipping minimum"] as [string, string]] : []),
    ...(fee !== undefined && fee > 0 ? [[money(fee)!, "standard delivery"] as [string, string]] : []),
    ...(bn.length ? [[String(bn.length), bn.length === 1 ? "pay-later option" : "pay-later options"] as [string, string]] : []),
  ];
  return ogImage({ eyebrow: `${industryName(s.industry)} store`, title: siteName(s), facts, footer: `Returns, shipping, payments and promotions · last read ${dateAU(s.last_scanned_at)}` });
}
