import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { canTransition, type OrderStatus } from "@/lib/order-state";
import { enqueueNotification } from "@/lib/queue";
import { safeEqual } from "@/lib/signature";

// In Shiprocket > Settings > API > Webhooks set the URL and a secret token; it is sent in the x-api-key header.
export async function POST(req: Request) {
  const token = env().SHIPROCKET_WEBHOOK_TOKEN;
  const got = req.headers.get("x-api-key") ?? "";
  if (!token || !safeEqual(got, token)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const b = (await req.json().catch(() => null)) as { order_id?: string; awb?: string; current_status?: string; courier_name?: string; current_timestamp?: string } | null;
  if (!b?.order_id || !b.current_status) return NextResponse.json({ ok: true });
  const status = b.current_status.toUpperCase();
  const eventId = `${b.awb ?? b.order_id}:${status}:${b.current_timestamp ?? ""}`;
  try { await db.webhookEvent.create({ data: { source: "shiprocket", eventId } }); } catch { return NextResponse.json({ ok: true, duplicate: true }); }

  const order = await db.order.findUnique({ where: { number: b.order_id } });
  if (!order) return NextResponse.json({ ok: true });
  await db.shipment.updateMany({ where: { orderId: order.id }, data: { lastStatus: b.current_status, ...(b.awb ? { awb: b.awb } : {}), ...(b.courier_name ? { courier: b.courier_name } : {}) } });

  const next: OrderStatus | null = status === "DELIVERED" ? "DELIVERED" : ["SHIPPED", "IN TRANSIT", "OUT FOR DELIVERY", "PICKED UP"].includes(status) ? "SHIPPED" : ["RTO DELIVERED", "RTO INITIATED"].includes(status) ? "RETURNED" : null;
  if (next && canTransition(order.status as OrderStatus, next)) {
    await db.order.update({ where: { id: order.id }, data: { status: next } });
    if (next === "SHIPPED") await enqueueNotification(order.id, "order_shipped");
    if (next === "DELIVERED") await enqueueNotification(order.id, "order_delivered");
  }
  return NextResponse.json({ ok: true });
}
