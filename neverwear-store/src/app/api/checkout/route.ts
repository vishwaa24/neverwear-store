import { NextResponse } from "next/server";
import { CheckoutError, checkoutSchema, createOrder } from "@/lib/orders";
import { allow, clientIp } from "@/lib/rate-limit";
import { env } from "@/lib/env";

export async function POST(req: Request) {
  const ip = await clientIp();
  if (!(await allow(`checkout:${ip}`, 10, 600))) return NextResponse.json({ error: "Too many attempts. Please wait a few minutes." }, { status: 429 });
  const parsed = checkoutSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check your details" }, { status: 400 });
  if (!(await allow(`checkout:phone:${parsed.data.customer.phone}`, 6, 3600))) return NextResponse.json({ error: "Too many attempts for this number." }, { status: 429 });
  try {
    const { order, razorpayOrderId } = await createOrder(parsed.data);
    return NextResponse.json({ publicId: order.publicId, number: order.number, razorpayOrderId, amountPaise: order.totalPaise, keyId: env().RAZORPAY_KEY_ID ?? "" });
  } catch (e) {
    if (e instanceof CheckoutError) return NextResponse.json({ error: e.message }, { status: 409 });
    console.error("[checkout]", e);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
