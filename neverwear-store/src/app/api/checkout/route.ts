import { NextResponse } from "next/server";
import { CheckoutError, checkoutSchema, createOrder } from "@/lib/orders";
import { allow, clientIp } from "@/lib/rate-limit";
import { env } from "@/lib/env";
import { developmentOrdersEnabled } from "@/lib/checkout-mode";
import { currentShopper } from "@/lib/shopper-auth";

export async function POST(req: Request) {
  const ip = await clientIp();
  if (!(await allow(`checkout:${ip}`, 10, 600))) return NextResponse.json({ error: "Too many attempts. Please wait a few minutes." }, { status: 429 });
  const shopper = await currentShopper();
  if (!shopper)
    return NextResponse.json({ error: "Sign in or create an account before placing an order.", loginRequired: true }, { status: 401 });

  const body = await req.json().catch(() => null);
  const testOrderRequested = typeof body === "object" && body !== null && "testOrder" in body && body.testOrder === true;
  if (testOrderRequested && !developmentOrdersEnabled(process.env.NODE_ENV))
    return NextResponse.json({ error: "Unpaid test orders are only available outside production." }, { status: 403 });
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check your details" }, { status: 400 });
  if (!(await allow(`checkout:phone:${parsed.data.customer.phone}`, 6, 3600))) return NextResponse.json({ error: "Too many attempts for this number." }, { status: 429 });
  try {
    const result = await createOrder({
      ...parsed.data,
      customer: {
        ...parsed.data.customer,
        name: shopper.name,
        email: shopper.email,
      },
    }, { requestTestOrder: testOrderRequested, shopperAccountId: shopper.id });
    return NextResponse.json({
      publicId: result.order.publicId,
      number: result.order.number,
      razorpayOrderId: result.razorpayOrderId,
      amountPaise: result.order.totalPaise,
      keyId: env().RAZORPAY_KEY_ID ?? "",
      testOrder: result.testOrder,
    });
  } catch (e) {
    if (e instanceof CheckoutError) return NextResponse.json({ error: e.message }, { status: 409 });
    console.error("[checkout]", e);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
