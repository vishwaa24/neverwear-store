import { z } from "zod";
import { db } from "./db";

export const homeSchema = z.object({
  announcement: z.array(z.string().max(80)).max(4),
  heroLine1: z.string().max(40), heroAccent: z.string().max(40), heroLine2: z.string().max(40),
  heroSub: z.string().max(120), heroPill: z.string().max(60), heroImage: z.string().max(500),
  campaignImage: z.string().max(500),
  ticker: z.array(z.string().max(40)).max(8),
  limitedDropLabel: z.string().max(80), // e.g. "Drop 08 opens 31 Oct, 6 PM IST"
  limitedDropAt: z.string().max(40), // ISO date; empty = hide countdown
  storyHeading: z.string().max(80), storyBody: z.string().max(400),
  estLine: z.string().max(60),
  supportEmail: z.string().max(120), supportPhone: z.string().max(30),
  community: z.array(z.object({ image: z.string().max(500), href: z.string().max(300) })).max(8),
});
export type HomeSettings = z.infer<typeof homeSchema>;

export const HOME_DEFAULTS: HomeSettings = {
  announcement: ["Free shipping above ₹1,499", "", "10% off your first order NW10"],
  heroLine1: "WEAR YOUR", heroAccent: "UNFILTERED", heroLine2: "SELF.",
  heroSub: "Not made to fit in. Made to stand out.", heroPill: "New drop / limited release", heroImage: "", campaignImage: "",
  ticker: ["NO RULES", "OWN YOUR CHAOS", "NEVER BLEND IN", "MADE FOR THE BOLD"],
  limitedDropLabel: "", limitedDropAt: "",
  storyHeading: "CLOTHES FOR THE UNFILTERED.", storyBody: "NEVER WEAR is a rebellion against the ordinary. Rooted in Indian youth culture and made for those who refuse to be put in a box.",
  estLine: "CHENNAI, INDIA",
  supportEmail: "support@example.com", supportPhone: "",
  community: [],
};

export async function getHome(): Promise<HomeSettings> {
  const row = await db.siteSetting.findUnique({ where: { key: "home" } });
  const parsed = homeSchema.partial().safeParse(row?.value ?? {});
  return { ...HOME_DEFAULTS, ...(parsed.success ? parsed.data : {}) } as HomeSettings;
}
