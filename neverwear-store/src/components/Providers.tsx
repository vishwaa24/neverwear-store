"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Quote } from "@/lib/pricing";

type Line = { variantId: string; qty: number };
export type Layer = "menu" | "search" | "drawer" | null;
type Ctx = {
  lines: Line[]; count: number; quote: Quote | null; quoting: boolean; coupon: string;
  add: (variantId: string, qty?: number) => void; setQty: (variantId: string, qty: number) => void; remove: (variantId: string) => void; clear: () => void;
  applyCoupon: (code: string) => void;
  wish: string[]; toggleWish: (productId: string) => void;
  toast: (m: string) => void; toastMsg: string; toastShow: boolean;
  layer: Layer; setLayer: (l: Layer) => void;
};
const C = createContext<Ctx | null>(null);
export const useShop = () => { const c = useContext(C); if (!c) throw new Error("useShop outside Providers"); return c; };

const read = <T,>(k: string, fallback: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : fallback; } catch { return fallback; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode etc. */ } };

export function Providers({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [wish, setWish] = useState<string[]>([]);
  const [coupon, setCoupon] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [layer, setLayer] = useState<Layer>(null);
  const [toastMsg, setToastMsg] = useState(""); const [toastShow, setToastShow] = useState(false);
  const tt = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The cart in the browser is ONLY variant ids + quantities. Prices always come from the server quote.
  useEffect(() => {
    const l = read<Line[]>("nw-cart", []);
    setLines(Array.isArray(l) ? l.filter((x) => typeof x?.variantId === "string" && x.qty > 0).slice(0, 50) : []);
    const w = read<string[]>("nw-wish", []); setWish(Array.isArray(w) ? w.filter((x) => typeof x === "string") : []);
    setCoupon(read<string>("nw-coupon", "")); setHydrated(true);
  }, []);
  useEffect(() => { if (hydrated) { write("nw-cart", lines); write("nw-wish", wish); write("nw-coupon", coupon); } }, [lines, wish, coupon, hydrated]);

  const toast = useCallback((m: string) => { setToastMsg(m); setToastShow(true); clearTimeout(tt.current); tt.current = setTimeout(() => setToastShow(false), 2600); }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (!lines.length) { setQuote(null); return; }
    const ctl = new AbortController(); setQuoting(true);
    fetch("/api/cart/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: lines, coupon: coupon || null }), signal: ctl.signal })
      .then((r) => (r.ok ? (r.json() as Promise<Quote>) : Promise.reject(r.status)))
      .then((q) => {
        setQuote(q);
        // Server is the authority: drop unavailable lines / clamp to stock.
        const ok = new Map(q.lines.map((l) => [l.variantId, l.qty]));
        const synced = lines.filter((l) => ok.has(l.variantId)).map((l) => ({ ...l, qty: Math.min(l.qty, ok.get(l.variantId)!) }));
        if (synced.length !== lines.length || synced.some((l, i) => l.qty !== lines[i].qty)) setLines(synced);
        if (q.issues[0]) toast(q.issues[0]);
        if (coupon && q.couponError) { toast(q.couponError); setCoupon(""); }
      })
      .catch((e) => { if (e?.name !== "AbortError") toast("Couldn't refresh your bag. Check your connection."); })
      .finally(() => setQuoting(false));
    return () => ctl.abort();
  }, [lines, coupon, hydrated, toast]);

  const add = useCallback((variantId: string, qty = 1) => {
    setLines((cur) => { const f = cur.find((l) => l.variantId === variantId); return f ? cur.map((l) => (l.variantId === variantId ? { ...l, qty: Math.min(10, l.qty + qty) } : l)) : [...cur, { variantId, qty }]; });
  }, []);
  const setQty = useCallback((id: string, qty: number) => setLines((c) => c.map((l) => (l.variantId === id ? { ...l, qty: Math.max(1, Math.min(10, qty)) } : l))), []);
  const remove = useCallback((id: string) => { setLines((c) => c.filter((l) => l.variantId !== id)); toast("Removed from your bag"); }, [toast]);
  const clear = useCallback(() => { setLines([]); setQuote(null); }, []);
  const toggleWish = useCallback((id: string) => setWish((c) => { const has = c.includes(id); toast(has ? "Removed from wishlist" : "Saved to wishlist"); return has ? c.filter((x) => x !== id) : [...c, id]; }), [toast]);

  const value = useMemo<Ctx>(() => ({
    lines, count: lines.reduce((s, l) => s + l.qty, 0), quote, quoting, coupon, add, setQty, remove, clear, applyCoupon: (c) => setCoupon(c.trim().toUpperCase()),
    wish, toggleWish, toast, toastMsg, toastShow, layer, setLayer,
  }), [lines, quote, quoting, coupon, add, setQty, remove, clear, wish, toggleWish, toast, toastMsg, toastShow, layer]);
  return <C.Provider value={value}>{children}</C.Provider>;
}
