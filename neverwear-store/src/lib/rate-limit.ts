import { headers } from "next/headers";
import { redis } from "./redis";

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

/** Fixed-window limiter. Returns true if the request is allowed.
 *  failClosed=true (use for login/OTP) blocks when Redis is unavailable; otherwise the storefront stays up. */
export async function allow(key: string, limit: number, windowSec: number, failClosed = false): Promise<boolean> {
  try {
    const r = redis();
    const k = `rl:${key}`;
    const n = await r.incr(k);
    if (n === 1) await r.expire(k, windowSec);
    return n <= limit;
  } catch {
    return !failClosed;
  }
}
