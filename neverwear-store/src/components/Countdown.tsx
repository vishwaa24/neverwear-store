"use client";
import { useEffect, useState } from "react";

export function Countdown({ target, label }: { target: string; label: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const ms = new Date(target).getTime() - (now ?? 0);
  const u = (n: number, l: string) => <div key={l}><strong>{String(n).padStart(2, "0")}</strong><span>{l}</span></div>;
  const s = Math.max(0, Math.floor(ms / 1000));
  return (
    <div className="clock" role="timer" aria-label={label}>
      {now === null ? null : ms <= 0 ? <div style={{ minWidth: 150 }}><strong>Live</strong><span>The drop is open</span></div>
        : [u(Math.floor(s / 86400), "days"), u(Math.floor((s % 86400) / 3600), "hrs"), u(Math.floor((s % 3600) / 60), "min"), u(s % 60, "sec")]}
    </div>
  );
}
