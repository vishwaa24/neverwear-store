"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit, logout, requireAdmin } from "@/lib/admin-auth";
import { homeSchema } from "@/lib/settings";
import { isAllowedImage, isHttpsUrl } from "@/lib/img";
import { assertTransition, type OrderStatus } from "@/lib/order-state";
import { enqueueNotification, enqueueShipment } from "@/lib/queue";
import { razorpay } from "@/lib/razorpay";
import { removeProductImageFile } from "@/lib/local-product-images";

function fail(path: string, msg: string): never { redirect(`${path}?e=${encodeURIComponent(msg)}`); }
function ok(path: string): never { redirect(`${path}?ok=1`); }
const S = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const lines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
const rupeesToPaise = (s: string) => Math.round(parseFloat(s) * 100);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colours must look like #161616");

export async function logoutAction() { await logout(); redirect("/login"); }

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
export async function deleteProduct(f: FormData) {
  const a = await requireAdmin("products");
  const id = S(f, "id");
  const product = await db.product.findUnique({
    where: { id },
    include: {
      images: { select: { url: true } },
      variants: { select: { id: true, _count: { select: { orderItems: true } } } },
    },
  });
  if (!product) fail("/admin/products", "Product not found");

  const hasOrderHistory = product.variants.some((variant) => variant._count.orderItems > 0);
  if (hasOrderHistory) {
    await db.$transaction([
      db.product.update({ where: { id }, data: { active: false, featured: false } }),
      db.variant.updateMany({ where: { productId: id }, data: { active: false } }),
    ]);
    await audit(a.id, "product.archive", "Product", id, { name: product.name, reason: "Existing order history" });
    revalidatePath("/", "layout");
    redirect("/admin/products?archived=1");
  }

  await db.product.delete({ where: { id } });
  for (const image of product.images) await removeProductImageFile(image.url);
  await audit(a.id, "product.delete", "Product", id, { name: product.name });
  revalidatePath("/", "layout");
  redirect("/admin/products?deleted=1");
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
export async function removeVariant(f: FormData) {
  const a = await requireAdmin("products");
  const id = S(f, "id");
  const pid = S(f, "productId");
  const path = `/admin/products/${pid}`;
  const variant = await db.variant.findFirst({
    where: { id, productId: pid },
    include: { _count: { select: { orderItems: true } } },
  });
  if (!variant) fail(path, "Variant not found");

  if (variant._count.orderItems > 0) {
    await db.variant.update({ where: { id }, data: { active: false } });
  } else {
    await db.variant.delete({ where: { id } });
  }
  await audit(a.id, "variant.remove", "Variant", id, {
    productId: pid,
    color: variant.color,
    size: variant.size,
    retainedForOrderHistory: variant._count.orderItems > 0,
  });
  revalidatePath("/", "layout");
  redirect(`${path}?ok=${variant._count.orderItems > 0 ? "retained" : "removed"}`);
}
export async function removeColor(f: FormData) {
  const a = await requireAdmin("products");
  const pid = S(f, "productId");
  const color = S(f, "color");
  const path = `/admin/products/${pid}`;
  if (!color || color.length > 30) fail(path, "Choose a valid colour");

  const variants = await db.variant.findMany({
    where: { productId: pid, color },
    include: { _count: { select: { orderItems: true } } },
  });
  if (!variants.length) fail(path, "Colour not found");
  const images = await db.productImage.findMany({ where: { productId: pid, color }, select: { url: true } });

  await db.$transaction(async (tx) => {
    for (const variant of variants) {
      if (variant._count.orderItems > 0) {
        await tx.variant.update({ where: { id: variant.id }, data: { active: false } });
      } else {
        await tx.variant.delete({ where: { id: variant.id } });
      }
    }
    await tx.productImage.deleteMany({ where: { productId: pid, color } });
  });
  for (const image of images) await removeProductImageFile(image.url);
  await audit(a.id, "variant.color.remove", "Product", pid, {
    color,
    sizes: variants.map((variant) => variant.size),
    retainedForOrderHistory: variants.filter((variant) => variant._count.orderItems > 0).length,
  });
  revalidatePath("/", "layout");
  redirect(`${path}?ok=${variants.some((variant) => variant._count.orderItems > 0) ? "retained" : "removed"}`);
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
  const res = await db.$transaction(async (tx) => {
    const inactive = await tx.variant.findMany({ where: { productId: pid, color: d.color, size: { in: sizes }, active: false } });
    for (const variant of inactive) {
      await tx.variant.update({ where: { id: variant.id }, data: { colorHex: d.colorHex, inkHex: d.inkHex, colorPos: pos, pricePaise: price, comparePaise: cmp, stock: d.stock, active: true } });
    }
    const created = await tx.variant.createMany({ skipDuplicates: true, data: sizes.map((size) => ({ productId: pid, size, color: d.color, colorHex: d.colorHex, inkHex: d.inkHex, colorPos: pos, pricePaise: price, comparePaise: cmp, stock: d.stock,
      sku: `${prod.slug}-${d.color}-${size}`.toUpperCase().replace(/[^A-Z0-9]+/g, "-") })) });
    return { created: created.count, restored: inactive.length };
  });
  await audit(a.id, "variant.create", "Product", pid, { color: d.color, sizes, created: res.created, restored: res.restored });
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
  const image = await db.productImage.findFirst({ where: { id, productId: pid } });
  if (!image) fail(`/admin/products/${pid}`, "Image not found");
  await db.$transaction([
    db.productImage.delete({ where: { id } }),
    db.auditLog.create({ data: { adminId: a.id, action: "image.delete", entity: "Product", entityId: pid, diff: { id } } }),
  ]);
  await removeProductImageFile(image.url);
  revalidatePath("/", "layout");
  ok(`/admin/products/${pid}`);
}

/* ---------- discount codes ---------- */
const couponSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, "Use 3–30 letters, numbers, hyphens, or underscores"),
  discountType: z.enum(["PERCENT", "AMOUNT"]),
  value: z.number().finite().positive(),
  minSubtotalRupees: z.number().finite().min(0).max(10_000_000),
  usesLeft: z.number().int().min(1).max(1_000_000).nullable(),
  perCustomerLimit: z.number().int().min(1).max(1_000_000).nullable(),
  firstOrderOnly: z.boolean(),
  active: z.boolean(),
  expiresAt: z.date().nullable(),
});

