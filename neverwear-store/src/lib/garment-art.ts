import { shape, gfx } from "./garment-art-core.ts";

export type ArtColor = { name: string; hex: string; ink: string };
export type ArtProduct = { type: string; artKey: string; backLines: string[]; colors: ArtColor[] };

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[c]!);
const hexOk = (s: string, fallback: string) => (/^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback);

/** Returns an SVG string. Every interpolated value is validated or escaped, so it is safe to inject. */
export function garmentArt(p: ArtProduct, ci: number, view: "front" | "back" = "front"): string {
  const c = p.colors[Math.min(Math.max(ci, 0), p.colors.length - 1)] ?? { name: "Black", hex: "#161616", ink: "#c8ff2e" };
  const col = { n: esc(c.name), c: hexOk(c.hex, "#161616"), ink: hexOk(c.ink, "#c8ff2e") };
  const legacy = { type: p.type, g: p.artKey, back: p.backLines.slice(0, 4).map((l) => esc(l.slice(0, 14))), colors: [col] };
  return `<svg viewBox="0 0 300 330" aria-hidden="true" focusable="false">${shape(legacy, col)}${gfx(legacy, col, view)}</svg>`;
}
