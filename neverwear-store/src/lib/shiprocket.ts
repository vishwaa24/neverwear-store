import { env } from "./env";

const BASE = "https://apiv2.shiprocket.in/v1/external";
let token: { value: string; at: number } | null = null;

export const shiprocketConfigured = () => !!(env().SHIPROCKET_EMAIL && env().SHIPROCKET_PASSWORD);

async function auth(): Promise<string> {
  if (token && Date.now() - token.at < 24 * 3600_000) return token.value;
  const r = await fetch(`${BASE}/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: env().SHIPROCKET_EMAIL, password: env().SHIPROCKET_PASSWORD }) });
  if (!r.ok) throw new Error(`Shiprocket login failed (${r.status})`);
  token = { value: (await r.json()).token, at: Date.now() };
  return token.value;
}
async function sr(path: string, init?: RequestInit) {
  const r = await fetch(`${BASE}${path}`, { ...init, headers: { "Content-Type": "application/json", Authorization: `Bearer ${await auth()}`, ...(init?.headers ?? {}) }, signal: AbortSignal.timeout(15_000) });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`Shiprocket ${path} failed (${r.status}): ${JSON.stringify(body).slice(0, 300)}`);
  return body;
}

/** Is this PIN serviceable, and when would it arrive? Prepaid only (COD is not enabled yet). */
export async function checkServiceability(pincode: string, weightKg = 0.5) {
  const q = new URLSearchParams({ pickup_postcode: env().SHIPROCKET_PICKUP_PINCODE ?? "", delivery_postcode: pincode, weight: String(weightKg), cod: "0" });
  const body = await sr(`/courier/serviceability/?${q}`);
  const couriers: { etd?: string; estimated_delivery_days?: string }[] = body?.data?.available_courier_companies ?? [];
  if (!couriers.length) return { serviceable: false as const };
  const days = Math.min(...couriers.map((c) => Number(c.estimated_delivery_days)).filter((n) => n > 0));
  return { serviceable: true as const, days: Number.isFinite(days) ? days : null };
}

type ShipOrder = { number: string; createdAt: Date; subtotalPaise: number; customer: { name: string; phone: string; email: string | null };
  address: { line1: string; line2?: string; city: string; state: string; pincode: string };
  items: { nameSnapshot: string; qty: number; unitPricePaise: number; variant: { sku: string; product: { hsnCode: string } } }[] };

export async function createShipment(o: ShipOrder) {
  const units = o.items.reduce((s, i) => s + i.qty, 0);
  const created = await sr("/orders/create/adhoc", { method: "POST", body: JSON.stringify({
    order_id: o.number, order_date: o.createdAt.toISOString().slice(0, 16).replace("T", " "), pickup_location: env().SHIPROCKET_PICKUP_LOCATION,
    billing_customer_name: o.customer.name, billing_last_name: "", billing_address: o.address.line1, billing_address_2: o.address.line2 ?? "",
    billing_city: o.address.city, billing_pincode: o.address.pincode, billing_state: o.address.state, billing_country: "India",
    billing_email: o.customer.email ?? "noreply@example.com", billing_phone: o.customer.phone.replace("+91", ""), shipping_is_billing: true,
    order_items: o.items.map((i) => ({ name: i.nameSnapshot, sku: i.variant.sku, units: i.qty, selling_price: i.unitPricePaise / 100, hsn: i.variant.product.hsnCode })),
    payment_method: "Prepaid", sub_total: o.subtotalPaise / 100,
    length: 30, breadth: 25, height: 3 * Math.min(units, 5), weight: 0.4 * units, // adjust to your real packaging
  }) });
  const awb = await sr("/courier/assign/awb", { method: "POST", body: JSON.stringify({ shipment_id: created.shipment_id }) }).catch(() => null);
  const d = awb?.response?.data;
  return { shiprocketOrderId: String(created.order_id), shipmentId: String(created.shipment_id), awb: d?.awb_code ? String(d.awb_code) : null, courier: d?.courier_name ? String(d.courier_name) : null };
}
