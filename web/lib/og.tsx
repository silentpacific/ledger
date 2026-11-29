import { ImageResponse } from "next/og";
import { BRAND } from "./brand";

// Sharing images (29 Nov 2026): one look for every page, 1200x630, generated from live data.
export const OG_SIZE = { width: 1200, height: 630 };

export function ogImage({ eyebrow, title, facts, footer, accent = "#FACC15" }: { eyebrow: string; title: string; facts: [string, string][]; footer?: string; accent?: string }) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", background: "#0F172A", color: "#FFFFFF", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: "#FACC15", color: "#0F172A", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, fontWeight: 800 }}>SL</div>
          <div style={{ fontSize: 28, fontWeight: 700 }}>{BRAND}</div>
          <div style={{ marginLeft: "auto", fontSize: 22, color: "#94A3B8" }}>au.sentientlogs.com</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 28, fontWeight: 700, color: accent }}>{eyebrow}</div>
          <div style={{ marginTop: 10, fontSize: title.length > 38 ? 58 : 72, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>{title}</div>
        </div>
        <div style={{ display: "flex", gap: 20 }}>
          {facts.slice(0, 4).map(([v, l]) => (
            <div key={l} style={{ display: "flex", flexDirection: "column", flex: 1, padding: "18px 22px", borderRadius: 16, background: "#1F2937", border: "1px solid #374151" }}>
              <div style={{ fontSize: 40, fontWeight: 800, color: "#FACC15" }}>{v}</div>
              <div style={{ marginTop: 4, fontSize: 20, color: "#CBD5E1" }}>{l}</div>
            </div>
          ))}
        </div>
        {footer ? <div style={{ fontSize: 20, color: "#94A3B8" }}>{footer}</div> : <div style={{ display: "flex" }} />}
      </div>
    ),
    OG_SIZE,
  );
}
