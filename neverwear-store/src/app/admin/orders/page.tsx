import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";

const STATUSES = ["", "PENDING_PAYMENT", "PAID", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED", "RETURN_REQUESTED", "RETURNED", "REFUNDED"];

export default async function Orders({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requireAdmin("orders");
  const { status = "", q = "" } = await searchParams;
  const orders = await db.order.findMany({
    where: { ...(STATUSES.includes(status) && status ? { status: status as never } : {}), ...(q ? { OR: [{ number: { contains: q.toUpperCase() } }, { customer: { phone: { contains: q.replace(/\D/g, "") || "x" } } }, { customer: { name: { contains: q, mode: "insensitive" } } }] } : {}) },
    orderBy: { createdAt: "desc" }, take: 100, include: { customer: true, shipment: true, shopperAccount: { select: { email: true } } },
  });
  return (
    <>
      <h1>Orders</h1>
      <form className="card actions" method="get"><select name="status" defaultValue={status} style={{ width: 200 }}>{STATUSES.map((s) => <option key={s} value={s}>{s || "All statuses"}</option>)}</select>
        <input name="q" defaultValue={q} placeholder="Order no., name or phone" style={{ width: 260 }} /><button type="submit">Filter</button></form>
      <div className="scroll"><table><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Total</th><th>Status</th><th>AWB</th></tr></thead>
        <tbody>{orders.map((o) => <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`}><b>{o.number}</b></Link></td><td>{o.createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</td><td>{o.customer.name}<br /><small className="muted">{o.customer.phone}</small>{o.shopperAccount && <><br /><small className="muted">Account: {o.shopperAccount.email}</small></>}</td><td>{formatINR(o.totalPaise)}</td><td><span className={`pill ${o.status}`}>{o.status}</span></td><td>{o.shipment?.awb ?? "—"}</td></tr>)}</tbody></table></div>
    </>
  );
}
