"use client";
import { useState } from "react";
import { Arrow } from "./icons";

export function NewsletterForm() {
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget; const email = (f.elements.namedItem("email") as HTMLInputElement).value.trim();
    const consent = (f.elements.namedItem("consent") as HTMLInputElement).checked;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return setMsg({ ok: false, t: "Enter a valid email address, like you@email.com." });
    if (!consent) return setMsg({ ok: false, t: "Please tick the box to agree to receive emails." });
    setBusy(true);
    const r = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, consent }) }).catch(() => null);
    setBusy(false);
    if (r?.ok) { setMsg({ ok: true, t: "You're on the list. Watch your inbox for the next drop." }); f.reset(); }
    else setMsg({ ok: false, t: "Something went wrong. Please try again." });
  }
  return (
    <div>
      <form onSubmit={submit} noValidate>
        <label htmlFor="nemail">EMAIL ADDRESS</label>
        <div className="nf"><input id="nemail" name="email" type="email" inputMode="email" autoComplete="email" placeholder="you@email.com" /><button type="submit" disabled={busy} aria-label="Join newsletter"><Arrow /></button></div>
        <label style={{ display: "flex", gap: 8, marginTop: 14, fontSize: 12, color: "#9d9d99", letterSpacing: 0, textTransform: "none", fontFamily: "inherit" }}>
          <input type="checkbox" name="consent" style={{ width: "auto" }} /> I agree to receive marketing emails from NEVER WEAR and accept the <a href="/policies/privacy" style={{ textDecoration: "underline" }}>privacy policy</a>. Unsubscribe any time.
        </label>
      </form>
      <p className={`nmsg ${msg ? (msg.ok ? "ok" : "err") : ""}`} role="status">{msg?.t}</p>
    </div>
  );
}
