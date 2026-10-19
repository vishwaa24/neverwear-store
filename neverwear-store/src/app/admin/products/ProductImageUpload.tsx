"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

type ProductImageUploadProps = {
  productId: string;
  imageId?: string;
  alt?: string;
  color?: string | null;
  primary?: boolean;
};

export default function ProductImageUpload({ productId, imageId, alt = "", color = "", primary = false }: ProductImageUploadProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!formRef.current || pending) return;

    setPending(true);
    setMessage("");
    setError("");
    try {
      const response = await fetch(`/api/admin/products/${encodeURIComponent(productId)}/images`, {
        method: "POST",
        body: new FormData(formRef.current),
      });
      const result = await response.json() as { error?: string; cleanupWarning?: boolean };
      if (!response.ok) {
        setError(result.error ?? "Could not upload the image.");
        return;
      }
      setMessage(result.cleanupWarning
        ? "Image saved. The previous local file could not be removed."
        : imageId ? "Image replaced." : "Image uploaded and set as the primary store image.");
      const fileInput = formRef.current.querySelector<HTMLInputElement>('input[name="file"]');
      if (fileInput) fileInput.value = "";
      router.refresh();
    } catch {
      setError("Upload failed. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form ref={formRef} className="product-image-upload" onSubmit={upload}>
      {imageId && <input type="hidden" name="imageId" value={imageId} />}
      <label>Image file
        <input name="file" type="file" accept="image/jpeg,image/png,image/webp" required />
      </label>
      <div className="image-upload-fields">
        <label>Alt text
          <input name="alt" maxLength={200} defaultValue={alt} placeholder="Describe the product image" />
        </label>
        <label>For colour (optional)
          <input name="color" maxLength={30} defaultValue={color ?? ""} placeholder="e.g. Black" />
        </label>
      </div>
      <button type="submit" disabled={pending}>{pending ? "Uploading…" : imageId ? "Replace image" : primary ? "Upload primary image" : "Upload image"}</button>
      {message && <span className="upload-message" role="status">{message}</span>}
      {error && <span className="upload-error" role="alert">{error}</span>}
      {!imageId && <small className="muted">JPEG, PNG, or WebP · up to 5 MB. The first uploaded image becomes the primary storefront photo.</small>}
    </form>
  );
}
