"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatINR } from "@/lib/money";
import { STATES } from "@/lib/shop";
import { Arrow } from "./icons";
import { useShop } from "./Providers";

type RzpOptions = { key: string; amount: number; currency: string; order_id: string; name: string; description: string; prefill: { name: string; email: string; contact: string }; theme: { color: string }; handler: (r: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => void; modal: { ondismiss: () => void } };
declare global { interface Window { Razorpay?: new (o: RzpOptions) => { open: () => void; on: (e: string, cb: (r: { error?: { description?: string } }) => void) => void } } }

// Injected from our own (nonce-approved) bundle, so CSP 'strict-dynamic' allows it.
function loadRazorpay(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((res) => { const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = () => res(true); s.onerror = () => res(false); document.head.appendChild(s); });
}
type Pending = { publicId: string; razorpayOrderId: string; amountPaise: number; keyId: string };

export function CheckoutForm({ paymentsEnabled, testOrdersEnabled, shopper }: { paymentsEnabled: boolean; testOrdersEnabled: boolean; shopper: { name: string; email: string } }) {
  const { quote, lines, clear, toast } = useShop();
  const router = useRouter();
  const [busy, setBusy] = useState(false); const [error, setError] = useState("");
  const pending = useRef<Pending | null>(null);
  const testOrderRequested = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  if (!lines.length) return <div className="upage paper"><div className="empty2"><h2>Your bag is empty</h2><p>Add something first, then come back to check out.</p><Link className="btn btn-main" href="/collections/collections">Shop the collection <Arrow /></Link></div></div>;
  if (!quote) return <div className="upage paper"><p role="status">Loading…</p></div>;

  async function pay(p: Pending, f: HTMLFormElement) {
    if (!(await loadRazorpay()) || !window.Razorpay) { setError("Couldn't load the payment window. Check your connection and try again."); setBusy(false); return; }
    const g = (n: string) => (f.elements.namedItem(n) as HTMLInputElement).value.trim();
    const rz = new window.Razorpay({
      key: p.keyId, amount: p.amountPaise, currency: "INR", order_id: p.razorpayOrderId, name: "NEVER WEAR", description: "Order payment",
      prefill: { name: g("name"), email: g("email"), contact: g("phone") }, theme: { color: "#c8ff2e" },
      handler: async (r) => {
        const v = await fetch("/api/payments/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(r) });
        if (v.ok) { clear(); router.push(`/order/${p.publicId}`); }
        else { // Payment may still be confirmed by the webhook, so send them to the order page rather than an error.
          router.push(`/order/${p.publicId}`); }
      },
      modal: { ondismiss: () => { setBusy(false); setError("Payment not completed. Your items are held for 30 minutes. Press Pay to try again."); } },
    });
    rz.on("payment.failed", (r) => setError(r.error?.description ?? "Payment failed. Please try again."));
    rz.open();
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setError(""); const f = e.currentTarget;
    const requestTestOrder = testOrderRequested.current;
    testOrderRequested.current = false;
    if (pending.current && !requestTestOrder) { setBusy(true); return pay(pending.current, f); } // retry the SAME order, don't reserve stock twice
    setBusy(true);
    const g = (n: string) => (f.elements.namedItem(n) as HTMLInputElement).value.trim();
    const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
      items: lines, coupon: quote!.couponCode,
      customer: { name: g("name"), phone: g("phone"), email: g("email") },
      address: { line1: g("line1"), line2: g("line2"), city: g("city"), state: g("state"), pincode: g("pincode") },
      marketingConsent: (f.elements.namedItem("marketing") as HTMLInputElement).checked,
      testOrder: requestTestOrder,
    }) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok) { setBusy(false); setError(data?.error ?? "Couldn't start checkout. Please try again."); if (res?.status === 409) toast(data?.error); return; }
    if (data.testOrder) {
      clear();
      router.push(`/order/${data.publicId}`);
      return;
    }
    if (!data.razorpayOrderId) {
      setBusy(false);
      setError("Payment could not be started. Please try again.");
      return;
    }
    pending.current = { publicId: data.publicId, razorpayOrderId: data.razorpayOrderId, amountPaise: data.amountPaise, keyId: data.keyId };
    await pay(pending.current, f);
  }

  return (
    <div className="upage paper">
      <div className="uhead"><span className="eyebrow">Almost yours</span><h1>CHECKOUT</h1><p>SECURE PAYMENT</p></div>
      <form ref={formRef} className="fcart cform" onSubmit={submit}>
        <div>
          <h2>Contact</h2>
          <label>ACCOUNT NAME<input name="name" value={shopper.name} readOnly autoComplete="name" /></label>
          <div className="two"><label>MOBILE NUMBER<input name="phone" required inputMode="tel" autoComplete="tel" placeholder="98765 43210" /></label>
            <label>ACCOUNT EMAIL<input name="email" type="email" value={shopper.email} readOnly autoComplete="email" /></label></div>
          <h2>Delivery address</h2>
          <label>ADDRESS LINE 1<input name="line1" required minLength={3} maxLength={120} autoComplete="address-line1" /></label>
          <label>ADDRESS LINE 2 (OPTIONAL)<input name="line2" maxLength={120} autoComplete="address-line2" /></label>
          <div className="two"><label>CITY<input name="city" required maxLength={60} autoComplete="address-level2" /></label>
            <label>PIN CODE<input name="pincode" required inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} autoComplete="postal-code" /></label></div>
          <label>STATE<select name="state" required defaultValue="Tamil Nadu" autoComplete="address-level1">{STATES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="chk"><input type="checkbox" name="marketing" /> Send me order updates and offers on WhatsApp and email (optional). Order updates are always sent.</label>
          {testOrdersEnabled && <p className="ferr" role="status">Development only: you can place an unpaid test order. It won&apos;t be shipped or treated as paid.</p>}
          {!paymentsEnabled && !testOrdersEnabled && <p className="ferr" role="status">Online payments aren&apos;t switched on yet, so orders can&apos;t be placed right now.</p>}
          <p className="ferr" role="alert">{error}</p>
        </div>
        <aside className="order" aria-label="Order summary">
          <span className="eyebrow">Order summary</span>
          {quote.lines.map((l) => <div className="row" key={l.variantId}><span>{l.name} ({l.size}) ×{l.qty}</span><strong>{formatINR(l.lineTotalPaise)}</strong></div>)}
          <div className="row"><span>Subtotal</span><strong>{formatINR(quote.subtotalPaise)}</strong></div>
          {quote.discountPaise > 0 && <div className="row fr"><span>{quote.couponCode}</span><b>−{formatINR(quote.discountPaise)}</b></div>}
          <div className="row fr"><span>Shipping</span>{quote.shippingPaise ? <strong style={{ color: "#fff", fontWeight: 500 }}>{formatINR(quote.shippingPaise)}</strong> : <b>FREE</b>}</div>
          <div className="row tot"><span>TOTAL</span><span>{formatINR(quote.totalPaise)}</span></div>
          {paymentsEnabled && <button type="submit" className="checkout" disabled={busy}>{busy ? "Please wait…" : `Pay ${formatINR(quote.totalPaise)}`} <Arrow /></button>}
          {testOrdersEnabled && <button type="button" className="checkout" disabled={busy || !!pending.current} onClick={() => { testOrderRequested.current = true; formRef.current?.requestSubmit(); }}>{busy ? "Please wait…" : "Place unpaid test order"} <Arrow /></button>}
          {paymentsEnabled && <small>UPI, cards, netbanking and wallets via Razorpay. We never see your card details.</small>}
          {testOrdersEnabled && <small>No payment will be collected. Test orders remain unpaid and are cancelled after 30 minutes.</small>}
        </aside>
      </form>
    </div>
  );
}
