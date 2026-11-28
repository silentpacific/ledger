import type { Site } from "./data";
import { fact, list, money, num, show } from "./format";

const and = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/** Buy now, pay later providers as shown on the page (Afterpay, not afterpay). */
export const bnplNames = (s: Site) => (list(s, "payments.bnpl_providers").length ? show(s, "payments.bnpl_providers").split(/,\s*/) : []);

/** The store's key policies in one sentence, written from its own facts. */
export function storeLine(s: Site): string {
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

