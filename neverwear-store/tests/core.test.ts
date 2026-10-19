import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { formatINR, discountPercent, shippingFor, amountToFreeShipping, couponLimitReached } from "../src/lib/money.ts";
import { canTransition, assertTransition } from "../src/lib/order-state.ts";
import { verifyCheckoutSignature, verifyWebhookSignature } from "../src/lib/signature.ts";
import { normalizeIndianPhone, isValidPincode } from "../src/lib/validators.ts";
import { developmentOrdersEnabled } from "../src/lib/checkout-mode.ts";
import { safeReturnPath } from "../src/lib/return-path.ts";

test("unpaid test orders are only available outside production", () => {
  assert.equal(developmentOrdersEnabled("development"), true);
  assert.equal(developmentOrdersEnabled("test"), true);
  assert.equal(developmentOrdersEnabled("production"), false);
});

test("login return paths cannot redirect off-site", () => {
  assert.equal(safeReturnPath("/checkout"), "/checkout");
  assert.equal(safeReturnPath("/"), "/");
  assert.equal(safeReturnPath("https://example.com"), "/");
  assert.equal(safeReturnPath("//example.com"), "/");
  assert.equal(safeReturnPath("/\\example.com"), "/");
});

test("formatINR", () => {
  assert.equal(formatINR(149900).replace(/\s/g, ""), "₹1,499");
  assert.equal(formatINR(10050).replace(/\s/g, ""), "₹100.50");
});

test("discountPercent is computed from real prices (design bug: 'Off Grid' was labelled 20%)", () => {
  assert.equal(discountPercent(139900, 169900), 18);
  assert.equal(discountPercent(149900, 189900), 21);
  assert.equal(discountPercent(129900, null), 0);
  assert.equal(discountPercent(129900, 100000), 0);
});

test("shipping: free at/above ₹1,499 (design bug: showed 'unlocked' at ₹1,299)", () => {
  assert.equal(shippingFor(129900), 7900);
  assert.equal(shippingFor(149900), 0);
  assert.equal(amountToFreeShipping(129900), 20000);
  assert.equal(amountToFreeShipping(200000), 0);
});

test("order state machine", () => {
  assert.ok(canTransition("PENDING_PAYMENT", "PAID"));
  assert.ok(!canTransition("PENDING_PAYMENT", "SHIPPED"));
  assert.ok(!canTransition("CANCELLED", "PAID"));
  assert.ok(!canTransition("DELIVERED", "PAID"));
  assert.throws(() => assertTransition("SHIPPED", "PAID"));
});

test("razorpay signatures", () => {
  const secret = "test_secret";
  const good = createHmac("sha256", secret).update("order_1|pay_1").digest("hex");
  assert.ok(verifyCheckoutSignature("order_1", "pay_1", good, secret));
  assert.ok(!verifyCheckoutSignature("order_1", "pay_2", good, secret));
  assert.ok(!verifyCheckoutSignature("order_1", "pay_1", "short", secret));
  const body = '{"event":"payment.captured"}';
  const sig = createHmac("sha256", secret).update(body).digest("hex");
  assert.ok(verifyWebhookSignature(body, sig, secret));
  assert.ok(!verifyWebhookSignature(body + " ", sig, secret));
});

test("phone and pincode validation", () => {
  assert.equal(normalizeIndianPhone("98765 43210"), "+919876543210");
  assert.equal(normalizeIndianPhone("+91 98765-43210"), "+919876543210");
  assert.equal(normalizeIndianPhone("09876543210"), "+919876543210");
  assert.equal(normalizeIndianPhone("12345"), null);
  assert.equal(normalizeIndianPhone("5876543210"), null);
  assert.ok(isValidPincode("636001"));
  assert.ok(!isValidPincode("036001"));
  assert.ok(!isValidPincode("63600"));
});

