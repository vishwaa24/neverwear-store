"use client";
import Link from "next/link";
import { formatINR } from "@/lib/money";
import { Art } from "./Art";
import { Photo } from "./Photo";
import { CouponForm } from "./CouponForm";
import { Arrow, BagI } from "./icons";
import { useShop } from "./Providers";

export function CartPage() {
  const { quote, count, setQty, remove, quoting, lines } = useShop();
  const head = <div className="uhead"><span className="eyebrow">Ready when you are</span><h1>YOUR BAG</h1><p>{count} {count === 1 ? "ITEM" : "ITEMS"}</p></div>;
  if (!lines.length) return <div className="upage paper">{head}<div className="empty2"><BagI width={42} height={42} strokeWidth={1.4} /><h2>Your bag is empty</h2><p>Your next favourite piece is waiting.</p><Link className="btn btn-main" href="/collections/collections">Shop the collection <Arrow /></Link></div></div>;
  if (!quote) return <div className="upage paper">{head}<p role="status">Loading your bag…</p></div>;
  return (
    <div className="upage paper">{head}
      <div className="fcart">
        <div>{quote.lines.map((l) => (
          <article className="fitem" key={l.variantId}>
            <Link className="fimg" href={`/products/${l.slug}`} aria-label={`View ${l.name}`}><Art p={{ type: l.type, artKey: l.artKey, backLines: l.backLines, colors: [{ name: l.color, hex: l.colorHex, ink: l.ink }] }} />{l.image && <Photo src={l.image} w={600} />}</Link>
            <div className="fcopy">{l.tag && <span>{l.tag}</span>}<h2>{l.name}</h2><p>{l.color} / {l.size}</p><strong>{formatINR(l.lineTotalPaise)}</strong>
              <div className="facts"><div className="stepper" role="group" aria-label="Quantity"><button type="button" aria-label="Decrease quantity" onClick={() => setQty(l.variantId, l.qty - 1)}>−</button><output>{l.qty}</output><button type="button" aria-label="Increase quantity" onClick={() => setQty(l.variantId, l.qty + 1)}>+</button></div>
                <button type="button" className="rm" aria-label={`Remove ${l.name} from bag`} onClick={() => remove(l.variantId)}>Remove</button></div></div>
          </article>))}
        </div>
        <aside className="order" aria-label="Order summary">
          <span className="eyebrow">Order summary</span>
          <div className="row"><span>Subtotal</span><strong>{formatINR(quote.subtotalPaise)}</strong></div>
          {quote.discountPaise > 0 && <div className="row fr"><span>{quote.couponCode}</span><b>−{formatINR(quote.discountPaise)}</b></div>}
          <div className="row fr"><span>Shipping</span>{quote.shippingPaise ? <strong style={{ color: "#fff", fontWeight: 500 }}>{formatINR(quote.shippingPaise)}</strong> : <b>FREE</b>}</div>
          <div className="row tot"><span>TOTAL</span><span>{formatINR(quote.totalPaise)}</span></div>
          <CouponForm variant="cart" />
          <Link className="checkout" href="/checkout" aria-disabled={quoting}>Proceed to checkout <Arrow /></Link>
          <small>Secure payment via Razorpay. Easy 30-day returns.</small>
        </aside>
      </div>
    </div>
  );
}
