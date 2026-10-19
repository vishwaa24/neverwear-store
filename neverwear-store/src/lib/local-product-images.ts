import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";

const IMAGE_DIRECTORY = join(process.cwd(), "public", "uploads", "products");
const IMAGE_URL_PREFIX = "/uploads/products/";
const IMAGE_FILE_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(?:jpg|png|webp)$/;

export type ProductImageFormat = "jpg" | "png" | "webp";

export async function saveProductImage(buffer: Buffer, format: ProductImageFormat) {
  await mkdir(IMAGE_DIRECTORY, { recursive: true });
  const fileName = `${randomUUID()}.${format}`;
  await writeFile(join(IMAGE_DIRECTORY, fileName), buffer, { flag: "wx" });
  return `${IMAGE_URL_PREFIX}${fileName}`;
}

export async function removeProductImageFile(url: string) {
  if (!url.startsWith(IMAGE_URL_PREFIX)) return;
  const fileName = url.slice(IMAGE_URL_PREFIX.length);
  if (!IMAGE_FILE_NAME.test(fileName)) return;
  try {
    await unlink(join(IMAGE_DIRECTORY, fileName));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return;
    throw error;
  }
}
