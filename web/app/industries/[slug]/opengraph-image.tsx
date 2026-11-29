import { getView } from "@/lib/data";
import { INDUSTRIES } from "@/lib/industries";
import { money } from "@/lib/format";
import { ogImage, OG_SIZE } from "@/lib/og";
import type { OvRow } from "@/lib/answers";

export const alt = "Industry benchmarks on SentientLogs";
export const size = OG_SIZE;
export const contentType = "image/png";
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const name = INDUSTRIES.find((i) => i.slug === slug)?.name ?? "Industry";
  const r = (await getView<OvRow[]>("overview"))?.find((x) => x.slug === slug);
  const facts: [string, string][] = r ? [
    [r.n.toLocaleString("en-AU"), "stores tracked"],
    ...(r.fs != null && r.fsCov >= 60 ? [[money(r.fs)!, "median free-shipping min."] as [string, string]] : []),
    ...(r.ret != null && r.retCov >= 60 ? [[`${r.ret} days`, "median returns window"] as [string, string]] : []),
    [`${r.bnpl}%`, "offer buy now, pay later"],
  ] : [];
  return ogImage({ eyebrow: "Australian industry benchmarks", title: `${name} stores`, facts });
}
