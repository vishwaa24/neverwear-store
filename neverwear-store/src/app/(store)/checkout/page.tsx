import type { Metadata } from "next";
import { CheckoutForm } from "@/components/CheckoutForm";
import { razorpayConfigured } from "@/lib/env";
import { developmentOrdersEnabled } from "@/lib/checkout-mode";
import { currentShopper } from "@/lib/shopper-auth";
import { redirect } from "next/navigation";
export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export default async function Page() {
  const shopper = await currentShopper();
  if (!shopper) redirect("/login?next=%2Fcheckout&reason=checkout");
  const paymentsEnabled = razorpayConfigured();
  const testOrdersEnabled = developmentOrdersEnabled(process.env.NODE_ENV);
  return <CheckoutForm paymentsEnabled={paymentsEnabled} testOrdersEnabled={testOrdersEnabled} shopper={{ name: shopper.name, email: shopper.email }} />;
}
