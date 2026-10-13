import { NextResponse } from "next/server";
import { z } from "zod";
import { priceCart } from "@/lib/pricing";
import { allow, clientIp } from "@/lib/rate-limit";

const body = z.object({ items: z.array(z.object({ variantId: z.string().max(40), qty: z.number().int().min(1).max(10) })).max(50), coupon: z.string().max(30).nullable().optional() });

export async function POST(req: Request) {
  if (!(await allow(`quote:${await clientIp()}`, 120, 60))) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  return NextResponse.json(await priceCart(parsed.data.items, parsed.data.coupon));
}
