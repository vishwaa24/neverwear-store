import { NextResponse } from "next/server";
import { isValidPincode } from "@/lib/validators";
import { checkServiceability, shiprocketConfigured } from "@/lib/shiprocket";
import { allow, clientIp } from "@/lib/rate-limit";

export async function GET(req: Request) {
  const pin = new URL(req.url).searchParams.get("pincode") ?? "";
  if (!isValidPincode(pin)) return NextResponse.json({ ok: false, message: "Enter a valid 6-digit PIN code." }, { status: 400 });
  if (!(await allow(`pin:${await clientIp()}`, 30, 60))) return NextResponse.json({ ok: false, message: "Too many checks. Try again shortly." }, { status: 429 });
  if (!shiprocketConfigured()) return NextResponse.json({ ok: true, message: "We deliver across India. Your delivery estimate is shown at checkout." });
  try {
    const r = await checkServiceability(pin);
    if (!r.serviceable) return NextResponse.json({ ok: false, message: "Sorry, we don't deliver to this PIN code yet." });
    return NextResponse.json({ ok: true, message: r.days ? `Delivers in about ${r.days} days.` : "Delivery available to this PIN code." });
  } catch { return NextResponse.json({ ok: true, message: "We deliver across India. Your delivery estimate is shown at checkout." }); }
}
