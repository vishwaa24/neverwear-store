import { NextResponse } from "next/server";
import { searchProducts } from "@/lib/catalog";
import { allow, clientIp } from "@/lib/rate-limit";

export async function GET(req: Request) {
  if (!(await allow(`search:${await clientIp()}`, 60, 60))) return NextResponse.json({ products: [] }, { status: 429 });
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 60);
  return NextResponse.json({ products: await searchProducts(q) });
}
