/** Serve right-sized images. Cloudinary: inject f_auto,q_auto,w_N. Unsplash: set w. Others: unchanged. */
export function imgUrl(url: string, w = 900): string {
  if (url.includes("res.cloudinary.com") && url.includes("/upload/") && !url.includes("/upload/f_")) return url.replace("/upload/", `/upload/f_auto,q_auto,w_${w}/`);
  if (url.includes("images.unsplash.com")) return url.replace(/([?&])w=\d+/, `$1w=${w}`);
  return url;
}

const ALLOWED_IMAGE_HOSTS = ["res.cloudinary.com", "images.unsplash.com"]; // must match next.config images + CSP img-src
export function isAllowedImage(url: string): boolean {
  try { const u = new URL(url); return u.protocol === "https:" && ALLOWED_IMAGE_HOSTS.includes(u.hostname); } catch { return false; }
}
export function isHttpsUrl(url: string): boolean { try { return new URL(url).protocol === "https:"; } catch { return false; } }
