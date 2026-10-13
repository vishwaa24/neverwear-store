import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { allow, clientIp } from "@/lib/rate-limit";

const body = z.object({ email: z.string().trim().email().max(120), consent: z.literal(true) });
export async function POST(req: Request) {
  if (!(await allow(`news:${await clientIp()}`, 5, 600))) return NextResponse.json({ error: "Too many attempts." }, { status: 429 });
  const p = body.safeParse(await req.json().catch(() => null));
  if (!p.success) return NextResponse.json({ error: "Enter a valid email and tick the consent box." }, { status: 400 });
  await db.subscriber.upsert({ where: { email: p.data.email.toLowerCase() }, update: {}, create: { email: p.data.email.toLowerCase() } });
  return NextResponse.json({ ok: true });
}
