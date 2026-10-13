import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { env, razorpayConfigured } from "@/lib/env";
import { markOrderPaid } from "@/lib/orders";
import { verifyCheckoutSignature } from "@/lib/signature";
import { razorpay } from "@/lib/razorpay";
import { allow, clientIp } from "@/lib/rate-limit";

const body = z.object({ razorpay_order_id: z.string(), razorpay_payment_id: z.string(), razorpay_signature: z.string() });

export async function POST(req: Request) {
  if (!razorpayConfigured()) return NextResponse.json({ error: "Payments are not enabled" }, { status: 503 });
  if (!(await allow(`verify:${await clientIp()}`, 30, 600))) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const p = body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = p.data;
  if (!verifyCheckoutSignature(oid, pid, sig, env().RAZORPAY_KEY_SECRET!)) return NextResponse.json({ error: "Payment could not be verified" }, { status: 400 });

  // The signature proves the callback is genuine, but we still confirm amount/status with Razorpay itself.
  const pay = await razorpay().payments.fetch(pid);
  if (pay.order_id !== oid || (pay.status !== "captured" && pay.status !== "authorized"))
    return NextResponse.json({ error: "Payment not completed" }, { status: 400 });
  const r = await markOrderPaid(oid, pid, Number(pay.amount), pay.method);
  if (!r.ok) return NextResponse.json({ error: "Could not confirm order" }, { status: 409 });
  const order = await db.order.findUnique({ where: { id: r.orderId }, select: { publicId: true } });
  return NextResponse.json({ publicId: order?.publicId });
}
