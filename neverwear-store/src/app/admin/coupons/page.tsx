import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import ConfirmSubmit from "../ConfirmSubmit";
import CouponDiscountFields from "./CouponDiscountFields";
import { deleteCoupon, saveCoupon } from "../actions";

const toLocalDateTime = (date: Date | null) =>
  date ? new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : "";

function CouponFields({ coupon }: { coupon?: {
  code: string;
  discountType: string;
  percentOff: number;
  amountOffPaise: number;
  minSubtotalPaise: number;
  usesLeft: number | null;
  perCustomerLimit: number | null;
  firstOrderOnly: boolean;
  active: boolean;
  expiresAt: Date | null;
} }) {
  const type = coupon?.discountType === "AMOUNT" ? "AMOUNT" : "PERCENT";
  return (
    <>
      <label>Discount code
        <input name="code" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_-]+" defaultValue={coupon?.code ?? ""} placeholder="e.g. WELCOME10" />
      </label>
      <div className="coupon-form-grid">
        <CouponDiscountFields
          initialType={type}
          initialValue={coupon ? (type === "AMOUNT" ? coupon.amountOffPaise / 100 : coupon.percentOff) : ""}
        />
        <label>Minimum order subtotal (₹)
          <input name="minSubtotalRupees" type="number" min="0" max="10000000" step="0.01" defaultValue={coupon ? coupon.minSubtotalPaise / 100 : 0} />
        </label>
        <label>Uses remaining (blank = unlimited)
          <input name="usesLeft" type="number" min="1" max="1000000" step="1" defaultValue={coupon?.usesLeft ?? ""} />
        </label>
        <label>Uses per customer (blank = unlimited)
          <input name="perCustomerLimit" type="number" min="1" max="1000000" step="1" defaultValue={coupon?.perCustomerLimit ?? ""} />
        </label>
        <label>Expiry (optional)
          <input name="expiresAt" type="datetime-local" defaultValue={toLocalDateTime(coupon?.expiresAt ?? null)} />
        </label>
      </div>
      <div className="coupon-flags">
        <label><input type="checkbox" name="active" defaultChecked={coupon?.active ?? true} /> Active in store</label>
        <label><input type="checkbox" name="firstOrderOnly" defaultChecked={coupon?.firstOrderOnly ?? false} /> First order only</label>
      </div>
    </>
  );
}

export default async function Coupons({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  await requireAdmin("coupons");
  const { e, ok } = await searchParams;
  const coupons = await db.coupon.findMany({ orderBy: [{ active: "desc" }, { code: "asc" }] });

  return (
    <>
      <h1>Discount codes</h1>
      <p className="muted">Manage codes used by the storefront cart and checkout. Per-customer limits use the mobile number entered at checkout; an unpaid checkout temporarily reserves a use, while cancelled orders do not count. Discount amounts are calculated on the server from the order subtotal.</p>
      {e && <p className="err" role="alert">{e}</p>}
      {ok && <p className="good" role="status">Discount code saved.</p>}

      <h2>Existing codes</h2>
      {coupons.length ? (
        <div className="coupon-list">
          {coupons.map((coupon) => (
            <section className="card coupon-card" key={coupon.id}>
              <div className="coupon-card-heading">
                <div>
                  <strong>{coupon.code}</strong>
                  <span className={`pill ${coupon.active ? "PAID" : ""}`}>{coupon.active ? "Active" : "Inactive"}</span>
                </div>
                <b>{coupon.discountType === "AMOUNT" ? formatINR(coupon.amountOffPaise) : `${coupon.percentOff}% off`}</b>
              </div>
              <p className="muted coupon-summary">
                {coupon.minSubtotalPaise ? `Minimum subtotal ${formatINR(coupon.minSubtotalPaise)} · ` : ""}
                {coupon.usesLeft === null ? "Unlimited uses" : `${coupon.usesLeft} uses remaining`}
                {coupon.perCustomerLimit === null ? "" : ` · ${coupon.perCustomerLimit} uses per customer`}
                {coupon.firstOrderOnly ? " · First order only" : ""}
                {coupon.expiresAt ? ` · Expires ${coupon.expiresAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}` : ""}
              </p>
              <form action={saveCoupon} className="coupon-edit-form">
                <input type="hidden" name="id" value={coupon.id} />
                <CouponFields coupon={coupon} />
                <button type="submit">Save changes</button>
              </form>
              <form action={deleteCoupon} className="coupon-delete-form">
                <input type="hidden" name="id" value={coupon.id} />
                <ConfirmSubmit className="danger" message={`Delete discount code ${coupon.code}? Existing orders will retain their saved discount totals.`}>Delete code</ConfirmSubmit>
              </form>
            </section>
          ))}
        </div>
      ) : <p className="muted">No discount codes yet.</p>}

      <h2>Add a discount code</h2>
      <form action={saveCoupon} className="card coupon-edit-form">
        <CouponFields />
        <button type="submit">Create discount code</button>
      </form>
    </>
  );
}
