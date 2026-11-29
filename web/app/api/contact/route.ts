import { NextResponse } from "next/server";
import { sendContact } from "@/lib/data";
import { BRAND } from "@/lib/brand";

/** Email each form message to the team (29 Nov 2026). Uses Resend when RESEND_API_KEY is set; the address it goes
 *  to lives in the Vercel setting CONTACT_TO, not in this public code. Every message is saved in the database
 *  first, so a failed email never loses one. */
async function notify(m: Record<string, string>) {
  const key = process.env.RESEND_API_KEY, to = process.env.CONTACT_TO;
  if (!key || !to) return;
  const from = process.env.CONTACT_FROM || `${BRAND} forms <forms@sentientlogs.com>`;
  const optOut = m.kind === "opt_out";
  const subject = optOut ? `Opt-out request: ${m.website || m.email}` : `${m.topic || "Message"} from ${m.name || m.email}`;
  const text = [
    optOut ? "A site owner asked to opt out." : "New message from the contact form.",
    "",
    ...[["Name", m.name], ["Email", m.email], ["Company", m.company], ["Website", m.website], ["Topic", m.topic], ["Marketing emails", m.kind === "opt_out" ? "" : m.consent === "yes" ? "Yes, agreed" : "No"]]
      .filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
    "",
    m.message || "(no message)",
  ].join("\n");
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], reply_to: m.email || undefined, subject: subject.slice(0, 150), text }),
    });
    if (!r.ok) console.error("contact email failed", r.status, (await r.text()).slice(0, 300));
  } catch (e) {
    console.error("contact email failed", e);
  }
}

export async function POST(req: Request) {
  let b: any = {};
  try { b = await req.json(); } catch {}
  if (b.hp) return NextResponse.json({ ok: true });
  const s = (k: string) => String(b[k] ?? "").slice(0, 5000);
  const m = { kind: s("kind") === "opt_out" ? "opt_out" : "contact", name: s("name"), email: s("email"),
    company: s("company"), website: s("website"), topic: s("topic"), message: s("message"),
    consent: s("kind") !== "opt_out" && (b.consent === true || b.consent === "yes") ? "yes" : "no" };
  try {
    const r = await sendContact({ p_kind: m.kind, p_name: m.name, p_email: m.email,
      p_company: m.company, p_website: m.website, p_topic: m.topic, p_message: m.message, p_consent: m.consent === "yes" });
    if (r.ok) await notify(m);
    return NextResponse.json(r, { status: r.ok ? 200 : 400 });
  } catch {
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }
}
