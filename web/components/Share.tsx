"use client";
import { useEffect, useState } from "react";

/**
 * Subtle share icons for a quotable block (30 Nov 2026): copy link, LinkedIn, X, email, and the phone's own share sheet
 * where there is one. Shares the current page with #anchor, and `text` (the fact) as the message.
 */
export default function Share({ text, anchor, dark = false, label = "Share" }: { text: string; anchor?: string; dark?: boolean; label?: string }) {
  const [copied, setCopied] = useState(false);
  const [canNative, setCanNative] = useState(false);
  useEffect(() => setCanNative("share" in navigator && window.matchMedia("(pointer: coarse)").matches), []);
  const url = () => {
    const u = new URL(window.location.href);
    u.hash = anchor ?? "";
    return u.toString();
  };
  const open = (href: string) => {
    window.open(href, "_blank", "noopener,noreferrer,width=620,height=560");
    track("share", { method: href.split("/")[2] });
  };
  const track = (event: string, params: Record<string, string>) => {
    const w = window as unknown as { dataLayer?: unknown[] };
    w.dataLayer?.push({ event, ...params, share_text: text.slice(0, 100) });
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${text} ${url()}`); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
    track("share", { method: "copy" });
  };
  const native = async () => {
    try { await navigator.share({ text, url: url() }); track("share", { method: "native" }); } catch { /* cancelled */ }
  };
  const e = encodeURIComponent;
  return (
    <span className={`share${dark ? " dark" : ""}`} role="group" aria-label={label}>
      {canNative && (
        <button type="button" onClick={native} aria-label="Share" title="Share"><Icon d="M12 3v12M7 8l5-5 5 5M5 13v6h14v-6" /></button>
      )}
      <button type="button" onClick={copy} aria-label={copied ? "Link copied" : "Copy link and text"} title={copied ? "Copied" : "Copy"}>
        {copied ? <Icon d="M5 12l4 4 10-10" /> : <Icon d="M9 15l6-6M10 6l1-1a4 4 0 016 6l-1 1M14 18l-1 1a4 4 0 01-6-6l1-1" />}
      </button>
      <button type="button" onClick={() => open(`https://www.linkedin.com/sharing/share-offsite/?url=${e(url())}`)} aria-label="Share on LinkedIn" title="LinkedIn">
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M4.98 3.5a2.5 2.5 0 11-.01 5 2.5 2.5 0 01.01-5zM3 9h4v12H3zM9 9h3.8v1.7h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.5c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9V21H9z" /></svg>
      </button>
      <button type="button" onClick={() => open(`https://twitter.com/intent/tweet?text=${e(text)}&url=${e(url())}`)} aria-label="Share on X" title="X">
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M17.7 3h3.1l-6.8 7.8L22 21h-6.3l-4.9-6.4L5.2 21H2.1l7.3-8.3L2 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.5 4.7H5.7z" /></svg>
      </button>
      <button type="button" onClick={() => { window.location.href = `mailto:?subject=${e(text.slice(0, 80))}&body=${e(`${text}\n\n${url()}`)}`; track("share", { method: "email" }); }} aria-label="Share by email" title="Email">
        <Icon d="M3 6h18v12H3zM3 7l9 6 9-6" />
      </button>
    </span>
  );
}

function Icon({ d }: { d: string }) {
  return <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
}
