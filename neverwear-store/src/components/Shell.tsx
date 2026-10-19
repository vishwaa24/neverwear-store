"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ProductDTO } from "@/lib/catalog";
import { FREE_SHIPPING_THRESHOLD_PAISE, formatINR } from "@/lib/money";
import { Art } from "./Art";
import { Photo } from "./Photo";
import { CouponForm } from "./CouponForm";
import { Arrow, BagI, CloseI, GridI, HeartI, HomeI, MenuI, SearchI, UserI } from "./icons";
import { useShop } from "./Providers";

export function Shell({ children, announcement, estLine }: { children: ReactNode; announcement: string[]; estLine: string }) {
  const { layer, setLayer, count, wish, quote, setQty, remove, toastMsg, toastShow } = useShop();
  const path = usePathname(); const router = useRouter();
  const [showAnnounce, setShowAnnounce] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [q, setQ] = useState(""); const [results, setResults] = useState<ProductDTO[] | null>(null);
  const searchSeq = useRef(0);

  useEffect(() => { const on = () => setScrolled(window.scrollY > 40); on(); window.addEventListener("scroll", on, { passive: true }); return () => window.removeEventListener("scroll", on); }, []);
  useEffect(() => setLayer(null), [path, setLayer]);

  // Layer accessibility: lock scroll, move focus in, trap Tab, close on Escape, restore focus on close.
  useEffect(() => {
    if (!layer) return;
    const el = document.getElementById(`L-${layer}`); if (!el) return;
    const opener = document.activeElement as HTMLElement | null;
    document.documentElement.style.overflow = "hidden";
    const t = setTimeout(() => (layer === "search" ? el.querySelector<HTMLElement>("input") : el.querySelector<HTMLElement>(".close"))?.focus({ preventScroll: true }), 80);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); setLayer(null); }
      if (e.key === "Tab") {
        const f = [...el.querySelectorAll<HTMLElement>("button,input,a[href]")].filter((x) => x.offsetParent !== null && !(x as HTMLButtonElement).disabled);
        if (!f.length) return; const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => { clearTimeout(t); document.removeEventListener("keydown", onKey); document.documentElement.style.overflow = ""; opener?.focus?.({ preventScroll: true }); };
  }, [layer, setLayer]);

  useEffect(() => {
    const term = q.trim(); if (!term) { setResults(null); return; }
    const seq = ++searchSeq.current;
    const t = setTimeout(() => fetch(`/api/search?q=${encodeURIComponent(term)}`).then((r) => r.json()).then((d) => { if (seq === searchSeq.current) setResults(d.products ?? []); }).catch(() => {}), 200);
    return () => clearTimeout(t);
  }, [q]);

  const open = (l: string) => (layer === l ? " open" : "");
  const on = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const x = (n: number) => String(n).padStart(2, "0");
  const subAfterDiscount = quote ? quote.totalPaise - quote.shippingPaise : 0;
  const pct = Math.min(100, Math.round((subAfterDiscount / FREE_SHIPPING_THRESHOLD_PAISE) * 100));

  return (
    <>
      {showAnnounce && announcement.some(Boolean) && (
        <div className="announce">
          {announcement.filter(Boolean).map((a, i) => <span key={i} className={i === 1 ? "mid" : undefined}>{a}</span>)}
          <button type="button" aria-label="Dismiss announcement" onClick={() => setShowAnnounce(false)}>&times;</button>
        </div>
      )}
      <header className={`header${scrolled ? " scrolled" : ""}`}>
        <div className="hbar">
          <button type="button" className="circ burger" aria-label="Open menu" onClick={() => setLayer("menu")}><MenuI /></button>
          <Link className="logo" href="/" aria-label="NEVER WEAR home">NEVER WEAR</Link>
          <nav className="dnav" aria-label="Main navigation">
            <Link href="/collections/oversized" aria-current={on("/collections/oversized") ? "page" : undefined}>Oversized</Link>
            <Link href="/collections/hoodies" aria-current={on("/collections/hoodies") ? "page" : undefined}>Hoodies</Link>
            <Link href="/collections/collections" aria-current={on("/collections/collections") ? "page" : undefined}>Collections</Link>
            <Link href="/login">Sign in</Link>
          </nav>
          <div className="hact">
            <button type="button" className="srch" aria-label="Search" onClick={() => setLayer("search")}><SearchI width={18} height={18} /><span>Search</span></button>
            <Link className="circ hide-sm" href="/login" aria-label="Sign in or create an account"><UserI /></Link>
            <Link className="circ hide-sm" href="/wishlist" aria-label="Wishlist"><HeartI fill={wish.length ? "currentColor" : "none"} />{wish.length > 0 && <span className="badge">{wish.length}</span>}</Link>
            <button type="button" className="circ" aria-label="Shopping bag" onClick={() => setLayer("drawer")}><BagI />{count > 0 && <span className="badge">{count}</span>}</button>
          </div>
        </div>
      </header>

      <main id="app">{children}</main>

      <footer>
        <div className="ftop">
          <div className="fbrand"><Link className="logo" href="/">NEVER WEAR</Link><p>INDIAN STREETWEAR FOR<br />THE UNFILTERED GENERATION.</p></div>
          <div className="flinks">
            <div><strong>NEED HELP</strong><Link href="/policies/contact">Contact Us</Link><Link href="/login">Sign in</Link><Link href="/track">Track Order</Link><Link href="/policies/returns">Returns &amp; Refunds</Link><Link href="/policies/shipping">Shipping</Link><Link href="/policies/privacy">Privacy Policy</Link><Link href="/policies/terms">Terms of Service</Link></div>
            <div><strong>SHOP</strong><Link href="/collections/oversized">Oversized</Link><Link href="/collections/graphic">Graphic tees</Link><Link href="/collections/hoodies">Hoodies</Link><Link href="/collections/accessories">Accessories</Link><Link href="/collections/collections">All collection</Link></div>
          </div>
        </div>
        <div className="fbot"><span>© {new Date().getFullYear()} NEVER WEAR</span><span>Made with intent in India</span><span>{estLine}</span></div>
        <div className="fword" aria-hidden="true">NEVER WEAR</div>
      </footer>

      <nav className="bottom glass" aria-label="Mobile navigation">
        <Link href="/" className={on("/") ? "on" : ""}><HomeI />Home</Link>
        <Link href="/collections/collections" className={path.startsWith("/collections") || path.startsWith("/products") ? "on" : ""}><GridI />Shop</Link>
        <Link href="/track" className={on("/track") ? "on" : ""}><UserI />Orders</Link>
        <Link href="/wishlist" className={on("/wishlist") ? "on" : ""}><HeartI />Wishlist{wish.length > 0 && <span className="badge">{wish.length}</span>}</Link>
        <button type="button" onClick={() => setLayer("drawer")}><BagI />Bag{count > 0 && <span className="badge">{count}</span>}</button>
      </nav>

      {/* menu */}
      <div className={`layer menu${open("menu")}`} id="L-menu" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="scrim" onClick={() => setLayer(null)} />
        <div className="panel">
          <div className="dhead"><Link className="logo" href="/">NEVER WEAR</Link><button type="button" className="close" aria-label="Close menu" onClick={() => setLayer(null)}><CloseI /></button></div>
          <nav aria-label="Menu">
            <Link href="/collections/oversized"><span>01</span>Oversized<i /></Link><Link href="/collections/hoodies"><span>02</span>Hoodies<i /></Link><Link href="/collections/collections"><span>03</span>Collections<i /></Link>
            <Link href="/login"><span>04</span>Sign in / Account<i /></Link>
          </nav>
          <p className="mnote">NEVER WEAR<br />{estLine}</p>
        </div>
      </div>

      {/* search */}
      <div className={`layer search${open("search")}`} id="L-search" role="dialog" aria-modal="true" aria-label="Search">
        <button type="button" className="close sclose" aria-label="Close search" onClick={() => setLayer(null)}><CloseI /></button>
        <div className="sinner">
          <span className="eyebrow">Find your next favourite</span>
          <div className="sfield"><SearchI width={30} height={30} strokeWidth={1.5} /><input id="q" type="search" placeholder="Search tees, drops, collections" autoComplete="off" aria-label="Search products" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="sugg"><span>Popular:</span>{["Oversized", "Graphic", "Anime", "Hoodie", "Tamil"].map((s) => <button key={s} type="button" onClick={() => setQ(s)}>{s}</button>)}</div>
          <div aria-live="polite">
            {results && (results.length ? (
              <><p className="eyebrow" style={{ marginTop: 40, marginBottom: 0 }}>{results.length} {results.length === 1 ? "result" : "results"}</p>
                <div className="sres">{results.map((p) => (
                  <Link key={p.id} href={`/products/${p.slug}`}><span className="th"><Art p={p} />{p.images[0] && <Photo src={p.images[0].url} w={300} />}</span><b>{p.name}</b><span>{formatINR(p.pricePaise)}</span></Link>
                ))}</div></>
            ) : <p className="snone">No matches for “{q.replace(/[<>&"]/g, "")}”. Try oversized, hoodie or tamil.</p>)}
          </div>
        </div>
      </div>

      {/* bag drawer */}
      <div className={`layer drawer${open("drawer")}`} id="L-drawer" role="dialog" aria-modal="true" aria-label="Your bag">
        <div className="scrim" onClick={() => setLayer(null)} />
        <div className="panel">
          <div className="dhead">
            <div><span className="eyebrow" style={{ margin: "0 0 4px" }}>Your bag</span><strong style={{ font: "500 11px var(--mono)", color: "var(--mut)" }}>{count} {count === 1 ? "ITEM" : "ITEMS"}</strong></div>
            <button type="button" className="close" aria-label="Close" onClick={() => setLayer(null)}><CloseI /></button>
          </div>
          <div className="dbody" role="tabpanel">
            {!quote?.lines.length ? (
              <div className="dempty"><BagI width={38} height={38} strokeWidth={1.4} /><b style={{ marginTop: 18 }}>Your bag is empty</b>Add a tee or hoodie and it will show up here.<br /><Link className="btn btn-lime" href="/collections/collections">Start shopping</Link></div>
            ) : quote.lines.map((l) => (
              <div className="line" key={l.variantId}>
                <Link className="th" href={`/products/${l.slug}`} aria-label={`View ${l.name}`}><Art p={{ type: l.type, artKey: l.artKey, backLines: l.backLines, colors: [{ name: l.color, hex: l.colorHex, ink: l.ink }] }} />{l.image && <Photo src={l.image} w={300} />}</Link>
                <div><h4>{l.name}</h4><small>{l.color} / {l.size}</small>
                  <div className="stepper" role="group" aria-label="Quantity">
                    <button type="button" aria-label="Decrease quantity" onClick={() => setQty(l.variantId, l.qty - 1)}>−</button><output>{l.qty}</output><button type="button" aria-label="Increase quantity" onClick={() => setQty(l.variantId, l.qty + 1)}>+</button>
                  </div></div>
                <div style={{ textAlign: "right" }}><strong style={{ fontSize: 14 }}>{formatINR(l.lineTotalPaise)}</strong><button type="button" className="rm" aria-label={`Remove ${l.name} from bag`} onClick={() => remove(l.variantId)}>Remove</button></div>
              </div>
            ))}
          </div>
          {quote && quote.lines.length > 0 && (
            <div className="dfoot">
              <div className="ship"><span>{quote.freeShippingLeftPaise ? `${formatINR(quote.freeShippingLeftPaise)} to free shipping` : "Free shipping unlocked"}</span><b>{pct}%</b></div>
              <div className="bar"><i style={{ width: `${pct}%` }} /></div>
              <CouponForm variant="drawer" />
              <div className="sum">
                <div><span>Subtotal</span><span>{formatINR(quote.subtotalPaise)}</span></div>
                {quote.discountPaise > 0 && <div className="dc"><span>{quote.couponCode}</span><span>−{formatINR(quote.discountPaise)}</span></div>}
                <div><span>Shipping</span><span>{quote.shippingPaise ? formatINR(quote.shippingPaise) : "Free"}</span></div>
                <div className="tot"><span>Total</span><span>{formatINR(quote.totalPaise)}</span></div>
              </div>
              <button type="button" className="btn btn-lime btn-block" onClick={() => { setLayer(null); router.push("/checkout"); }}>Checkout securely <Arrow /></button>
              <Link className="vbag" href="/cart">View bag</Link>
            </div>
          )}
        </div>
      </div>

      <div className={`toast${toastShow ? " show" : ""}`} role="status" aria-live="polite">{toastMsg}</div>
    </>
  );
}
