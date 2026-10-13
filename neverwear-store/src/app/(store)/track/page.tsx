import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { allow, clientIp } from "@/lib/rate-limit";
import { normalizeIndianPhone } from "@/lib/validators";

export const metadata: Metadata = { title: "Track your order" };

async function lookup(formData: FormData) {
  "use server";
  const number = String(formData.get("number") ?? "").trim().toUpperCase().slice(0, 20);
  const phone = normalizeIndianPhone(String(formData.get("phone") ?? ""));
  if (!(await allow(`track:${await clientIp()}`, 10, 600, true))) redirect("/track?e=rate");
  const order = phone && number ? await db.order.findFirst({ where: { number, customer: { phone } }, select: { publicId: true } }) : null;
  redirect(order ? `/order/${order.publicId}` : "/track?e=nf"); // same message whether the number or phone was wrong
}

export default async function Track({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  return (
    <div className="upage paper">
      <div className="uhead"><span className="eyebrow">Where is it?</span><h1>TRACK ORDER</h1></div>
      <form action={lookup} className="cform" style={{ maxWidth: 480 }}>
        <label>ORDER NUMBER<input name="number" required placeholder="NW-XXXXXXXX" maxLength={20} /></label>
        <label>MOBILE NUMBER USED AT CHECKOUT<input name="phone" required inputMode="tel" placeholder="98765 43210" /></label>
        <p className="ferr" role="alert">{e === "nf" ? "We couldn't find an order with those details." : e === "rate" ? "Too many tries. Please wait a few minutes." : ""}</p>
        <button type="submit" className="btn btn-main">Track order</button>
      </form>
    </div>
  );
}
