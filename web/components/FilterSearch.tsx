"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";

/**
 * A filter with a small search (30 Nov 2026, What changed's Store filter): click to see the first 50 options, type to
 * search all of them, pick one to apply. "Any" clears it. Applies through the address like FilterSelect.
 */
export default function FilterSearch({ label, param, value, options, path, query, anyLabel = "Any", width = 240 }: {
  label: string; param: string; value?: string; options: { value: string; label: string }[];
  path: string; query: Record<string, string | undefined>; anyLabel?: string; width?: number;
}) {
  const router = useRouter();
  const id = useId();
  const box = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hi, setHi] = useState(0);
  const current = options.find((o) => o.value === value);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const xs = t ? options.filter((o) => o.label.toLowerCase().includes(t) || o.value.includes(t)) : options;
    return xs.slice(0, 50);
  }, [q, options]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const go = (v: string) => {
    const next: Record<string, string | undefined> = { ...query, [param]: v || undefined, fp: undefined };
    const p = new URLSearchParams(Object.entries(next).filter(([, x]) => x) as [string, string][]).toString();
    setOpen(false); setQ("");
    router.push(p ? `${path}?${p}#feed` : `${path}#feed`, { scroll: false });
  };
  return (
    <span className="fsel fsearch" ref={box}>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="search" role="combobox" aria-expanded={open} aria-controls={`${id}-list`} autoComplete="off"
        style={{ width }} placeholder={current ? current.label : `${anyLabel} (${options.length})`} value={q}
        onFocus={() => { setOpen(true); setHi(0); }}
        onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, shown.length)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
          else if (e.key === "Enter") { e.preventDefault(); go(hi === 0 ? "" : shown[hi - 1]?.value ?? ""); }
          else if (e.key === "Escape") setOpen(false);
        }} />
      {open && (
        <ul id={`${id}-list`} role="listbox" className="fsearch-list" style={{ width }}>
          <li role="option" aria-selected={hi === 0} className={hi === 0 ? "hi" : ""} onMouseDown={(e) => { e.preventDefault(); go(""); }}>
            {anyLabel} ({options.length})
          </li>
          {shown.map((o, n) => (
            <li key={o.value} role="option" aria-selected={hi === n + 1} className={`${hi === n + 1 ? "hi" : ""}${o.value === value ? " on" : ""}`}
              onMouseDown={(e) => { e.preventDefault(); go(o.value); }}>{o.label}</li>
          ))}
          {shown.length === 0 && <li className="none">No store matches "{q}"</li>}
          {!q && options.length > 50 && <li className="none">Type to search all {options.length} stores</li>}
        </ul>
      )}
    </span>
  );
}
