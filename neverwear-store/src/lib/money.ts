// All amounts are integer paise. Only format at the edge (UI).
export function formatINR(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

/** Real discount % computed from prices, so badges can never lie. Returns 0 if no discount. */
export function discountPercent(pricePaise: number, comparePaise?: number | null): number {
  if (!comparePaise || comparePaise <= pricePaise) return 0;
  return Math.round(((comparePaise - pricePaise) / comparePaise) * 100);
}

export const FREE_SHIPPING_THRESHOLD_PAISE = 149900; // ₹1,499
export const FLAT_SHIPPING_PAISE = 7900; // ₹79
export const MAX_QTY_PER_LINE = 10;

export function shippingFor(subtotalPaise: number): number {
  return subtotalPaise >= FREE_SHIPPING_THRESHOLD_PAISE || subtotalPaise === 0 ? 0 : FLAT_SHIPPING_PAISE;
}

export function amountToFreeShipping(subtotalPaise: number): number {
  return Math.max(0, FREE_SHIPPING_THRESHOLD_PAISE - subtotalPaise);
}

export type Totals = { subtotal: number; discount: number; shipping: number; total: number };

/** Single source of truth for cart maths. Free shipping is judged on the amount AFTER discount (matches the design). */
export function computeTotals(subtotalPaise: number, discountPercent = 0): Totals {
  const discount = Math.round((subtotalPaise * Math.min(Math.max(discountPercent, 0), 90)) / 100);
  const after = subtotalPaise - discount;
  const shipping = shippingFor(after);
  return { subtotal: subtotalPaise, discount, shipping, total: after + shipping };
}

export type CouponRule = {
  discountType?: string;
  percentOff: number;
  amountOffPaise?: number;
  minSubtotalPaise: number;
};

export function couponLimitReached(limit: number | null, uses: number): boolean {
  return limit !== null && uses >= limit;
}

/** Applies a percentage or fixed-value coupon to the subtotal, capped at the subtotal. */
export function computeDiscount(subtotalPaise: number, coupon: CouponRule | null): number {
  if (!coupon || subtotalPaise < coupon.minSubtotalPaise) return 0;
  if (coupon.discountType === "AMOUNT")
    return Math.min(subtotalPaise, Math.max(0, coupon.amountOffPaise ?? 0));
  const pct = Math.min(Math.max(coupon.percentOff, 0), 100);
  return Math.min(subtotalPaise, Math.floor((subtotalPaise * pct) / 100));
}
