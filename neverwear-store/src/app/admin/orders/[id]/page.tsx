import { notFound } from "next/navigation";
import { can, requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { createShipmentNow, markPacked, markShipped, refundOrder } from "../../actions";

export default async function OrderDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string; ok?: string }> }) {
  const a = await requireAdmin("orders");
  const { id } = await params; const { e, ok } = await searchParams;
  const o = await db.order.findUnique({ where: { id }, include: { customer: true, items: true, payments: true, shipment: true, notifications: { orderBy: { createdAt: "desc" } } } });
  if (!o) return notFound();
  const ad = o.shippingAddress as { line1: string; line2?: string; city: string; state: string; pincode: string };
  const Btn = ({ action, label, cls }: { action: (f: FormData) => Promise<void>; label: string; cls?: string }) => <form action={action}><input type="hidden" name="id" value={o.id} /><button className={cls} type="submit">{label}</button></form>;
  return (
    <>
      <h1>{o.number} <span className={`pill ${o.status}`}>{o.status}</span></h1>
      {e && <p className="err" role="alert">{e}</p>}{ok && <p className="good">Done.</p>}
      <div className="actions" style={{ marginBottom: 18 }}>
        {o.status === "PAID" && <Btn action={markPacked} label="Mark packed" />}
        {["PAID", "PACKED"].includes(o.status) && !o.shipment && <Btn action={createShipmentNow} label="Create Shiprocket shipment" />}
        {["PAID", "PACKED"].includes(o.status) && <Btn action={markShipped} label="Mark shipped (manual) + notify customer" cls="alt" />}
        {["PAID", "RETURNED"].includes(o.status) && can(a.role, "refunds") && <Btn action={refundOrder} label="Refund in full" cls="danger" />}
      </div>
      <div className="grid">
        <div className="card"><b>Customer</b><br />{o.customer.name}<br />{o.customer.phone}<br />{o.customer.email ?? "no email"}<br /><small className="muted">Marketing consent: {o.customer.marketingConsent ? "yes" : "no"}</small></div>
        <div className="card"><b>Ship to</b><br />{ad.line1}{ad.line2 ? `, ${ad.line2}` : ""}<br />{ad.city}, {ad.state} {ad.pincode}</div>
        <div className="card"><b>Shipment</b><br />{o.shipment ? <>{o.shipment.courier ?? "Courier pending"}<br />AWB {o.shipment.awb ?? "pending"}<br />{o.shipment.lastStatus ?? ""}</> : "Not created yet"}</div>
      </div>
      <h2>Items</h2>
      <div className="scroll"><table><tbody>{o.items.map((i) => <tr key={i.id}><td>{i.nameSnapshot}</td><td>{i.colorSnapshot} / {i.sizeSnapshot}</td><td>×{i.qty}</td><td>{formatINR(i.unitPricePaise * i.qty)}</td></tr>)}
        <tr><td colSpan={3}>Subtotal</td><td>{formatINR(o.subtotalPaise)}</td></tr>
        {o.discountPaise > 0 && <tr><td colSpan={3}>Discount {o.couponCode}</td><td>−{formatINR(o.discountPaise)}</td></tr>}
        <tr><td colSpan={3}>Shipping</td><td>{formatINR(o.shippingPaise)}</td></tr>
        <tr><td colSpan={3}><b>Total</b></td><td><b>{formatINR(o.totalPaise)}</b></td></tr></tbody></table></div>
      <h2>Payments</h2>
      <div className="scroll"><table><tbody>{o.payments.length ? o.payments.map((p) => <tr key={p.id}><td>{p.razorpayId}</td><td>{p.method ?? ""}</td><td>{formatINR(p.amountPaise)}</td><td>{p.status}</td></tr>) : <tr><td className="muted">No payment recorded</td></tr>}</tbody></table></div>
      <h2>Customer messages</h2>
      <div className="scroll"><table><tbody>{o.notifications.length ? o.notifications.map((n) => <tr key={n.id}><td>{n.template}</td><td>{n.channel}</td><td>{n.status}</td><td className="muted">{n.error ?? ""}</td></tr>) : <tr><td className="muted">None sent yet</td></tr>}</tbody></table></div>
    </>
  );
}
