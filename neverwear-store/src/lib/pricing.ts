import { db } from "./db";
import { MAX_QTY_PER_LINE, amountToFreeShipping, computeDiscount, shippingFor } from "./money";
import { tagOf } from "./shop";

export type CartItem = { variantId: string; qty: number };
export type QuoteLine = {
  variantId: string; qty: number; unitPricePaise: number; comparePaise: number; lineTotalPaise: number;
  productId: string; slug: string; name: string; type: string; artKey: string; backLines: string[];
  color: string; colorHex: string; ink: string; size: string; image: string | null; stock: number; tag: string; limited: boolean;
};
export type Quote = {
  lines: QuoteLine[]; subtotalPaise: number; discountPaise: number; shippingPaise: number; totalPaise: number;
  couponCode: string | null; couponError: string | null; freeShippingLeftPaise: number; issues: string[];
};

export async function findCoupon(code: string) {
  const c = await db.coupon.findUnique({ where: { code: code.trim().toUpperCase() } });
  if (!c || !c.active) return null;
  if (c.expiresAt && c.expiresAt < new Date()) return null;
  if (c.usesLeft !== null && c.usesLeft <= 0) return null;
  return c;
}

/** The ONLY place prices are decided. The browser sends variant ids + quantities, nothing else. */
export async function priceCart(raw: CartItem[], couponCode?: string | null): Promise<Quote> {
  const issues: string[] = [];
  const merged = new Map<string, number>();
  for (const it of raw.slice(0, 50)) merged.set(it.variantId, Math.min(MAX_QTY_PER_LINE, (merged.get(it.variantId) ?? 0) + Math.max(1, Math.floor(it.qty))));

  const variants = merged.size
    ? await db.variant.findMany({
        where: { id: { in: [...merged.keys()] } },
        include: { product: { include: { images: { orderBy: { position: "asc" }, take: 1 } } } },
      })
    : [];
  const byId = new Map(variants.map((v) => [v.id, v]));

  const lines: QuoteLine[] = [];
  for (const [variantId, wanted] of merged) {
    const v = byId.get(variantId);
    if (!v || !v.active || !v.product.active) { issues.push("An item in your bag is no longer available and was removed."); continue; }
    if (v.product.launchAt && v.product.launchAt > new Date()) { issues.push(`${v.product.name} isn't on sale yet.`); continue; }
    if (v.stock <= 0) { issues.push(`${v.product.name} (${v.size}) is sold out.`); continue; }
    let qty = wanted;
    if (qty > v.stock) { qty = v.stock; issues.push(`Only ${v.stock} left of ${v.product.name} (${v.size}).`); }
    lines.push({
      variantId, qty, unitPricePaise: v.pricePaise, comparePaise: v.comparePaise ?? 0, lineTotalPaise: v.pricePaise * qty,
      productId: v.product.id, slug: v.product.slug, name: v.product.name, type: v.product.type, artKey: v.product.artKey, backLines: v.product.backLines,
      color: v.color, colorHex: v.colorHex, ink: v.inkHex, size: v.size, image: v.product.images[0]?.url ?? null, stock: v.stock,
      tag: tagOf(v.product.badge, v.pricePaise, v.comparePaise ?? 0), limited: v.product.limited,
    });
  }

  const subtotalPaise = lines.reduce((s, l) => s + l.lineTotalPaise, 0);
  let discountPaise = 0, appliedCode: string | null = null, couponError: string | null = null;
  if (couponCode?.trim()) {
    const c = await findCoupon(couponCode);
    if (!c) couponError = "That code isn't valid.";
    else if (subtotalPaise < c.minSubtotalPaise) couponError = "Your bag is below the minimum for that code.";
    else { discountPaise = computeDiscount(subtotalPaise, c); appliedCode = c.code; }
  }
  const after = subtotalPaise - discountPaise;
  const shippingPaise = lines.length ? shippingFor(after) : 0;
  return {
    lines, subtotalPaise, discountPaise, shippingPaise, totalPaise: after + shippingPaise,
    couponCode: appliedCode, couponError, freeShippingLeftPaise: lines.length ? amountToFreeShipping(after) : 0, issues,
  };
}
