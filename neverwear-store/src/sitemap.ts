import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { CATD } from "@/lib/shop";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const products = await db.product.findMany({ where: { active: true }, select: { slug: true, updatedAt: true } });
  return [{ url: site }, ...Object.keys(CATD).map((k) => ({ url: `${site}/collections/${k}` })), ...["shipping", "returns", "privacy", "terms", "contact"].map((s) => ({ url: `${site}/policies/${s}` })),
    ...products.map((p) => ({ url: `${site}/products/${p.slug}`, lastModified: p.updatedAt }))];
}
