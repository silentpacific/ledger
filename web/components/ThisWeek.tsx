import Link from "next/link";
import { getView } from "@/lib/data";
import { dateAU } from "@/lib/format";
import type { Weekly } from "@/lib/views";
import { INDUSTRIES } from "@/lib/industries";
import Share from "@/components/Share";

const n = (x: number) => x.toLocaleString("en-AU");
const delta = (now: number, before: number) => (now === before ? "same as the scan before" : `${now > before ? "up" : "down"} from ${before}%`);

/** The week's movement in one sentence, for headlines, FAQs and llms.txt. Null when there's nothing to compare yet. */
export function weeklySentence(w: Weekly | null, who = "Australian online stores"): string | null {
  if (!w || w.compared < 20) return null;
  const when = w.to ? dateAU(w.to) : "this week";
  const parts = [`in the week to ${when}, ${w.pctNow}% of the ${n(w.compared)} ${who} SentientLogs re-checked had a discount running (${delta(w.pctNow, w.pctBefore)})`];
  if (w.newOffers) parts.push(`${n(w.newOffers)} started a new offer`);
  if (w.depthNow) parts.push(`the typical top discount was ${w.depthNow}%`);
  return parts.join(", ").replace(/^./, (c) => c.toUpperCase()) + ".";
}

/**
 * "This week": what moved since each store's previous scan, like for like (stores we've only just started tracking
 * are left out of the comparison). Counts only: no store is named here.
 */
export async function ThisWeek({ scope = "all", dark = false, link = true }: { scope?: string; dark?: boolean; link?: boolean }) {
  const w = await getView<Weekly>(`weekly:${scope}`);
  if (!w || w.compared < 20) return null;
  const ind = INDUSTRIES.find((i) => i.slug === scope);
  const sentence = weeklySentence(w, ind ? `${ind.name.toLowerCase()} stores` : undefined);
  const q = scope === "all" ? "" : `?industry=${scope}`;
  const figs: [string, string, string][] = [
    [`${w.pctNow}%`, "on sale now", w.pctNow === w.pctBefore ? "no change on the scan before" : `${w.pctNow > w.pctBefore ? "up" : "down"} from ${w.pctBefore}%`],
    [n(w.newOffers), w.newOffers === 1 ? "new offer started" : "new offers started", `${n(w.endedOffers)} ended`],
    [w.depthNow ? `${w.depthNow}%` : "—", "typical top discount", w.depthBefore ? `was ${w.depthBefore}%` : ""],
    // policy/payment/tech changes only once a later scan has confirmed them (db/018); until then, the deepest offer
    w.changes
      ? [n(w.changes), w.changes === 1 ? "policy, payment or tech change" : "policy, payment or tech changes", `at ${n(w.changedStores)} ${w.changedStores === 1 ? "store" : "stores"}, confirmed`]
      : [w.deepestPct ? `${w.deepestPct}%` : "—", "deepest offer advertised", "biggest percentage off seen this week"],
  ];
  return (
    <section className={`h-col tw${dark ? " dark" : ""}`} aria-labelledby={`tw-${scope}`}>
      <div className="tw-head">
        <h2 id={`tw-${scope}`} className="h-h2" style={{ fontSize: 28 }}>This week{ind ? ` in ${ind.name.toLowerCase()}` : ""}</h2>
        <p className="tw-sub">
          {w.to ? `Scans to ${dateAU(w.to)}` : "Latest scans"}, compared with each store's previous scan ({n(w.compared)} stores).
          {w.newlyTracked ? ` ${n(w.newlyTracked)} stores we started tracking this week join the comparison next week.` : ""}
        </p>
      </div>
      <div className="tw-figs">
        {figs.map(([big, lab, sub]) => (
          <div key={lab} className="tw-fig"><b>{big}</b><span>{lab}</span>{sub ? <small>{sub}</small> : null}</div>
        ))}
      </div>
      {sentence ? <p className="tw-line">{sentence}</p> : null}
      {sentence ? <Share text={`${sentence} (SentientLogs)`} anchor={`tw-${scope}`} label="Share this week's figures" /> : null}
      {link ? (
        <p className="tw-links">
          <Link href={`/changes${q}`}>See what changed</Link>
          <Link href={`/promotions${q}`}>See this week's offers</Link>
        </p>
      ) : null}
    </section>
  );
}
