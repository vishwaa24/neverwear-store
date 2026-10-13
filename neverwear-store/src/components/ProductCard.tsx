"use client";
import Link from "next/link";
import { useState } from "react";
import type { ProductDTO } from "@/lib/catalog";
import { discountPercent, formatINR } from "@/lib/money";
import { sizesFor, tagOf } from "@/lib/shop";
import { Art } from "./Art";
import { Photo } from "./Photo";
import { HeartSolid } from "./icons";
import { useShop } from "./Providers";

export function ProductCard({ p }: { p: ProductDTO }) {
  const { add, toast, wish, toggleWish, setLayer } = useShop();
  const [ci, setCi] = useState(0);
  const [open, setOpen] = useState(false);
  const color = p.colors[ci] ?? p.colors[0];
  const liked = wish.includes(p.id);
  const tag = tagOf(p.badge, p.pricePaise, p.mrpPaise);
  const d = discountPercent(p.pricePaise, p.mrpPaise);
  const upcoming = !!p.launchAt && new Date(p.launchAt) > new Date();
  const photo = p.images.find((i) => i.color === color?.name) ?? p.images[0];

  const quickAdd = (size: string) => {
    const v = p.variants.find((x) => x.color === color.name && x.size === size);
    if (!v || v.stock <= 0) return toast("That size is sold out in this colour");
    add(v.id, 1); setOpen(false); setLayer("drawer"); toast(`Added to your bag — ${p.name} (${size})`);
  };

  return (
    <article className="card">
      <div className="media">
        <Art p={p} ci={ci} view="front" className="art front" /><Art p={p} ci={ci} view="back" className="art back" />
        {photo && <Photo src={photo.url} alt={photo.alt} />}
        <Link className="mlink" href={`/products/${p.slug}`} aria-label={`View ${p.name}`} />
        {tag && <span className="tag glass">{tag}</span>}
        <button type="button" className="heart glass" aria-label={`${liked ? "Remove from" : "Add to"} wishlist: ${p.name}`} aria-pressed={liked} onClick={() => toggleWish(p.id)}><HeartSolid /></button>
        {upcoming ? (
          <div className="qa"><Link className="qa-btn" href={`/products/${p.slug}`}>Notify me <span>+</span></Link></div>
        ) : (
          <div className={`qa${open ? " open" : ""}`}>
            <button type="button" className="qa-btn" onClick={() => setOpen(true)}>Quick add <span>+</span></button>
            <div className="qa-sizes" role="group" aria-label={`Choose a size for ${p.name}`}>
              {sizesFor(p.type).map((s) => {
                const v = p.variants.find((x) => x.color === color?.name && x.size === s);
                return <button key={s} type="button" disabled={!v || v.stock <= 0} onClick={() => quickAdd(s)}>{s}</button>;
              })}
            </div>
          </div>
        )}
      </div>
      <div className="cinfo">
        <h3><Link href={`/products/${p.slug}`}>{p.name}</Link></h3>
        <div className="price"><strong>{formatINR(p.pricePaise)}</strong>{p.mrpPaise > 0 && d > 0 && (<><s>{formatINR(p.mrpPaise)}</s><em>{d}% off</em></>)}</div>
        <div className="cmeta">
          {p.colors.length > 1 ? (
            <div className="sws" role="group" aria-label="Colour">
              {p.colors.map((c, i) => <button key={c.name} type="button" className="sw" style={{ background: c.hex }} aria-label={c.name} aria-pressed={i === ci} onClick={() => setCi(i)} />)}
            </div>
          ) : <span className="rate">{p.colors[0]?.name}</span>}
        </div>
      </div>
    </article>
  );
}
