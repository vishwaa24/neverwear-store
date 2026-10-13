import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  await requireAdmin();
  const { denied } = await searchParams;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const week = new Date(Date.now() - 7 * 86400_000);
  const paidStatuses = ["PAID", "PACKED", "SHIPPED", "DELIVERED"] as const;
  const [todayOrders, weekAgg, toShip, low, failedMsgs, recent] = await Promise.all([
    db.order.count({ where: { createdAt: { gte: today }, status: { in: [...paidStatuses] } } }),
    db.order.aggregate({ where: { createdAt: { gte: week }, status: { in: [...paidStatuses] } }, _sum: { totalPaise: true }, _count: true }),
    db.order.count({ where: { status: { in: ["PAID", "PACKED"] } } }),
    db.variant.findMany({ where: { active: true, stock: { lte: 5 } }, include: { product: { select: { id: true, name: true } } }, orderBy: { stock: "asc" }, take: 10 }),
    db.notificationLog.count({ where: { status: "failed", createdAt: { gte: week } } }),
    db.order.findMany({ orderBy: { createdAt: "desc" }, take: 6, include: { customer: { select: { name: true } } } }),
  ]);
  return (
    <>
      <h1>Dashboard</h1>
      {denied && <p className="err">Your role doesn&apos;t have access to that page.</p>}
      <div className="grid">
        <div className="stat"><b>{todayOrders}</b><span>Paid orders today</span></div>
        <div className="stat"><b>{formatINR(weekAgg._sum.totalPaise ?? 0)}</b><span>Revenue, last 7 days ({weekAgg._count} orders)</span></div>
        <div className="stat"><b>{toShip}</b><span>Waiting to ship</span></div>
        <div className="stat"><b>{failedMsgs}</b><span>Failed customer messages (7 days)</span></div>
      </div>
      <h2>Low stock (5 or fewer)</h2>
      {low.length ? <table><tbody>{low.map((v) => <tr key={v.id}><td><Link href={`/admin/products/${v.product.id}`}>{v.product.name}</Link></td><td>{v.color} / {v.size}</td><td><b>{v.stock}</b> left</td></tr>)}</tbody></table> : <p className="muted">Nothing running low.</p>}
      <h2>Recent orders</h2>
      <div className="scroll"><table><tbody>{recent.map((o) => <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`}>{o.number}</Link></td><td>{o.customer.name}</td><td>{formatINR(o.totalPaise)}</td><td><span className={`pill ${o.status}`}>{o.status}</span></td></tr>)}</tbody></table></div>
    </>
  );
}
