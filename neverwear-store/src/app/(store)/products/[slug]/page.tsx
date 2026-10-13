import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PdpView } from "@/components/PdpView";
import { getProductBySlug, listProducts } from "@/lib/catalog";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug);
  if (!p) return {};
  return { title: p.name, description: p.description?.slice(0, 155), openGraph: p.images[0] ? { images: [p.images[0].url] } : undefined };
}

export default async function ProductPage({ params }: Props) {
  const p = await getProductBySlug((await params).slug);
  if (!p) return notFound();
  const pool = await listProducts({ id: { not: p.id }, limited: false }, 12);
  const related = pool.sort((a, b) => Number(b.type === p.type) - Number(a.type === p.type) || Number(b.vibe === p.vibe) - Number(a.vibe === p.vibe)).slice(0, 3);
  const ld = { "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.description ?? undefined, image: p.images.map((i) => i.url),
    offers: { "@type": "Offer", priceCurrency: "INR", price: (p.pricePaise / 100).toFixed(2), availability: p.variants.some((v) => v.stock > 0) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock" } };
  return (<>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    <PdpView p={p} related={related} />
  </>);
}
