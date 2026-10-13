"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, login, logout, requireAdmin } from "@/lib/admin-auth";
import { homeSchema } from "@/lib/settings";
import { isAllowedImage, isHttpsUrl } from "@/lib/img";
import { assertTransition, type OrderStatus } from "@/lib/order-state";
import { enqueueNotification, enqueueShipment } from "@/lib/queue";
import { razorpay } from "@/lib/razorpay";

function fail(path: string, msg: string): never { redirect(`${path}?e=${encodeURIComponent(msg)}`); }
function ok(path: string): never { redirect(`${path}?ok=1`); }
const S = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
const rupeesToPaise = (s: string) => Math.round(parseFloat(s) * 100);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colours must look like #161616");

export async function loginAction(f: FormData) {
  const r = await login(S(f, "email"), String(f.get("password") ?? ""), S(f, "code"));
  if (!r.ok) fail("/admin/login", r.error);
  redirect("/admin");
}
export async function logoutAction() { await logout(); redirect("/admin/login"); }

/* ---------- products ---------- */
const productSchema = z.object({
  name: z.string().min(2).max(120), slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug: lowercase letters, numbers, hyphens").max(120),
  description: z.string().max(2000), fabric: z.string().max(300), careNotes: z.string().max(300), fit: z.string().max(300),
  badge: z.enum(["", "NEW DROP", "NEW", "BESTSELLER", "LIMITED", "RESTOCKED", "SALE", "ESSENTIAL"]),
  type: z.enum(["tee", "hoodie", "tote"]), vibe: z.enum(["", "dark", "minimal", "anime", "tamil", "essentials"]),
  artKey: z.string().regex(/^[a-z]{2,10}$/), hsnCode: z.string().regex(/^\d{4,8}$/),
  collection: z.string().max(60),
});
function parseProduct(f: FormData) {
  const p = productSchema.safeParse({ name: S(f, "name"), slug: S(f, "slug") || S(f, "name").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    description: S(f, "description"), fabric: S(f, "fabric"), careNotes: S(f, "careNotes"), fit: S(f, "fit"), badge: S(f, "badge"), type: S(f, "type"), vibe: S(f, "vibe"),
    artKey: S(f, "artKey") || "mini", hsnCode: S(f, "hsnCode") || "6109", collection: S(f, "collection") });
  if (!p.success) return { error: p.error.issues[0].message };
  const chart = lines(S(f, "sizeChart")).map((l) => { const [size, chest, length, sleeve] = l.split(",").map((x) => x.trim()); return { size, chest: Number(chest), length: Number(length), sleeve: Number(sleeve) }; });
  if (chart.some((r) => !r.size || [r.chest, r.length, r.sleeve].some((n) => !Number.isFinite(n)))) return { error: "Size chart lines must look like: M,40,27,19" };
  const launch = S(f, "launchAt");
  return { data: p.data, extra: { backLines: lines(S(f, "backLines")).slice(0, 4).map((x) => x.slice(0, 14)), limited: f.has("limited"), featured: f.has("featured"), active: f.has("active"), launchAt: launch ? new Date(launch) : null, sizeChart: chart.length ? chart : undefined } };
}
async function collectionId(slug: string) { return slug ? (await db.collection.findUnique({ where: { slug }, select: { id: true } }))?.id ?? null : null; }

