import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "./db";
import { normalizeIndianPhone, isValidPincode } from "./validators";
import { priceCart, findCoupon } from "./pricing";
import { razorpay } from "./razorpay";
import { razorpayConfigured } from "./env";
import { enqueueNotification, enqueueShipment } from "./queue";
import { couponLimitReached } from "./money";
import { developmentOrdersEnabled } from "./checkout-mode";

export const checkoutSchema = z.object({
  items: z.array(z.object({ variantId: z.string().min(1).max(40), qty: z.number().int().min(1).max(10) })).min(1).max(50),
  coupon: z.string().max(30).optional().nullable(),
  customer: z.object({
    name: z.string().trim().min(2).max(80),
    phone: z.string().transform((v, ctx) => normalizeIndianPhone(v) ?? (ctx.addIssue({ code: "custom", message: "Enter a valid 10-digit mobile number" }), z.NEVER)),
    email: z.string().trim().email().max(120).optional().or(z.literal("")),
  }),
  address: z.object({
    line1: z.string().trim().min(3).max(120), line2: z.string().trim().max(120).optional().default(""),
    city: z.string().trim().min(2).max(60), state: z.string().trim().min(2).max(60),
    pincode: z.string().refine(isValidPincode, "Enter a valid 6-digit PIN code"),
  }),
  marketingConsent: z.boolean().default(false),
});
export type CheckoutInput = z.infer<typeof checkoutSchema>;

export class CheckoutError extends Error {}

const orderNumber = () => "NW-" + randomBytes(5).toString("hex").toUpperCase().slice(0, 8);

/** Reserves stock and creates the order. Development without payments creates an unpaid test order. */
export async function createOrder(input: CheckoutInput, options: { requestTestOrder?: boolean; shopperAccountId: string }) {
  const paymentsEnabled = razorpayConfigured();
  const testOrderMode = options.requestTestOrder === true && developmentOrdersEnabled(process.env.NODE_ENV);
  if (options.requestTestOrder && !testOrderMode)
    throw new CheckoutError("Unpaid test orders are only available outside production.");
  if (!paymentsEnabled && !testOrderMode)
    throw new CheckoutError("Online payments aren't switched on yet. Please check back soon.");
  const quote = await priceCart(input.items, input.coupon);
  if (!quote.lines.length) throw new CheckoutError(quote.issues[0] ?? "Your bag is empty.");
  if (quote.issues.length) throw new CheckoutError(quote.issues[0]); // stock changed: ask the customer to review the bag
  if (input.coupon?.trim() && quote.couponError) throw new CheckoutError(quote.couponError);

  const order = await db.$transaction(async (tx) => {
    const customer = await tx.customer.upsert({
      where: { phone: input.customer.phone },
      update: { name: input.customer.name, email: input.customer.email || undefined, ...(input.marketingConsent ? { marketingConsent: true } : {}) },
      create: { phone: input.customer.phone, name: input.customer.name, email: input.customer.email || null, marketingConsent: input.marketingConsent },
    });

    if (quote.couponCode) {
      const c = await findCoupon(quote.couponCode);
      if (!c) throw new CheckoutError("That code isn't valid.");
      if (c.firstOrderOnly && (await tx.order.count({ where: { customerId: customer.id, status: { notIn: ["PENDING_PAYMENT", "CANCELLED"] } } })) > 0)
        throw new CheckoutError("That code is for first orders only.");
      if (c.perCustomerLimit !== null) {
        const lockKey = `coupon:${c.id}:${customer.id}`;
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
        const customerUses = await tx.order.count({
          where: { customerId: customer.id, couponCode: c.code, status: { not: "CANCELLED" } },
        });
        if (couponLimitReached(c.perCustomerLimit, customerUses))
          throw new CheckoutError("This discount code has reached its use limit for your phone number.");
      }
      if (c.usesLeft !== null && !testOrderMode) {
        const r = await tx.coupon.updateMany({ where: { id: c.id, usesLeft: { gt: 0 } }, data: { usesLeft: { decrement: 1 } } });
        if (r.count === 0) throw new CheckoutError("That code has been fully used.");
      }
    }

    // Atomic stock reservation: the WHERE stock >= qty makes overselling impossible, even with concurrent buyers.
    for (const l of quote.lines) {
      const r = await tx.variant.updateMany({ where: { id: l.variantId, stock: { gte: l.qty }, active: true }, data: { stock: { decrement: l.qty } } });
      if (r.count === 0) throw new CheckoutError(`${l.name} (${l.size}) just sold out.`);
    }

    return tx.order.create({
      data: {
        number: orderNumber(), shopperAccountId: options.shopperAccountId, customerId: customer.id, paymentMethod: "ONLINE",
        subtotalPaise: quote.subtotalPaise, discountPaise: quote.discountPaise, couponCode: quote.couponCode,
        shippingPaise: quote.shippingPaise, totalPaise: quote.totalPaise,
        shippingAddress: input.address as Prisma.InputJsonValue,
        items: { create: quote.lines.map((l) => ({ variantId: l.variantId, nameSnapshot: l.name, sizeSnapshot: l.size, colorSnapshot: l.color, unitPricePaise: l.unitPricePaise, qty: l.qty })) },
      },
    });
  });

  if (testOrderMode) return { order, razorpayOrderId: null, testOrder: true as const };

  try {
    const rp = await razorpay().orders.create({ amount: order.totalPaise, currency: "INR", receipt: order.number, notes: { orderId: order.id } });
    await db.order.update({ where: { id: order.id }, data: { razorpayOrderId: rp.id } });
    return { order, razorpayOrderId: rp.id, testOrder: false as const };
  } catch (e) {
    await cancelPendingOrder(order.id);
    throw new CheckoutError("We couldn't start the payment. Please try again.");
  }
}