import { totpAt, verifyTotp, base32Encode, base32Decode } from "../src/lib/totp.ts";
import { encrypt, decrypt, hashPassword, verifyPassword } from "../src/lib/crypto.ts";
import { computeDiscount } from "../src/lib/money.ts";
import { tagOf, inBucket } from "../src/lib/shop.ts";
import { garmentArt } from "../src/lib/garment-art.ts";

test("TOTP matches RFC 6238 test vector and rejects wrong codes", () => {
  const secret = base32Encode(Buffer.from("12345678901234567890"));
  assert.equal(totpAt(secret, 59000, 8), "94287082");
  assert.equal(totpAt(secret, 59000), "287082");
  assert.ok(verifyTotp(secret, "287082", 59000));
  assert.ok(verifyTotp(secret, "287082", 59000 + 30000)); // one step drift ok
  assert.ok(!verifyTotp(secret, "287082", 59000 + 120000));
  assert.ok(!verifyTotp(secret, "12345"));
  assert.equal(base32Decode(secret).toString(), "12345678901234567890");
});

test("AES-GCM round trip and tamper detection; scrypt passwords", async () => {
  const key = "a".repeat(64);
  const c = encrypt("JBSWY3DPEHPK3PXP", key);
  assert.equal(decrypt(c, key), "JBSWY3DPEHPK3PXP");
  const parts = c.split("."); parts[2] = Buffer.from("tampered").toString("base64");
  assert.throws(() => decrypt(parts.join("."), key));
  const h = await hashPassword("correct horse battery");
  assert.ok(await verifyPassword("correct horse battery", h));
  assert.ok(!(await verifyPassword("wrong", h)));
});

test("coupon math", () => {
  const nw10 = { percentOff: 10, minSubtotalPaise: 0 };
  assert.equal(computeDiscount(149900, nw10), 14990);
  assert.equal(computeDiscount(149900, { discountType: "AMOUNT", percentOff: 0, amountOffPaise: 50000, minSubtotalPaise: 0 }), 50000);
  assert.equal(computeDiscount(25000, { discountType: "AMOUNT", percentOff: 0, amountOffPaise: 50000, minSubtotalPaise: 0 }), 25000);
  assert.equal(computeDiscount(50000, { discountType: "AMOUNT", percentOff: 0, amountOffPaise: 50000, minSubtotalPaise: 60000 }), 0);
  assert.equal(computeDiscount(0, nw10), 0);
  assert.equal(computeDiscount(149900, null), 0);
  assert.equal(computeDiscount(50000, { percentOff: 10, minSubtotalPaise: 100000 }), 0);
  assert.equal(computeDiscount(1000, { percentOff: 500, minSubtotalPaise: 0 }), 1000); // capped
});

test("per-customer coupon limit", () => {
  assert.equal(couponLimitReached(null, 100), false);
  assert.equal(couponLimitReached(2, 1), false);
  assert.equal(couponLimitReached(2, 2), true);
  assert.equal(couponLimitReached(1, 3), true);
});

test("badges are computed, never typed", () => {
  assert.equal(tagOf("SALE", 139900, 169900), "18% OFF");
  assert.equal(tagOf("SALE", 139900, 0), "");
  assert.equal(tagOf("NEW DROP", 149900, 189900), "NEW DROP");
  assert.ok(inBucket(99900, "lo") && inBucket(100000, "mid") && inBucket(150001, "hi"));
});

test("garment art escapes injected text and validates colours", () => {
  const svg = garmentArt({ type: "tee", artKey: "signal", backLines: ['<script>alert(1)</script>"'], colors: [{ name: "x", hex: "javascript:1", ink: "#fff" }] }, 0, "back");
  assert.ok(svg.startsWith("<svg") && !svg.includes("<script"));
  assert.ok(!svg.includes("javascript:"));
  assert.ok(garmentArt({ type: "tote", artKey: "tote", backLines: [], colors: [{ name: "Black", hex: "#161616", ink: "#c8ff2e" }] }, 0).includes("NEVER"));
});
