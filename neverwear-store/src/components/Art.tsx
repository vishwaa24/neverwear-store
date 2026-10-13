import { garmentArt, type ArtProduct } from "@/lib/garment-art";

/** Illustrated garment shown under (or instead of) the product photo. The SVG is generated from validated/escaped data only. */
export function Art({ p, ci = 0, view = "front", className = "art" }: { p: ArtProduct; ci?: number; view?: "front" | "back"; className?: string }) {
  return <span className={className} dangerouslySetInnerHTML={{ __html: garmentArt(p, ci, view) }} />;
}
