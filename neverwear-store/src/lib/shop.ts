import { discountPercent } from "./money.ts";

export const SIZES = ["XS", "S", "M", "L", "XL", "XXL"] as const;
export const sizesFor = (type: string): string[] => (type === "tote" ? ["One size"] : [...SIZES]);

/** "SALE" badge shows the REAL discount computed from prices, never a typed number. */
export function tagOf(badge: string | null, pricePaise: number, mrpPaise: number): string {
  if (badge === "SALE") {
    const d = discountPercent(pricePaise, mrpPaise);
    return d > 0 ? `${d}% OFF` : "";
  }
  return badge ?? "";
}

export type PriceBucket = "lo" | "mid" | "hi";
export function inBucket(pricePaise: number, b: PriceBucket): boolean {
  return b === "lo" ? pricePaise < 100000 : b === "mid" ? pricePaise >= 100000 && pricePaise <= 150000 : pricePaise > 150000;
}

export const VIBES = [
  { k: "dark", t: "Dark Academia", bg: "linear-gradient(160deg,#1d2923,#090c0a)" },
  { k: "minimal", t: "Minimal Streetwear", bg: "linear-gradient(160deg,#242424,#090909)" },
  { k: "anime", t: "Anime & Pop Culture", bg: "linear-gradient(160deg,#16262f,#070b0e)" },
  { k: "tamil", t: "Tamil Culture", bg: "linear-gradient(160deg,#2c1117,#0b0406)" },
  { k: "essentials", t: "Everyday Essentials", bg: "linear-gradient(160deg,#242419,#0a0a07)" },
] as const;

export type CatDef = { t: string; e: string; c: string };
export const CATD: Record<string, CatDef> = {
  collections: { t: "ALL COLLECTION", e: "The complete archive", c: "Every NEVER WEAR piece, together in one unfiltered collection." },
  limited: { t: "NEVER AGAIN", e: "Limited to 150", c: "Numbered runs in heavyweight cotton. Once they are gone, they are never back." },
  tees: { t: "T-SHIRTS", e: "Heavyweight cotton", c: "Oversized, graphic and minimal. Every tee in the archive." },
  oversized: { t: "OVERSIZED", e: "The signature fit", c: "Relaxed silhouettes. Heavyweight cotton. Built to take up space." },
  graphic: { t: "GRAPHIC TEES", e: "Loud on purpose", c: "Prints that speak before you do. Small runs, sharp ink." },
  minimal: { t: "MINIMAL TEES", e: "Quiet, not boring", c: "Clean cuts and small marks for everyday wear." },
  hoodies: { t: "HOODIES", e: "Layer up / stay out", c: "Premium layers engineered for late nights and colder streets." },
  accessories: { t: "ACCESSORIES", e: "Carry it loud", c: "Totes and add-ons that finish the fit." },
};

export const STATES = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman and Nicobar Islands","Chandigarh","Dadra and Nagar Haveli and Daman and Diu","Delhi","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry"];
