"use client";
import { useEffect, useRef, useState } from "react";
import { imgUrl } from "@/lib/img";

/** Fades a photo in over the illustrated placeholder. If it fails to load, the illustration simply stays. */
export function Photo({ src, alt = "", w = 900, eager = false }: { src: string; alt?: string; w?: number; eager?: boolean }) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  const mark = (im: HTMLImageElement) => { im.classList.add("ok"); im.parentElement?.classList.add("has-photo"); document.documentElement.classList.add("photos-on"); };
  useEffect(() => { const im = ref.current; if (im?.complete && im.naturalWidth) mark(im); }, []);
  if (failed) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} className="photo" alt={alt} decoding="async" loading={eager ? "eager" : "lazy"} src={imgUrl(src, w)} onLoad={(e) => mark(e.currentTarget)} onError={() => setFailed(true)} />;
}
