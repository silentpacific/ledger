"use client";
import { useState } from "react";
import type React from "react";
import Link from "next/link";
import { useIndustry } from "./IndustryContext";
import { BF, SHORT, aud } from "@/lib/reports/bf2026";

/** "The sale ended": real watched products, Black Friday weekend price -> Cyber Monday price, against the store's own
 *  "was" price (dashed). Static by default (and in the server HTML); Play replays the jump. */
export default function SaleEnded() {
  const { slug } = useIndustry();
  const [run, setRun] = useState(0);
  const list = BF.cyber_examples;
  const play = () => { setRun((n) => n + 1); (window as unknown as { dataLayer?: unknown[] }).dataLayer?.push({ event: "report_play" }); };
  return (
    <div className="rp-sale">
      <div className="rp-sale-grid">
        {list.map((x) => {
          const top = x.c_bf * 1.15, h = 120, w = 220, y = (v: number) => 12 + (1 - v / top) * (h - 24);
          const dim = slug !== "all" && slug !== x.industry;
          const off = Math.round(100 * (1 - x.p_bf / x.c_bf));
          return (
            <figure key={`${x.domain}-${run}`} className={`rp-sale-card${dim ? " dim" : ""}`}>
              <svg viewBox={`0 0 ${w} ${h + 22}`} role="img" aria-label={`${x.title} at ${x.name}: ${aud(x.p_bf)} over Black Friday weekend, ${aud(x.p_cm)} on Cyber Monday, its "was" price.`}>
                <line x1={10} x2={w - 10} y1={y(x.c_bf)} y2={y(x.c_bf)} className="rp-was" />
                <text x={w - 10} y={y(x.c_bf) - 6} textAnchor="end" className="rp-small">was {aud(x.c_bf)}</text>
                <polyline points={`40,${y(x.p_bf)} ${w - 40},${y(x.p_bf)} ${w - 40},${y(x.p_cm)}`} className={`rp-path${run ? " anim" : ""}`} pathLength={1} />
                <circle cx={40} cy={y(x.p_bf)} r={5} className="rp-pt" />
                <circle cx={w - 40} cy={y(x.p_cm)} r={5} className={`rp-pt end${run ? " anim" : ""}`} style={{ "--dy": `${y(x.p_bf) - y(x.p_cm)}px` } as React.CSSProperties} />
                <text x={40} y={y(x.p_bf) + 20} textAnchor="middle" className="rp-small b">{aud(x.p_bf)}</text>
                <text x={40} y={h + 16} textAnchor="middle" className="rp-small">Fri–Sun</text>
                <text x={w - 40} y={h + 16} textAnchor="middle" className="rp-small">Mon</text>
              </svg>
              <figcaption>
                <strong>{x.title}</strong>
                <span><Link href={`/sites/${x.domain}`}>{x.name}</Link> · {SHORT[x.industry]}</span>
                <span>{aud(x.p_bf)} over the weekend ({off}% off), back to {aud(x.p_cm)} on Monday.</span>
              </figcaption>
            </figure>
          );
        })}
      </div>
      <button type="button" className="rp-play" onClick={play}>▶ Play Friday to Monday</button>
    </div>
  );
}
