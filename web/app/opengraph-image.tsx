import { getCounts, getView } from "@/lib/data";
import { ogImage, OG_SIZE } from "@/lib/og";

export const alt = "SentientLogs: Australian eCommerce intelligence";
export const size = OG_SIZE;
export const contentType = "image/png";
export const revalidate = 3600;

export default async function Image() {
  const [c, home] = await Promise.all([getCounts(), getView<{ bnplPct?: number; totals?: { promotions?: number } }>("home")]);
  return ogImage({ eyebrow: "Australian eCommerce intelligence", title: "How Australian online stores sell, tracked over time",
    facts: [[c.all.toLocaleString("en-AU"), "stores tracked"], [String(c.industries || 9), "industries"],
      ...(home?.bnplPct ? [[`${home.bnplPct}%`, "offer buy now, pay later"] as [string, string]] : []), ["Weekly", "offers and prices"]] });
}
