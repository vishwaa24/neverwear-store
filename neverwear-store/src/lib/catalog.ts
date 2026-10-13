import type { Prisma } from "@prisma/client";
import { db } from "./db";

export type ColorDTO = { name: string; hex: string; ink: string };
export type VariantDTO = { id: string; color: string; size: string; stock: number; pricePaise: number; comparePaise: number | null };
export type ProductDTO = {
  id: string; slug: string; name: string; type: string; cat: string | null; vibe: string | null; badge: string | null;
  artKey: string; backLines: string[]; limited: boolean; launchAt: string | null;
  colors: ColorDTO[]; variants: VariantDTO[]; pricePaise: number; mrpPaise: number;
  images: { url: string; alt: string; color: string | null }[];
  sizeChart: { size: string; chest: number; length: number; sleeve: number }[] | null;
  description: string | null; fit: string | null; fabric: string | null; careNotes: string | null; createdAt: string;
};

const include = {
  collection: { select: { slug: true } },
  images: { orderBy: { position: "asc" } },
  variants: { where: { active: true }, orderBy: [{ colorPos: "asc" }, { id: "asc" }] },
} satisfies Prisma.ProductInclude;
type Row = Prisma.ProductGetPayload<{ include: typeof include }>;

export function toDTO(p: Row): ProductDTO {
  const colors: ColorDTO[] = [];
  for (const v of p.variants) if (!colors.some((c) => c.name === v.color)) colors.push({ name: v.color, hex: v.colorHex, ink: v.inkHex });
  const cheapest = [...p.variants].sort((a, b) => a.pricePaise - b.pricePaise)[0];
  return {
    id: p.id, slug: p.slug, name: p.name, type: p.type, cat: p.collection?.slug ?? null, vibe: p.vibe, badge: p.badge,
    artKey: p.artKey, backLines: p.backLines, limited: p.limited, launchAt: p.launchAt?.toISOString() ?? null,
    colors, variants: p.variants.map((v) => ({ id: v.id, color: v.color, size: v.size, stock: v.stock, pricePaise: v.pricePaise, comparePaise: v.comparePaise })),
    pricePaise: cheapest?.pricePaise ?? 0, mrpPaise: cheapest?.comparePaise ?? 0,
    images: p.images.map((i) => ({ url: i.url, alt: i.alt, color: i.color })),
    sizeChart: Array.isArray(p.sizeChart) ? (p.sizeChart as ProductDTO["sizeChart"]) : null,
    description: p.description, fit: p.fit, fabric: p.fabric, careNotes: p.careNotes, createdAt: p.createdAt.toISOString(),
  };
}

const base: Prisma.ProductWhereInput = { active: true, variants: { some: { active: true } } };

export async function listProducts(where: Prisma.ProductWhereInput = {}, take = 100): Promise<ProductDTO[]> {
  const rows = await db.product.findMany({ where: { ...base, ...where }, include, orderBy: [{ featured: "desc" }, { createdAt: "desc" }], take });
  return rows.map(toDTO);
}
export async function getProductBySlug(slug: string): Promise<ProductDTO | null> {
  const r = await db.product.findFirst({ where: { ...base, slug }, include });
  return r ? toDTO(r) : null;
}
export async function getProductsByIds(ids: string[]): Promise<ProductDTO[]> {
  return listProducts({ id: { in: ids.slice(0, 50) } }, 50);
}
export async function searchProducts(q: string): Promise<ProductDTO[]> {
  const words = q.trim().split(/\s+/).filter(Boolean).slice(0, 5);
  if (!words.length) return [];
  return listProducts({ AND: words.map((w) => ({ OR: [
    { name: { contains: w, mode: "insensitive" } }, { type: { contains: w, mode: "insensitive" } },
    { vibe: { contains: w, mode: "insensitive" } }, { collection: { name: { contains: w, mode: "insensitive" } } },
  ] })) }, 8);
}
