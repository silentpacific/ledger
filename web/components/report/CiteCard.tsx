"use client";
import { useState } from "react";
import Share from "@/components/Share";
import { REPORT_PATH, credit } from "@/lib/reports/bf2026";

/** A quotable figure: the sentence is in the server HTML (what AI tools quote); buttons copy a ready citation, share,
 *  and (for charts) copy an embed snippet that links back to the report. */
export default function CiteCard({ id, figure, text, embed }: { id: string; figure: string; text: string; embed?: string }) {
  const [done, setDone] = useState<"" | "cite" | "embed">("");
  const url = () => `${window.location.origin}${REPORT_PATH}#${id}`;
  const copy = async (what: "cite" | "embed") => {
    const t = what === "cite" ? `${text} ${credit(url())}`
      : `<iframe src="${window.location.origin}/embed/black-friday-2026/${embed}" width="100%" height="620" style="border:0" title="${text.replace(/"/g, "&quot;")}" loading="lazy"></iframe>\n<p><a href="${url()}">Black Friday 2026 data: SentientLogs</a></p>`;
    try { await navigator.clipboard.writeText(t); setDone(what); setTimeout(() => setDone(""), 1800); } catch { /* ignore */ }
    (window as unknown as { dataLayer?: unknown[] }).dataLayer?.push({ event: what === "cite" ? "report_cite" : "report_embed", card: id });
  };
  return (
    <aside className="rp-cite" id={id} aria-label="Quotable figure">
      <div className="rp-cite-fig">{figure}</div>
      <p className="rp-cite-text">{text}</p>
      <p className="rp-cite-src">SentientLogs · Black Friday 2026 · data 26–30 Nov 2026</p>
      <div className="rp-cite-actions">
        <button type="button" onClick={() => copy("cite")}>{done === "cite" ? "Copied" : "Copy citation"}</button>
        {embed && <button type="button" onClick={() => copy("embed")}>{done === "embed" ? "Copied" : "Embed this chart"}</button>}
        <Share text={text} anchor={id} label="Share this figure" />
      </div>
    </aside>
  );
}
