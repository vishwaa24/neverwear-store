import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
  // Optional until you open a Razorpay account. Without them the site runs, but checkout shows "payments not enabled".
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  SHIPROCKET_EMAIL: z.string().optional(),
  SHIPROCKET_PASSWORD: z.string().optional(),
  SHIPROCKET_PICKUP_PINCODE: z.string().optional(),
  SHIPROCKET_PICKUP_LOCATION: z.string().default("Primary"),
  SHIPROCKET_WEBHOOK_TOKEN: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("NEVER WEAR <orders@example.com>"),
  WHATSAPP_TOKEN: z.string().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  ADMIN_ENC_KEY: z.string().regex(/^[0-9a-fA-F]{64}$/, "must be 64 hex chars (openssl rand -hex 32)"),
});
export type Env = z.infer<typeof schema>;

let cached: Env | null = null;
/** Validated lazily so `next build` works without secrets, but the first real request fails loudly if any are missing. */
export function env(): Env {
  if (!cached) cached = schema.parse(process.env);
  return cached;
}

export function razorpayConfigured(): boolean {
  const e = env();
  return !!(e.RAZORPAY_KEY_ID && e.RAZORPAY_KEY_SECRET && e.RAZORPAY_WEBHOOK_SECRET);
}
