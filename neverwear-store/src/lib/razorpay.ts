import Razorpay from "razorpay";
import { env } from "./env";

let client: Razorpay | null = null;
export function razorpay(): Razorpay {
  if (!client) {
    const { RAZORPAY_KEY_ID: id, RAZORPAY_KEY_SECRET: secret } = env();
    if (!id || !secret) throw new Error("Razorpay is not configured");
    client = new Razorpay({ key_id: id, key_secret: secret });
  }
  return client;
}
