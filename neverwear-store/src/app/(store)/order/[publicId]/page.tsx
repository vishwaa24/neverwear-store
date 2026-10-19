import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AutoRefresh } from "@/components/AutoRefresh";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";

export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false }, referrer: "no-referrer" };
const LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Confirming your payment…", PAID: "Order confirmed", PACKED: "Packed", SHIPPED: "Shipped", DELIVERED: "Delivered",
  CANCELLED: "Cancelled", RETURN_REQUESTED: "Return requested", RETURNED: "Returned", REFUNDED: "Refunded",
};

export default async function OrderPage({ params }: { params: Promise<{ publicId: string }> }) {
  const { publicId } = await params;
  if (!/^[a-z0-9]{20,40}$/i.test(publicId)) return notFound();
  const o = await db.order.findUnique({ where: { publicId }, include: { items: true, shipment: true, customer: { select: { name: true } } } });
  if (!o) return notFound();
  const testOrder = process.env.NODE_ENV !== "production" && !o.razorpayOrderId && o.status === "PENDING_PAYMENT";
  const a = o.shippingAddress as { city?: string; state?: string; pincode?: string }; // deliberately no street/phone on this public-by-link page
  return (
    <div className="upage paper">
      {o.status === "PENDING_PAYMENT" && <AutoRefresh />}
      <div className="uhead"><span className="eyebrow">Order {o.number}</span><h1>{testOrder ? "Test order created" : LABEL[o.status] ?? o.status}</h1><p>{o.createdAt.toLocaleDateString("en-IN", { dateStyle: "medium" })}</p></div>
      <div className="fcart">
        <div>
          <p style={{ marginBottom: 24 }}>Thanks, {o.customer.name.split(" ")[0]}. {o.status === "PAID" && "We're getting your order ready. You'll get updates on WhatsApp and email."}{testOrder && " This order is saved for development testing only. No payment was taken, it will not be shipped, and it will be cancelled automatically after 30 minutes."}{o.status === "PENDING_PAYMENT" && !testOrder && "If you've just paid, this page updates automatically in a few seconds."}</p>
          {o.items.map((i) => <div className="row" key={i.id} style={{ padding: "14px 0", borderBottom: "1px solid var(--ln)", display: "flex", justifyContent: "space-between" }}><span>{i.nameSnapshot} · {i.colorSnapshot} / {i.sizeSnapshot} ×{i.qty}</span><strong>{formatINR(i.unitPricePaise * i.qty)}</strong></div>)}
          {o.shipment?.awb && <p style={{ marginTop: 24 }}>Courier: <b>{o.shipment.courier ?? "Shiprocket partner"}</b> · AWB <b>{o.shipment.awb}</b>{o.shipment.lastStatus && <> · {o.shipment.lastStatus}</>}</p>}
        </div>
        <aside className="order"><span className="eyebrow">Summary</span>
          <div className="row"><span>Subtotal</span><strong>{formatINR(o.subtotalPaise)}</strong></div>
          {o.discountPaise > 0 && <div className="row fr"><span>{o.couponCode}</span><b>−{formatINR(o.discountPaise)}</b></div>}
          <div className="row fr"><span>Shipping</span>{o.shippingPaise ? <strong>{formatINR(o.shippingPaise)}</strong> : <b>FREE</b>}</div>
          <div className="row tot"><span>TOTAL</span><span>{formatINR(o.totalPaise)}</span></div>
          <small>Delivering to {a.city}, {a.state} {a.pincode}</small>
        </aside>
      </div>
    </div>
  );
}
