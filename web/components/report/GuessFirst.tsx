"use client";
import { useEffect, useState } from "react";
import { useIndustry } from "./IndustryContext";
import { SHORT, statFor } from "@/lib/reports/bf2026";

/** "Guess first": the reader guesses the typical headline discount before seeing it. The answer is also written in
 *  the paragraph after this block, so crawlers (which don't run scripts) always get it. Default question: electronics,
 *  the industry with the biggest promises. */
export default function GuessFirst() {
  const { slug } = useIndustry();
  const q = slug === "all" ? "electronics" : slug;
  const answer = statFor(q).med_headline;
  const [guess, setGuess] = useState(25);
  const [shown, setShown] = useState(false);
  useEffect(() => { setShown(false); setGuess(25); }, [q]);
  const who = q === "all" ? "Australian online store" : `Australian ${SHORT[q].toLowerCase()} store`;
  const diff = Math.round(guess - answer);
  const verdict = Math.abs(diff) <= 3 ? "Spot on." : diff < 0 ? `You guessed ${Math.abs(diff)} points too low.` : `You guessed ${diff} points too high.`;
  const reveal = () => {
    setShown(true);
    (window as unknown as { dataLayer?: unknown[] }).dataLayer?.push({ event: "report_guess", industry: q, guess, answer });
  };
  return (
    <section className="rp-guess" aria-labelledby="guess-h">
      <p className="rp-kicker">Guess first</p>
      <h2 id="guess-h" className="rp-guess-q">What discount did the typical {who} advertise this Black Friday?</h2>
      <div className="rp-guess-track">
        <input type="range" min={0} max={80} step={1} value={guess} disabled={shown} aria-label="Your guess, per cent off"
          onChange={(e) => setGuess(Number(e.target.value))} />
        <div className="rp-guess-scale" aria-hidden="true">
          <span style={{ left: `${(guess / 80) * 100}%` }} className="you">{guess}%<small>you</small></span>
          {shown && <span style={{ left: `${(answer / 80) * 100}%` }} className="real">{answer}%<small>actual</small></span>}
        </div>
      </div>
      {!shown ? (
        <button type="button" className="h-btn y rp-guess-btn" onClick={reveal}>Show me</button>
      ) : (
        <p className="rp-guess-a" aria-live="polite">
          <strong>{verdict}</strong> The typical {who} advertised <strong>{answer}% off</strong>.{" "}
          {q === "electronics" ? "It was the deepest headline of any industry. Keep reading for how much prices actually fell." : "Keep reading for how much prices actually fell."}
        </p>
      )}
    </section>
  );
}
