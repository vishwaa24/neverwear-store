// Run separately from the web server:  npm run worker
import { Worker } from "bullmq";
import { db } from "../lib/db";
import { queueConnection } from "../lib/redis";
import { env } from "../lib/env";
import { sendEmail, sendWhatsApp, type NotifyData } from "../lib/notify";
import { createShipment, shiprocketConfigured } from "../lib/shiprocket";
import { cancelPendingOrder, } from "../lib/orders";
import type { NotifyTemplate } from "../lib/queue";

const conn = queueConnection();

const notifier = new Worker("notifications", async (job) => {
  const { orderId, template } = job.data as { orderId: string; template: NotifyTemplate };
  const order = await db.order.findUnique({ where: { id: orderId }, include: { customer: true, items: true, shipment: true } });
  if (!order) return;
  const data: NotifyData = {
    name: order.customer.name.split(" ")[0], number: order.number, totalPaise: order.totalPaise,
    items: order.items.map((i) => `${i.nameSnapshot} (${i.sizeSnapshot}) ×${i.qty}`).join(", "),
    trackingUrl: `${env().NEXT_PUBLIC_SITE_URL}/order/${order.publicId}`, awb: order.shipment?.awb, courier: order.shipment?.courier,
  };
  const channels: [string, () => Promise<void>][] = [];
  if (order.customer.email) channels.push(["email", () => sendEmail(order.customer.email!, template, data)]);
  channels.push(["whatsapp", () => sendWhatsApp(order.customer.phone, template, data)]);

  let firstError: unknown = null;
  for (const [channel, send] of channels) {
    const done = await db.notificationLog.findUnique({ where: { orderId_template_channel: { orderId, template, channel } } });
    if (done?.status === "sent") continue; // already delivered on a previous attempt: never double-send
    try {
      await send();
      await db.notificationLog.upsert({ where: { orderId_template_channel: { orderId, template, channel } }, update: { status: "sent", error: null }, create: { orderId, template, channel, status: "sent" } });
    } catch (e) {
      firstError ??= e;
      const msg = String(e).slice(0, 300);
      await db.notificationLog.upsert({ where: { orderId_template_channel: { orderId, template, channel } }, update: { status: "failed", error: msg }, create: { orderId, template, channel, status: "failed", error: msg } });
    }
  }
  if (firstError) throw firstError; // BullMQ retries with backoff; sent channels are skipped next time
}, { connection: conn, concurrency: 5 });

const shipper = new Worker("shipping", async (job) => {
  const { orderId } = job.data as { orderId: string };
  if (!shiprocketConfigured()) { console.warn("Shiprocket not configured; shipment must be created manually"); return; }
  const order = await db.order.findUnique({ where: { id: orderId }, include: { customer: true, shipment: true, items: { include: { variant: { include: { product: true } } } } } });
  if (!order || order.status !== "PAID" || order.shipment) return;
  const s = await createShipment({ number: order.number, createdAt: order.createdAt, subtotalPaise: order.subtotalPaise, customer: order.customer, address: order.shippingAddress as never, items: order.items });
  await db.shipment.create({ data: { orderId, shiprocketOrderId: s.shiprocketOrderId, shiprocketShipmentId: s.shipmentId, awb: s.awb, courier: s.courier } });
}, { connection: conn, concurrency: 2 });

// Release stock held by checkouts that were never paid (30 minutes).
setInterval(async () => {
  const stale = await db.order.findMany({ where: { status: "PENDING_PAYMENT", createdAt: { lt: new Date(Date.now() - 30 * 60_000) } }, select: { id: true }, take: 100 });
  for (const o of stale) await cancelPendingOrder(o.id).catch((e) => console.error("expire failed", e));
}, 5 * 60_000);

for (const w of [notifier, shipper]) w.on("failed", (j, err) => console.error(`[${w.name}] job ${j?.id} failed:`, err.message));
console.log("Worker running: notifications, shipping, order expiry");
