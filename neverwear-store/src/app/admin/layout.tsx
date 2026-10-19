import Link from "next/link";
import type { Metadata } from "next";
import { can, currentAdmin } from "@/lib/admin-auth";
import { logoutAction } from "./actions";
import AdminNavLink from "./AdminNavLink";
import "./admin.css";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const a = await currentAdmin();
  return (
    <div className="adm">
      {a && (
        <aside className="admin-sidebar">
          <Link className="admin-brand" href="/admin">
            <span>NEVER WEAR</span>
            <small>CONTROL ROOM / 01</small>
          </Link>
          <nav aria-label="Admin navigation">
            <AdminNavLink href="/admin" index="01" label="Dashboard" />
            {can(a.role, "orders") && <AdminNavLink href="/admin/orders" index="02" label="Orders" />}
            {can(a.role, "products") && <AdminNavLink href="/admin/products" index="03" label="Products" />}
            {can(a.role, "homepage") && <AdminNavLink href="/admin/homepage" index="04" label="Homepage" />}
            {can(a.role, "customers") && <AdminNavLink href="/admin/customers" index="05" label="Customers" />}
            {can(a.role, "coupons") && <AdminNavLink href="/admin/coupons" index="06" label="Discount codes" />}
            {can(a.role, "audit") && <AdminNavLink href="/admin/audit" index="07" label="Audit log" />}
          </nav>
          <div className="admin-profile">
            <i aria-hidden="true">{a.name.slice(0, 2).toUpperCase()}</i>
            <div><strong>{a.name}</strong><span>{a.role}</span></div>
            <form action={logoutAction}><button type="submit">Sign out</button></form>
          </div>
        </aside>
      )}
      <div className="admin-main">
        {a && (
          <header className="admin-topbar">
            <span className="eyebrow">NEVER WEAR / ADMIN</span>
            <span className="admin-live"><i aria-hidden="true" />{a.role} ACCESS</span>
          </header>
        )}
        <main>{children}</main>
      </div>
    </div>
  );
}
