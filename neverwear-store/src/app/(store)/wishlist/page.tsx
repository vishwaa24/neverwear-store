import type { Metadata } from "next";
import { WishPage } from "@/components/WishPage";
export const metadata: Metadata = { title: "Wishlist" };
export default function Page() { return <WishPage />; }
