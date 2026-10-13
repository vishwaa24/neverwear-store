"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
/** Re-fetches the page a few times while we wait for the payment webhook to confirm the order. */
export function AutoRefresh({ times = 8, everyMs = 4000 }: { times?: number; everyMs?: number }) {
  const router = useRouter();
  useEffect(() => { let n = 0; const t = setInterval(() => { if (++n > times) clearInterval(t); else router.refresh(); }, everyMs); return () => clearInterval(t); }, [router, times, everyMs]);
  return null;
}