export async function createProduct(f: FormData) {
  const a = await requireAdmin("products");
  const r = parseProduct(f); if ("error" in r) fail("/admin/products", r.error!);
  const { data, extra } = r as Exclude<typeof r, { error: string }>;
  if (await db.product.findUnique({ where: { slug: data.slug } })) fail("/admin/products", "That slug is already used");
  const { collection, ...rest } = data;
  const p = await db.product.create({ data: { ...rest, ...extra, badge: rest.badge || null, vibe: rest.vibe || null, collectionId: await collectionId(collection), active: false, sizeChart: extra.sizeChart } });
  await audit(a.id, "product.create", "Product", p.id, { name: p.name });
  redirect(`/admin/products/${p.id}?ok=1`);
}
export async function updateProduct(f: FormData) {
  const a = await requireAdmin("products"); const id = S(f, "id"); const path = `/admin/products/${id}`;
  const r = parseProduct(f); if ("error" in r) fail(path, r.error!);
  const { data, extra } = r as Exclude<typeof r, { error: string }>;
  const clash = await db.product.findFirst({ where: { slug: data.slug, id: { not: id } } }); if (clash) fail(path, "That slug is already used");
  const { collection, ...rest } = data;
  await db.product.update({ where: { id }, data: { ...rest, ...extra, badge: rest.badge || null, vibe: rest.vibe || null, collectionId: await collectionId(collection), sizeChart: extra.sizeChart ?? undefined } });
  await audit(a.id, "product.update", "Product", id, data);
  revalidatePath("/", "layout"); ok(path);
}
export async function updateVariant(f: FormData) {
  const a = await requireAdmin("products"); const id = S(f, "id"); const pid = S(f, "productId"); const path = `/admin/products/${pid}`;
  const price = rupeesToPaise(S(f, "price")), cmp = S(f, "compare") ? rupeesToPaise(S(f, "compare")) : null; const stock = parseInt(S(f, "stock"), 10);
  if (!Number.isInteger(price) || price < 100 || !Number.isInteger(stock) || stock < 0 || stock > 100000) fail(path, "Check price (min ₹1) and stock");
  if (cmp !== null && (!Number.isInteger(cmp) || cmp <= price)) fail(path, "Original price must be higher than the selling price (or leave empty)");
  await db.variant.update({ where: { id }, data: { pricePaise: price, comparePaise: cmp, stock, active: f.has("active") } });
  await audit(a.id, "variant.update", "Variant", id, { price, cmp, stock, active: f.has("active") });
  revalidatePath("/", "layout"); ok(path);
}
export async function addVariants(f: FormData) {
  const a = await requireAdmin("products"); const pid = S(f, "productId"); const path = `/admin/products/${pid}`;
  const prod = await db.product.findUnique({ where: { id: pid } }); if (!prod) fail("/admin/products", "Not found");
  const v = z.object({ color: z.string().min(2).max(30), colorHex: hex, inkHex: hex, price: z.string(), stock: z.coerce.number().int().min(0).max(100000) })
    .safeParse({ color: S(f, "color"), colorHex: S(f, "colorHex"), inkHex: S(f, "inkHex"), price: S(f, "price"), stock: S(f, "stock") });
  if (!v.success) fail(path, v.error.issues[0].message);
  const d = (v as Extract<typeof v, { success: true }>).data;
  const price = rupeesToPaise(d.price), cmp = S(f, "compare") ? rupeesToPaise(S(f, "compare")) : null;
  if (!Number.isInteger(price) || price < 100) fail(path, "Enter a valid price");
  if (cmp !== null && cmp <= price) fail(path, "Original price must be higher than the selling price");
  const sizes = f.getAll("sizes").map(String).filter((s) => ["XS", "S", "M", "L", "XL", "XXL", "One size"].includes(s)); if (!sizes.length) fail(path, "Pick at least one size");
  const pos = (await db.variant.count({ where: { productId: pid, color: { not: d.color } } }));
  const res = await db.variant.createMany({ skipDuplicates: true, data: sizes.map((size) => ({ productId: pid, size, color: d.color, colorHex: d.colorHex, inkHex: d.inkHex, colorPos: pos, pricePaise: price, comparePaise: cmp, stock: d.stock,
    sku: `${prod!.slug}-${d.color}-${size}`.toUpperCase().replace(/[^A-Z0-9]+/g, "-") })) });
  await audit(a.id, "variant.create", "Product", pid, { color: d.color, sizes, created: res.count });
  revalidatePath("/", "layout"); ok(path);
}
export async function addImage(f: FormData) {
  const a = await requireAdmin("products"); const pid = S(f, "productId"); const path = `/admin/products/${pid}`; const url = S(f, "url");
  if (!isAllowedImage(url)) fail(path, "Image must be an https Cloudinary (res.cloudinary.com) or Unsplash URL");
  const count = await db.productImage.count({ where: { productId: pid } });
  await db.productImage.create({ data: { productId: pid, url, alt: S(f, "alt").slice(0, 200) || "Product photo", color: S(f, "color") || null, position: count } });
  await audit(a.id, "image.add", "Product", pid, { url }); revalidatePath("/", "layout"); ok(path);
}
export async function deleteImage(f: FormData) {
  const a = await requireAdmin("products"); const id = S(f, "id"); const pid = S(f, "productId");
  await db.productImage.delete({ where: { id } }); await audit(a.id, "image.delete", "Product", pid, { id }); revalidatePath("/", "layout"); ok(`/admin/products/${pid}`);
}

