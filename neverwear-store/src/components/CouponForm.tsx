"use client";
import { useState } from "react";
import { useShop } from "./Providers";

export function CouponForm({ variant }: { variant: "drawer" | "cart" }) {
  const { applyCoupon, quote, coupon } = useShop();
  const [v, setV] = useState(coupon);
  const form = variant === "drawer" ? "codef" : "ocode";
  const id = `code-${variant}`;
  return (
    <div>
      <form className={form} onSubmit={(e) => { e.preventDefault(); applyCoupon(v); }}>
        <label className={variant === "drawer" ? "sr" : "ocl"} htmlFor={id}>{variant === "drawer" ? "Discount code" : "DISCOUNT CODE"}</label>
        <input id={id} placeholder={variant === "drawer" ? "Discount code" : "Enter code"} value={v} onChange={(e) => setV(e.target.value)} autoComplete="off" maxLength={30} />
        <button type="submit" className={variant === "drawer" ? "btn btn-ghost btn-sm" : undefined}>Apply</button>
      </form>
      <p className="codemsg" role="status">{quote?.couponCode ? `Code ${quote.couponCode} applied.` : ""}</p>
    </div>
  );
}
