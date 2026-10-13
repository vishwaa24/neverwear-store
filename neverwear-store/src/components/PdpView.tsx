"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { ProductDTO } from "@/lib/catalog";
import { discountPercent, formatINR, FLAT_SHIPPING_PAISE, FREE_SHIPPING_THRESHOLD_PAISE } from "@/lib/money";
import { sizesFor, tagOf } from "@/lib/shop";
import { Art } from "./Art";
import { Photo } from "./Photo";
import { BagI, HeartSolid } from "./icons";
import { ProductCard } from "./ProductCard";
import { useShop } from "./Providers";

export function PdpView({ p, related }: { p: ProductDTO; related: ProductDTO[] }) {
  const { add, toast, wish, toggleWish, setLayer } = useShop();
  const [ci, setCi] = useState(0);
  const [size, setSize] = useState("");
  const [qty, setQty] = useState(1);
  const [err, setErr] = useState("");
  const [pin, setPin] = useState(""); const [pinMsg, setPinMsg] = useState(""); const [pinBad, setPinBad] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({ desc: true });
  const color = p.colors[ci] ?? p.colors[0];
  const sizes = sizesFor(p.type);
  const variantFor = (s: string) => p.variants.find((v) => v.color === color.name && v.size === s);
  const liked = wish.includes(p.id);
  const tag = tagOf(p.badge, p.pricePaise, p.mrpPaise);
  const d = discountPercent(p.pricePaise, p.mrpPaise);
  const upcoming = !!p.launchAt && new Date(p.launchAt) > new Date();
  const photos = useMemo(() => { const own = p.images.filter((i) => i.color === color.name); return own.length ? own : p.images; }, [p.images, color.name]);
  const art = { type: p.type, artKey: p.artKey, backLines: p.backLines, colors: p.colors };

  function addToBag() {
    if (!size) { setErr("Select a size to add this to your bag."); document.querySelector(".sizegrid")?.scrollIntoView({ block: "center" }); return; }
    const v = variantFor(size);
    if (!v || v.stock <= 0) { setErr("That size is sold out in this colour."); return; }
    add(v.id, qty); setLayer("drawer"); toast(`Added to your bag — ${p.name} (${size})`);
  }
  async function checkPin(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[1-9][0-9]{5}$/.test(pin.trim())) { setPinBad(true); setPinMsg("Enter a valid 6-digit PIN code."); return; }
    const r = await fetch(`/api/serviceability?pincode=${pin.trim()}`).then((x) => x.json()).catch(() => null);
    setPinBad(!r?.ok); setPinMsg(r?.message ?? "Couldn't check right now. Try again.");
  }
  const det = (k: string, t: string, body: React.ReactNode) => (
    <details open={!!open[k]} onToggle={(e) => setOpen((o) => ({ ...o, [k]: (e.currentTarget as HTMLDetailsElement).open }))}><summary>{t}</summary>{body}</details>
  );

  return (
    <div className="pdp paper">
      <section className="pmain">
        <div className="pgal">
          {photos.length ? photos.slice(0, 4).map((im, i) => (
            <div className="gp" key={im.url}>{i < 2 && <Art p={art} ci={ci} view={i === 0 ? "front" : "back"} />}<Photo src={im.url} alt={im.alt} w={1200} eager={i === 0} />{i === 0 && tag && <span className="tag glass">{tag}</span>}</div>
          )) : (
            <>
              <div className="gp"><Art p={art} ci={ci} view="front" />{tag && <span className="tag glass">{tag}</span>}<span className="glab glass">FRONT VIEW</span></div>
              <div className="gp"><Art p={art} ci={ci} view="back" /><span className="glab glass">BACK VIEW</span></div>
            </>
          )}
        </div>
        <div className="pinfo">
          <span className="eyebrow">{tag || "NEW"} / NEVER WEAR</span>
          <div className="ptr"><h1>{p.name}</h1>
            <button type="button" className="pheart" aria-pressed={liked} aria-label={`${liked ? "Remove from" : "Add to"} wishlist`} onClick={() => toggleWish(p.id)}><HeartSolid /></button></div>
          <div className="pprice"><strong>{formatINR(p.pricePaise)}</strong>{d > 0 && <><s>{formatINR(p.mrpPaise)}</s><em>{d}% off</em></>}<span>INCL. OF ALL TAXES</span></div>
          <div className="pdiv" />
          <div className="selh"><strong>COLOUR</strong><span>{color.name}</span></div>
          <div className="pcols" role="group" aria-label="Colour">{p.colors.map((c, i) => <button key={c.name} type="button" className="sw" style={{ background: c.hex }} aria-label={c.name} aria-pressed={i === ci} onClick={() => { setCi(i); setSize(""); }} />)}</div>
          <div className="selh"><strong>SELECT SIZE</strong>{p.type === "tote" ? <span>One size</span> : p.sizeChart && <button type="button" onClick={() => setOpen((o) => ({ ...o, size: true }))}>Size guide</button>}</div>
          <div className="sizegrid" style={{ ["--n" as string]: sizes.length }} role="group" aria-label="Size">
            {sizes.map((s) => { const v = variantFor(s); const out = !v || v.stock <= 0;
              return <button key={s} type="button" className="size" disabled={out} style={out ? { textDecoration: "line-through", opacity: 0.4 } : undefined} aria-pressed={size === s} onClick={() => { setSize(s); setErr(""); }}>{s}</button>; })}
          </div>
          <p className="perr" role="alert">{err}</p>
          <div className="prow">
            {upcoming ? <Link className="addbag" href="/#newsletter">Notify me at launch</Link> : (
              <>
                <div className="stepper" role="group" aria-label="Quantity"><button type="button" aria-label="Decrease quantity" onClick={() => setQty(Math.max(1, qty - 1))}>−</button><output>{qty}</output><button type="button" aria-label="Increase quantity" onClick={() => setQty(Math.min(10, qty + 1))}>+</button></div>
                <button type="button" className="addbag" onClick={addToBag}>Add to bag <BagI /></button>
              </>
            )}
          </div>
          <div className="dcheck"><label htmlFor="pinIn">DELIVERY CHECK</label>
            <form className="pin" onSubmit={checkPin} noValidate><input id="pinIn" inputMode="numeric" maxLength={6} placeholder="Enter PIN code" value={pin} onChange={(e) => setPin(e.target.value)} autoComplete="postal-code" /><button type="submit">Check</button></form>
            <p className={`pinmsg${pinBad ? " bad" : ""}`} role="status">{pinMsg}</p></div>
          <div className="pdet">
            {det("desc", "Description", <p>{p.description ?? "Heavyweight, made in small runs."}</p>)}
            {det("fit", "Fit & fabric", <p>{[p.fit, p.fabric, p.careNotes].filter(Boolean).join(" ")}</p>)}
            {p.sizeChart && det("size", "Size guide", <div className="tbl"><table><thead><tr><th>Size</th><th>Chest (in)</th><th>Length (in)</th><th>Sleeve (in)</th></tr></thead><tbody>{p.sizeChart.map((r) => <tr key={r.size}><td>{r.size}</td><td>{r.chest}</td><td>{r.length}</td><td>{r.sleeve}</td></tr>)}</tbody></table></div>)}
            {det("ship", "Shipping & returns", <p>Free shipping above {formatINR(FREE_SHIPPING_THRESHOLD_PAISE)}, otherwise {formatINR(FLAT_SHIPPING_PAISE)}. Easy returns and exchanges within 30 days of delivery. <Link href="/policies/returns" style={{ textDecoration: "underline" }}>Read the policy</Link>.</p>)}
            {det("rev", "Reviews", <p>Reviews from verified buyers will appear here.</p>)}
          </div>
        </div>
      </section>
      {related.length > 0 && <section className="prel"><div className="shead"><div><span className="eyebrow">Complete your look</span><h2 className="h2">YOU MAY ALSO LIKE</h2></div></div><div className="grid3x">{related.map((r) => <ProductCard key={r.id} p={r} />)}</div></section>}
      <div className="mpurchase"><div><span>{p.name}</span><strong>{formatINR(p.pricePaise)}</strong></div>{upcoming ? <Link href="/#newsletter">Notify me</Link> : <button type="button" onClick={addToBag}>Add to bag</button>}</div>
    </div>
  );
}