/* ---------- homepage ---------- */
export async function saveHomepage(f: FormData) {
  const a = await requireAdmin("homepage");
  const community = lines(S(f, "community")).map((l) => { const [image, href] = l.split("|").map((x) => x.trim()); return { image, href }; });
  if (community.some((c) => !isAllowedImage(c.image) || !isHttpsUrl(c.href))) fail("/admin/homepage", "Community lines: `imageUrl | https://link` (image must be Cloudinary/Unsplash)");
  for (const k of ["heroImage", "campaignImage"]) if (S(f, k) && !isAllowedImage(S(f, k))) fail("/admin/homepage", "Images must be https Cloudinary/Unsplash URLs");
  const at = S(f, "limitedDropAt");
  const parsed = homeSchema.safeParse({
    announcement: lines(S(f, "announcement")), heroLine1: S(f, "heroLine1"), heroAccent: S(f, "heroAccent"), heroLine2: S(f, "heroLine2"), heroSub: S(f, "heroSub"), heroPill: S(f, "heroPill"),
    heroImage: S(f, "heroImage"), campaignImage: S(f, "campaignImage"), ticker: lines(S(f, "ticker")), limitedDropLabel: S(f, "limitedDropLabel"), limitedDropAt: at ? new Date(at).toISOString() : "",
    storyHeading: S(f, "storyHeading"), storyBody: S(f, "storyBody"), estLine: S(f, "estLine"), supportEmail: S(f, "supportEmail"), supportPhone: S(f, "supportPhone"), community,
  });
  if (!parsed.success) fail("/admin/homepage", `${parsed.error.issues[0].path.join(".")}: ${parsed.error.issues[0].message}`);
  const value = (parsed as Extract<typeof parsed, { success: true }>).data;
  await db.siteSetting.upsert({ where: { key: "home" }, update: { value }, create: { key: "home", value } });
  await audit(a.id, "homepage.update", "SiteSetting", "home", value); revalidatePath("/", "layout"); ok("/admin/homepage");
}

/* ---------- orders ---------- */
async function moveOrder(id: string, to: OrderStatus, adminId: string, action: string) {
  const o = await db.order.findUnique({ where: { id } }); if (!o) fail("/admin/orders", "Order not found");
  try { assertTransition(o!.status as OrderStatus, to); } catch { fail(`/admin/orders/${id}`, `Can't move from ${o!.status} to ${to}`); }
  await db.order.update({ where: { id }, data: { status: to } }); await audit(adminId, action, "Order", id, { from: o!.status, to });
}
export async function markPacked(f: FormData) { const a = await requireAdmin("orders"); const id = S(f, "id"); await moveOrder(id, "PACKED", a.id, "order.packed"); revalidatePath("/admin/orders"); ok(`/admin/orders/${id}`); }
export async function markShipped(f: FormData) { const a = await requireAdmin("orders"); const id = S(f, "id"); await moveOrder(id, "SHIPPED", a.id, "order.shipped"); await enqueueNotification(id, "order_shipped"); ok(`/admin/orders/${id}`); }
export async function createShipmentNow(f: FormData) {
  const a = await requireAdmin("orders"); const id = S(f, "id");
  const o = await db.order.findUnique({ where: { id }, include: { shipment: true } });
  if (!o || !["PAID", "PACKED"].includes(o.status) || o.shipment) fail(`/admin/orders/${id}`, "Shipment can't be created for this order");
  await enqueueShipment(id); await audit(a.id, "order.shipment.queued", "Order", id); ok(`/admin/orders/${id}`);
}
export async function refundOrder(f: FormData) {
  const a = await requireAdmin("refunds"); const id = S(f, "id"); const path = `/admin/orders/${id}`;
  const o = await db.order.findUnique({ where: { id }, include: { payments: true, items: true } });
  const pay = o?.payments.find((p) => p.status === "CAPTURED");
  if (!o || !pay || !["PAID", "RETURNED"].includes(o.status)) fail(path, "Only paid (not yet packed) or returned orders can be refunded here");
  assertTransition(o!.status as OrderStatus, "REFUNDED");
  try { await razorpay().payments.refund(pay!.razorpayId, { amount: pay!.amountPaise }); } catch (e) { console.error(e); fail(path, "Razorpay refused the refund. Check the Razorpay dashboard."); }
  await db.$transaction(async (tx) => {
    await tx.payment.update({ where: { id: pay!.id }, data: { status: "REFUNDED" } });
    await tx.order.update({ where: { id }, data: { status: "REFUNDED" } });
    if (o!.status === "PAID") for (const i of o!.items) await tx.variant.update({ where: { id: i.variantId }, data: { stock: { increment: i.qty } } }); // never left the warehouse
  });
  await audit(a.id, "order.refund", "Order", id, { amountPaise: pay!.amountPaise }); ok(path);
}
