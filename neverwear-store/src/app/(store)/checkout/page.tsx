import type { Metadata } from "next";
import { CheckoutForm } from "@/components/CheckoutForm";
import { razorpayConfigured } from "@/lib/env";
export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export default function Page() { return <CheckoutForm paymentsEnabled={razorpayConfigured()} />; }
