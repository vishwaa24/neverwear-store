import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { env, razorpayConfigured } from "@/lib/env";
import { markOrderPaid } from "@/lib/orders";
import { verifyWebhookSignature } from "@/lib/signature";

export async function POST(req: Request) {
  if (!razorpayConfigured()) return NextResponse.json({ error: "Payments are not enabled" }, { status: 503 });
  const raw = await req.text(); // must be the exact bytes Razorpay signed
  const sig = req.headers.get("x-razorpay-signature") ?? "";
  const eventId = req.headers.get("x-razorpay-event-id") ?? "";
  if (!sig || !eventId || !verifyWebhookSignature(raw, sig, env().RAZORPAY_WEBHOOK_SECRET!)) return NextResponse.json({ error: "invalid signature" }, { status: 400 });

  // Idempotency: record the event id first. A repeat delivery hits the unique key and is acknowledged without reprocessing.
  try { await db.webhookEvent.create({ data: { source: "razorpay", eventId } }); }
  catch { return NextResponse.json({ ok: true, duplicate: true }); }

  try {
    const evt = JSON.parse(raw) as { event: string; payload: { payment?: { entity: { id: string; order_id: string; amount: number; method?: string } } } };
    const pay = evt.payload.payment?.entity;
    if ((evt.event === "payment.captured" || evt.event === "order.paid") && pay) await markOrderPaid(pay.order_id, pay.id, pay.amount, pay.method);
    // payment.failed is ignored on purpose: the customer can retry on the same Razorpay order. Unpaid orders expire after 30 min.
  } catch (e) {
    await db.webhookEvent.deleteMany({ where: { source: "razorpay", eventId } }); // let Razorpay retry
    console.error("[razorpay webhook]", e);
    return NextResponse.json({ error: "processing failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
