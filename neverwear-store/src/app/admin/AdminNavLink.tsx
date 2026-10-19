"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function AdminNavLink({ href, index, label }: { href: string; index: string; label: string }) {
  const pathname = usePathname();
  const active = pathname === href || (href !== "/admin" && pathname.startsWith(`${href}/`));

  return (
    <Link className={active ? "active" : ""} href={href} aria-current={active ? "page" : undefined}>
      <span>{index}</span>{label}
    </Link>
  );
}
