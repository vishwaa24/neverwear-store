import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CatalogView } from "@/components/CatalogView";
import { listProducts } from "@/lib/catalog";
import { db } from "@/lib/db";
import { CATD, VIBES } from "@/lib/shop";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ vibe?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params; const d = CATD[slug];
  return { title: d?.t ?? "Collection" };
}

export default async function Collection({ params, searchParams }: Props) {
  const { slug } = await params; const { vibe } = await searchParams;
  const def = CATD[slug]; if (!def) return notFound();
  const where = slug === "collections" ? {} : slug === "limited" ? { limited: true } : slug === "tees" ? { type: "tee" } : { collection: { slug } };
  const v = VIBES.find((x) => x.k === vibe);
  const products = await listProducts({ ...where, ...(v ? { vibe: v.k } : {}) }, 200);
  void db;
  return <CatalogView products={products} title={v ? v.t.toUpperCase() : def.t} eyebrow={v ? "Shop by vibe" : def.e} blurb={v ? "Everything in this mood, filtered from the full archive." : def.c} />;
}
