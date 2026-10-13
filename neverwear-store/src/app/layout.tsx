import type { Metadata, Viewport } from "next";
import { DM_Mono, Inter, Noto_Sans_Tamil } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const mono = DM_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono", display: "swap" });
const tamil = Noto_Sans_Tamil({ subsets: ["tamil"], weight: ["800"], variable: "--font-tamil", display: "swap" });

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: "NEVER WEAR | Wear your unfiltered self", template: "%s | NEVER WEAR" },
  description: "NEVER WEAR is Indian streetwear for the unfiltered generation. Oversized tees, graphic tees, hoodies and limited drops.",
  openGraph: { siteName: "NEVER WEAR", type: "website", locale: "en_IN" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "dark" };

export default function Root({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className={`${inter.variable} ${mono.variable} ${tamil.variable}`}>
      <body>{children}</body>
    </html>
  );
}
