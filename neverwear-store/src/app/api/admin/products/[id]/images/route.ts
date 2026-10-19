import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { can, currentAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";
import { removeProductImageFile, saveProductImage, type ProductImageFormat } from "@/lib/local-product-images";

export const runtime = "nodejs";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_IMAGE_BYTES + 32 * 1024;
const formats: Record<string, ProductImageFormat> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function imageFormat(bytes: Buffer, mimeType: string): ProductImageFormat | null {
  if (mimeType === "image/jpeg" && bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (mimeType === "image/png" && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return "png";
  if (mimeType === "image/webp" && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await currentAdmin();
  if (!admin) return NextResponse.json({ error: "Sign in to upload product images." }, { status: 401 });
  if (!can(admin.role, "products")) return NextResponse.json({ error: "You don't have permission to edit products." }, { status: 403 });

  const requestLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(requestLength) && requestLength > MAX_REQUEST_BYTES)
    return NextResponse.json({ error: "Image must be 5 MB or smaller." }, { status: 413 });

  const { id: productId } = await params;
  const product = await db.product.findUnique({ where: { id: productId }, select: { id: true, name: true } });
  if (!product) return NextResponse.json({ error: "Product not found." }, { status: 404 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Choose a valid image file." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File) || !file.size || file.size > MAX_IMAGE_BYTES)
    return NextResponse.json({ error: "Choose an image file up to 5 MB." }, { status: 400 });
  if (!formats[file.type])
    return NextResponse.json({ error: "Use a JPEG, PNG, or WebP image." }, { status: 400 });

  const imageIdValue = form.get("imageId");
  const imageId = typeof imageIdValue === "string" && imageIdValue ? imageIdValue : null;
  const altValue = form.get("alt");
  const colorValue = form.get("color");
  const alt = (typeof altValue === "string" ? altValue.trim() : "").slice(0, 200) || product.name;
  const color = typeof colorValue === "string" ? colorValue.trim() : "";
  if (color.length > 30) return NextResponse.json({ error: "Colour name must be 30 characters or fewer." }, { status: 400 });

  if (color) {
    const matchingVariant = await db.variant.findFirst({ where: { productId, color }, select: { id: true } });
    if (!matchingVariant) return NextResponse.json({ error: "Choose a colour that exists on this product." }, { status: 400 });
  }

  const oldImage = imageId
    ? await db.productImage.findFirst({ where: { id: imageId, productId } })
    : null;
  if (imageId && !oldImage) return NextResponse.json({ error: "Product image not found." }, { status: 404 });

  const bytes = Buffer.from(await file.arrayBuffer());
  const format = imageFormat(bytes, file.type);
  if (!format) return NextResponse.json({ error: "The selected file is not a valid JPEG, PNG, or WebP image." }, { status: 400 });

  let imageUrl: string | null = null;
  try {
    const uploadedUrl = await saveProductImage(bytes, format);
    imageUrl = uploadedUrl;
    const image = await db.$transaction(async (tx) => {
      const saved = oldImage
        ? await tx.productImage.update({ where: { id: oldImage.id }, data: { url: uploadedUrl, alt, color: color || null } })
        : await tx.productImage.create({
            data: {
              productId,
              url: uploadedUrl,
              alt,
              color: color || null,
              position: 0,
            },
          });
      if (!oldImage) {
        await tx.productImage.updateMany({ where: { productId, id: { not: saved.id } }, data: { position: { increment: 1 } } });
      }
      await tx.auditLog.create({
        data: {
          adminId: admin.id,
          action: oldImage ? "image.replace" : "image.upload",
          entity: "Product",
          entityId: productId,
          diff: { imageId: saved.id, url: uploadedUrl, alt, color: color || null },
        },
      });
      return saved;
    });

    let cleanupWarning = false;
    if (oldImage && oldImage.url !== imageUrl) {
      try {
        await removeProductImageFile(oldImage.url);
      } catch (error) {
        cleanupWarning = true;
        console.error("[product-image] replaced image file cleanup failed", error);
      }
    }
    revalidatePath("/", "layout");
    revalidatePath(`/admin/products/${productId}`);
    return NextResponse.json({ image, cleanupWarning });
  } catch (error) {
    if (imageUrl) {
      try {
        await removeProductImageFile(imageUrl);
      } catch (cleanupError) {
        console.error("[product-image] failed upload cleanup", cleanupError);
      }
    }
    console.error("[product-image] upload failed", error);
    return NextResponse.json({ error: "Could not save the image. Please try again." }, { status: 500 });
  }
}