/** Puts reserved stock back and cancels, but only if the order is still unpaid. Safe to call repeatedly. */
export async function cancelPendingOrder(orderId: string): Promise<boolean> {
  return db.$transaction(async (tx) => {
    const r = await tx.order.updateMany({ where: { id: orderId, status: "PENDING_PAYMENT" }, data: { status: "CANCELLED" } });
    if (r.count === 0) return false;
    const order = await tx.order.findUnique({ where: { id: orderId }, select: { couponCode: true } });
    const items = await tx.orderItem.findMany({ where: { orderId } });
    for (const i of items) await tx.variant.update({ where: { id: i.variantId }, data: { stock: { increment: i.qty } } });
    if (order?.couponCode) {
      await tx.coupon.updateMany({ where: { code: order.couponCode }, data: { usesLeft: { increment: 1 } } });
    }
    return true;
  });
}

/** Called by BOTH the checkout callback and the webhook. The status guard makes the second call a no-op. */
export async function markOrderPaid(razorpayOrderId: string, razorpayPaymentId: string, amountPaise: number, method?: string) {
  const order = await db.order.findUnique({ where: { razorpayOrderId } });
  if (!order) return { ok: false as const, reason: "unknown_order" };
  if (amountPaise !== order.totalPaise) {
    console.error(`[payments] amount mismatch order=${order.number} expected=${order.totalPaise} got=${amountPaise}`);
    return { ok: false as const, reason: "amount_mismatch" };
  }
  if (order.status === "CANCELLED") {
    // Customer paid after we released the stock (e.g. closed the tab, paid minutes later). Refund automatically.
    await db.payment.upsert({ where: { razorpayId: razorpayPaymentId }, update: {}, create: { orderId: order.id, razorpayId: razorpayPaymentId, amountPaise, method: method ?? null, status: "CAPTURED" } });
    try { await razorpay().payments.refund(razorpayPaymentId, { amount: amountPaise }); await db.payment.update({ where: { razorpayId: razorpayPaymentId }, data: { status: "REFUNDED" } }); }
    catch (e) { console.error(`[payments] LATE PAYMENT ON CANCELLED ORDER ${order.number}: refund failed, refund manually`, e); }
    return { ok: false as const, reason: "paid_after_cancel_refunded" };
  }
  const changed = await db.$transaction(async (tx) => {
    const r = await tx.order.updateMany({ where: { id: order.id, status: "PENDING_PAYMENT" }, data: { status: "PAID" } });
    if (r.count === 0) return false;
    await tx.payment.upsert({
      where: { razorpayId: razorpayPaymentId }, update: {},
      create: { orderId: order.id, razorpayId: razorpayPaymentId, amountPaise, method: method ?? null, status: "CAPTURED" },
    });
    return true;
  });
  if (changed) {
    // Paid after we cancelled for timeout? (status guard above means it stays CANCELLED and needs a manual refund.)
    await enqueueNotification(order.id, "order_confirmed");
    await enqueueShipment(order.id);
  }
  return { ok: true as const, alreadyProcessed: !changed, orderId: order.id };
}
