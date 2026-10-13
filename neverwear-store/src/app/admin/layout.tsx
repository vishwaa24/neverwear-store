import Link from "next/link";
import type { Metadata } from "next";
import { can, currentAdmin } from "@/lib/admin-auth";
import { logoutAction } from "./actions";
import "./admin.css";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const a = await currentAdmin();
  return (
    <div className="adm">
      {a && (
        <header>
          <b>NEVER WEAR</b>
          <Link href="/admin">Dashboard</Link>
          {can(a.role, "orders") && <Link href="/admin/orders">Orders</Link>}
          {can(a.role, "products") && <Link href="/admin/products">Products</Link>}
          {can(a.role, "homepage") && <Link href="/admin/homepage">Homepage</Link>}
          {can(a.role, "customers") && <Link href="/admin/customers">Customers</Link>}
          {can(a.role, "audit") && <Link href="/admin/audit">Audit log</Link>}
          <form action={logoutAction}><small>{a.name} · {a.role}</small><button type="submit">Sign out</button></form>
        </header>
      )}
      <main>{children}</main>
    </div>
  );
}
