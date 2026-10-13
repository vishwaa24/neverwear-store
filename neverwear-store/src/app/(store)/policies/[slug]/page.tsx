import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getHome } from "@/lib/settings";

// STARTER TEXT. Have a lawyer review all of these before launch; Razorpay and the DPDP Act both expect accurate policies.
const P: Record<string, { t: string; body: (c: { email: string; phone: string }) => string[] }> = {
  shipping: { t: "Shipping policy", body: () => ["We ship across India through Shiprocket courier partners.", "Shipping is free on orders of ₹1,499 and above after discounts; below that a flat ₹79 applies.", "Orders are packed within 1–2 business days. Typical delivery is 3–7 business days depending on your PIN code. You'll get tracking updates on WhatsApp and email.", "We currently accept prepaid orders only (UPI, cards, netbanking, wallets)."] },
  returns: { t: "Returns & refunds", body: (c) => ["You can return or exchange unworn, unwashed items with tags within 30 days of delivery.", `To start a return, email ${c.email} with your order number and the reason.`, "Once the item reaches us and passes a quick check, refunds go to the original payment method within 5–7 business days.", "Limited-run (“Never Again”) items are eligible for exchange of size only, subject to stock."] },
  privacy: { t: "Privacy policy", body: (c) => ["We collect your name, mobile number, email and delivery address to process and deliver your orders, and to send order updates.", "Payments are handled by Razorpay. We never see or store your card details.", "We share data only with service providers needed to fulfil your order (payment, courier, messaging). We don't sell your data.", "We send marketing messages only if you opt in, and you can withdraw consent any time.", `You can ask us to access, correct or delete your data at ${c.email}.`] },
  terms: { t: "Terms of service", body: () => ["By placing an order you agree to these terms.", "Prices are in INR and include applicable taxes. We may cancel orders affected by pricing or stock errors and will refund any payment in full.", "Product images are illustrative; colours may vary slightly by screen.", "These terms are governed by the laws of India. Disputes are subject to the courts at Chennai, Tamil Nadu."] },
  contact: { t: "Contact us", body: (c) => [`Email: ${c.email}`, c.phone ? `WhatsApp / phone: ${c.phone}` : "", "We reply within 1 business day."].filter(Boolean) },
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> { return { title: P[(await params).slug]?.t }; }

export default async function Policy({ params }: { params: Promise<{ slug: string }> }) {
  const p = P[(await params).slug]; if (!p) return notFound();
  const h = await getHome();
  return (
    <div className="upage paper"><div className="uhead"><span className="eyebrow">NEVER WEAR</span><h1>{p.t}</h1></div>
      <div style={{ maxWidth: 720, display: "grid", gap: 18, lineHeight: 1.7 }}>{p.body({ email: h.supportEmail, phone: h.supportPhone }).map((t, i) => <p key={i}>{t}</p>)}</div></div>
  );
}
