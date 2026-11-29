import { ImageResponse } from "next/og";

// Favicon (29 Nov 2026): the "SL" mark until there's a logo.
export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0F172A", borderRadius: 14, color: "#FACC15", fontSize: 30, fontWeight: 800, fontFamily: "sans-serif" }}>SL</div>,
    size,
  );
}
