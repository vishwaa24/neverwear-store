"use client";
import { useMemo, useState } from "react";
import type { ProductDTO } from "@/lib/catalog";
import { inBucket, type PriceBucket } from "@/lib/shop";
import { ProductCard } from "./ProductCard";

const PRICES: [PriceBucket, string][] = [["lo", "Under ₹1,000"], ["mid", "₹1,000 to ₹1,500"], ["hi", "Above ₹1,500"]];

export function CatalogView({ products, title, eyebrow, blurb }: { products: ProductDTO[]; title: string; eyebrow: string; blurb: string }) {
  const [open, setOpen] = useState(false);
  const [colors, setColors] = useState<string[]>([]);
  const [price, setPrice] = useState<PriceBucket | "">("");
  const [sort, setSort] = useState("feat");
  const allColors = useMemo(() => { const m = new Map<string, string>(); products.forEach((p) => p.colors.forEach((c) => m.set(c.name, c.hex))); return [...m]; }, [products]);

  const list = useMemo(() => {
    let l = products.filter((p) => (!colors.length || p.colors.some((c) => colors.includes(c.name))) && (!price || inBucket(p.pricePaise, price)));
    if (sort === "lh") l = [...l].sort((a, b) => a.pricePaise - b.pricePaise);
    if (sort === "hl") l = [...l].sort((a, b) => b.pricePaise - a.pricePaise);
    if (sort === "new") l = [...l].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return l;
  }, [products, colors, price, sort]);
  const clear = () => { setColors([]); setPrice(""); setSort("feat"); };

  return (
    <div className="catalog">
      <section className="catalog-hero grain"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{blurb}</p><div className="ccount glass">{String(products.length).padStart(2, "0")} PRODUCTS</div></section>
      <section className="sec paper" style={{ paddingTop: 36, minHeight: "70vh" }}>
        <div className="toolbar">
          <span className="cnt">Showing {list.length} of {products.length}</span>
          <button type="button" className="tbtn" aria-expanded={open} aria-controls="fpanel" onClick={() => setOpen(!open)}>Filter <span aria-hidden="true">+</span></button>
          <label className="tsel"><span className="sr">Sort by</span>
            <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="feat">Sort by: Featured</option><option value="new">Newest</option><option value="lh">Price: low to high</option><option value="hl">Price: high to low</option>
            </select></label>
        </div>
        <div className={`fpanel${open ? " open" : ""}`} id="fpanel">
          <div><h4>Colour</h4><div className="fchips">{allColors.map(([n, hex]) => <button key={n} type="button" className="fchip" aria-pressed={colors.includes(n)} onClick={() => setColors((c) => (c.includes(n) ? c.filter((x) => x !== n) : [...c, n]))}><i style={{ background: hex }} />{n}</button>)}</div></div>
          <div><h4>Price</h4><div className="fchips">{PRICES.map(([k, t]) => <button key={k} type="button" className="fchip" aria-pressed={price === k} onClick={() => setPrice(price === k ? "" : k)}>{t}</button>)}</div></div>
          <button type="button" className="fclear" onClick={clear}>Clear all</button>
        </div>
        <div className="grid" aria-live="polite">
          {list.length ? list.map((p) => <ProductCard key={p.id} p={p} />) : <div className="empty"><b>Nothing matches yet</b>Try removing a filter to see more of the archive.<br /><button type="button" className="btn btn-main" onClick={clear}>Clear filters</button></div>}
        </div>
      </section>
    </div>
  );
}
