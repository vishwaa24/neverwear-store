import { env } from "./env";
import { formatINR } from "./money";
import type { NotifyTemplate } from "./queue";

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[c]!);

export type NotifyData = { name: string; number: string; totalPaise: number; items: string; trackingUrl: string; awb?: string | null; courier?: string | null };

const copy: Record<NotifyTemplate, { subject: string; line: (d: NotifyData) => string }> = {
  order_confirmed: { subject: "Order confirmed", line: (d) => `Thanks ${d.name}! Your order ${d.number} (${formatINR(d.totalPaise)}) is confirmed: ${d.items}.` },
  order_shipped: { subject: "Your order has shipped", line: (d) => `${d.name}, your order ${d.number} is on its way${d.courier ? ` with ${d.courier}` : ""}${d.awb ? ` (AWB ${d.awb})` : ""}.` },
  order_delivered: { subject: "Delivered", line: (d) => `${d.name}, your order ${d.number} was delivered. Not the right fit? You have 30 days to exchange or return.` },
};

export async function sendEmail(to: string, template: NotifyTemplate, d: NotifyData) {
  if (!env().RESEND_API_KEY) throw new Error("RESEND_API_KEY not set");
  const c = copy[template];
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px"><h2>NEVER WEAR</h2><p>${esc(c.line(d))}</p><p><a href="${esc(d.trackingUrl)}">Track your order</a></p></div>`;
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${env().RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env().EMAIL_FROM, to, subject: `${c.subject} · ${d.number}`, html }), signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 200)}`);
}

/** Uses pre-approved Meta templates named exactly like the NotifyTemplate. Body params, in order: {{1}} name, {{2}} order number, {{3}} total or courier, {{4}} tracking link. */
export async function sendWhatsApp(toE164: string, template: NotifyTemplate, d: NotifyData) {
  if (!env().WHATSAPP_TOKEN || !env().WHATSAPP_PHONE_NUMBER_ID) throw new Error("WhatsApp not configured");
  const third = template === "order_confirmed" ? formatINR(d.totalPaise) : d.courier ?? "our courier partner";
  const r = await fetch(`https://graph.facebook.com/v21.0/${env().WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST", headers: { Authorization: `Bearer ${env().WHATSAPP_TOKEN}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({ messaging_product: "whatsapp", to: toE164.replace("+", ""), type: "template",
      template: { name: template, language: { code: "en" }, components: [{ type: "body", parameters: [d.name, d.number, third, d.trackingUrl].map((text) => ({ type: "text", text })) }] } }),
  });
  if (!r.ok) throw new Error(`WhatsApp ${r.status}: ${(await r.text()).slice(0, 200)}`);
}
