"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ProductDTO } from "@/lib/catalog";
import { Arrow, HeartI } from "./icons";
import { ProductCard } from "./ProductCard";
import { useShop } from "./Providers";

export function WishPage() {
  const { wish } = useShop();
  const [items, setItems] = useState<ProductDTO[] | null>(null);
  useEffect(() => {
    if (!wish.length) { setItems([]); return; }
    fetch(`/api/products?ids=${wish.join(",")}`).then((r) => r.json()).then((d) => setItems(d.products)).catch(() => setItems([]));
  }, [wish]);
  const list = (items ?? []).filter((p) => wish.includes(p.id));
  return (
    <div className="upage paper">
      <div className="uhead"><span className="eyebrow">Saved for later</span><h1>YOUR WISHLIST</h1><p>{list.length} {list.length === 1 ? "PIECE" : "PIECES"}</p></div>
      {list.length ? <div className="grid">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div> : items && (
        <div className="empty2"><HeartI width={42} height={42} strokeWidth={1.4} /><h2>Nothing saved yet</h2><p>Tap the heart on anything you want to come back to.</p><Link className="btn btn-main" href="/collections/collections">Explore collection <Arrow /></Link></div>
      )}
    </div>
  );
}
