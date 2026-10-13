import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin("customers");
  const { q = "" } = await searchParams;
  const customers = await db.customer.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: q.replace(/\D/g, "") || "x" } }, { email: { contains: q, mode: "insensitive" } }] } : {},
    orderBy: { createdAt: "desc" }, take: 100,
    include: { orders: { where: { status: { in: ["PAID", "PACKED", "SHIPPED", "DELIVERED"] } }, select: { totalPaise: true, createdAt: true } } },
  });
  return (
    <>
      <h1>Customers</h1>
      <form className="card actions" method="get"><input name="q" defaultValue={q} placeholder="Name, phone or email" style={{ width: 280 }} /><button type="submit">Search</button></form>
      <div className="scroll"><table><thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Orders</th><th>Spent</th><th>Marketing OK</th></tr></thead>
        <tbody>{customers.map((c) => <tr key={c.id}><td>{c.name}</td><td>{c.phone}</td><td>{c.email ?? "—"}</td><td>{c.orders.length}</td><td>{formatINR(c.orders.reduce((s, o) => s + o.totalPaise, 0))}</td><td>{c.marketingConsent ? "Yes" : "No"}</td></tr>)}</tbody></table></div>
      <p className="muted">Showing the latest 100. Customer data is personal data under the DPDP Act: don&apos;t export it casually.</p>
    </>
  );
}
