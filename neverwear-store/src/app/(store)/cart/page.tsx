import type { Metadata } from "next";
import { CartPage } from "@/components/CartPage";
export const metadata: Metadata = { title: "Your bag" };
export default function Page() { return <CartPage />; }
