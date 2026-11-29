"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { cleanQuery, findStores, type StoreHit } from "@/lib/client";
import { INDUSTRIES, industryName } from "@/lib/industries";

type Hit = { kind: "industry"; slug: string; name: string } | { kind: "store"; s: StoreHit } | { kind: "all" };


/** Header search (29 Nov 2026): industries and stores appear as you type; arrows move, Enter opens the highlighted
 *  one, or the full search page when nothing is highlighted. Used in the header and the phone menu. */
export default function HeaderSearch({ inputId = "site-search", style }: { inputId?: string; style?: React.CSSProperties }) {
  const router = useRouter();
  const id = useId();
  const box = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(-1);
  const [stores, setStores] = useState<StoreHit[]>([]);
  const t = cleanQuery(q);
  useEffect(() => {
    if (t.length < 2) { setStores([]); return; }
    const ac = new AbortController();
    const h = setTimeout(() => findStores(t, 8, ac.signal).then(setStores).catch(() => {}), 120);
    return () => { clearTimeout(h); ac.abort(); };
  }, [t]);
  const inds = t ? INDUSTRIES.filter((x) => `${x.name} ${x.slug}`.toLowerCase().includes(t)).slice(0, 3) : [];
  const hits: Hit[] = t ? [
    ...inds.map((x): Hit => ({ kind: "industry", slug: x.slug, name: x.name })),
    ...stores.map((s): Hit => ({ kind: "store", s })),
    { kind: "all" },
  ] : [];
  const href = (h: Hit) => h.kind === "industry" ? `/industries/${h.slug}` : h.kind === "store" ? `/sites/${h.s.domain}` : `/search?q=${encodeURIComponent(q.trim())}`;
  const go = (h?: Hit) => {
    const target = h ?? (stores.find((s) => s.domain === t) ? { kind: "store", s: stores.find((s) => s.domain === t)! } as Hit : { kind: "all" } as Hit);
    if (!q.trim()) return;
    setOpen(false); setQ(""); box.current?.blur();
    router.push(href(target));
  };
  const show = open && hits.length > 0;
  return (
    <form action="/search" role="search" className="hd-search" style={{ position: "relative", ...style }}
      onSubmit={(e) => { e.preventDefault(); go(hits[i]); }}>
      <label htmlFor={inputId} className="sr">Search stores and industries</label>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
      <input ref={box} id={inputId} name="q" type="search" autoComplete="off" spellCheck={false} placeholder="Search stores, industries, payments"
        role="combobox" aria-expanded={show} aria-controls={`${id}-l`} aria-activedescendant={show && i >= 0 ? `${id}-${i}` : undefined}
        value={q} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 120)}
        onChange={(e) => { setQ(e.target.value); setI(-1); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setI((x) => Math.min(x + 1, hits.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setI((x) => Math.max(x - 1, -1)); }
          else if (e.key === "Escape") { setOpen(false); }
        }} />
      {show && (
        <ul id={`${id}-l`} role="listbox" className="hs-list">
          {hits.map((h, n) => (
            <li key={h.kind === "store" ? h.s.domain : h.kind === "industry" ? h.slug : "all"} id={`${id}-${n}`} role="option" aria-selected={n === i}
              onMouseEnter={() => setI(n)} onMouseDown={(e) => { e.preventDefault(); go(h); }} className={h.kind === "all" ? "hs-all" : undefined}>
              {h.kind === "industry" && <><span className="hs-name">{h.name}</span><span className="hs-tag">Industry</span></>}
              {h.kind === "store" && <><span className="hs-name">{h.s.name}</span><span className="hs-tag">{industryName(h.s.industry)}</span></>}
              {h.kind === "all" && <span>Search everything for “{q.trim()}”</span>}
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