function parseCoupon(f: FormData) {
  const type = S(f, "discountType");
  const value = Number(S(f, "value"));
  const usesValue = S(f, "usesLeft");
  const perCustomerValue = S(f, "perCustomerLimit");
  const expiryValue = S(f, "expiresAt");
  const parsed = couponSchema.safeParse({
    code: S(f, "code"),
    discountType: type,
    value,
    minSubtotalRupees: Number(S(f, "minSubtotalRupees") || 0),
    usesLeft: usesValue ? Number(usesValue) : null,
    perCustomerLimit: perCustomerValue ? Number(perCustomerValue) : null,
    firstOrderOnly: f.has("firstOrderOnly"),
    active: f.has("active"),
    expiresAt: expiryValue ? new Date(expiryValue) : null,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data.discountType === "PERCENT" && (!Number.isInteger(parsed.data.value) || parsed.data.value > 100))
    return { error: "Percentage discounts must be a whole number from 1% to 100%" };
  if (parsed.data.discountType === "AMOUNT" && parsed.data.value > 1_000_000)
    return { error: "Fixed discounts must be ₹10,00,000 or less" };
  if (parsed.data.discountType === "AMOUNT" && Math.round(parsed.data.value * 100) < 1)
    return { error: "Fixed discounts must be at least ₹0.01" };
  if (parsed.data.expiresAt && !Number.isFinite(parsed.data.expiresAt.getTime()))
    return { error: "Enter a valid expiry date" };

  const { value: discountValue, minSubtotalRupees, ...data } = parsed.data;
  return {
    data: {
      ...data,
      percentOff: data.discountType === "PERCENT" ? discountValue : 0,
      amountOffPaise: data.discountType === "AMOUNT" ? Math.round(discountValue * 100) : 0,
      minSubtotalPaise: Math.round(minSubtotalRupees * 100),
    },
  };
}

export async function saveCoupon(f: FormData) {
  const admin = await requireAdmin("coupons");
  const id = S(f, "id");
  const path = "/admin/coupons";
  const parsed = parseCoupon(f);
  if (!parsed.data) fail(path, parsed.error ?? "Check the discount code details");

  try {
    const coupon = id
      ? await db.coupon.update({ where: { id }, data: parsed.data })
      : await db.coupon.create({ data: parsed.data });
    await audit(admin.id, id ? "coupon.update" : "coupon.create", "Coupon", coupon.id, {
      code: coupon.code,
      discountType: coupon.discountType,
      percentOff: coupon.percentOff,
      amountOffPaise: coupon.amountOffPaise,
      perCustomerLimit: coupon.perCustomerLimit,
      active: coupon.active,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
      fail(path, "That discount code already exists");
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025")
      fail(path, "Discount code not found");
    throw error;
  }
  revalidatePath("/", "layout");
  revalidatePath(path);
  ok(path);
}

export async function deleteCoupon(f: FormData) {
  const admin = await requireAdmin("coupons");
  const id = S(f, "id");
  const coupon = await db.coupon.findUnique({ where: { id } });
  if (!coupon) fail("/admin/coupons", "Discount code not found");
  await db.coupon.delete({ where: { id } });
  await audit(admin.id, "coupon.delete", "Coupon", id, { code: coupon.code });
  revalidatePath("/", "layout");
  revalidatePath("/admin/coupons");
  ok("/admin/coupons");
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
