import { NextResponse } from "next/server";
import { getProductsByIds } from "@/lib/catalog";

export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").filter((s) => /^[a-z0-9]{10,40}$/i.test(s)).slice(0, 50);
  return NextResponse.json({ products: ids.length ? await getProductsByIds(ids) : [] });
}
