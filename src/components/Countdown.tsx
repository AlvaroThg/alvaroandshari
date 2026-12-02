"use client";
import { useEffect, useState } from "react";

// Reloj corregido con la hora del servidor: si el móvil tiene la hora mal, la cuenta sigue siendo exacta.
export function useServerNow(serverNowIso: string): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const offset = new Date(serverNowIso).getTime() - Date.now();
    const tick = () => setNow(Date.now() + offset);
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [serverNowIso]);
  return now;
}

export type Parts = { d: number; h: number; m: number; s: number; done: boolean };

export function parts(ms: number): Parts {
  const t = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(t / 86400), h: Math.floor((t % 86400) / 3600), m: Math.floor((t % 3600) / 60), s: t % 60, done: t === 0 };
}

const pad = (n: number) => String(n).padStart(2, "0");

export function formatShort(p: Parts): string {
  const out: string[] = [];
  if (p.d) out.push(`${p.d} ${p.d === 1 ? "día" : "días"}`);
  out.push(`${pad(p.h)} h`, `${pad(p.m)} min`, `${pad(p.s)} s`);
  return out.join(" ");
}

export function ChristmasCountdown({ targetIso, serverNowIso }: { targetIso: string; serverNowIso: string }) {
  const now = useServerNow(serverNowIso);
  const p = now === null ? null : parts(new Date(targetIso).getTime() - now);
  if (p?.done) {
    return <div className="xmas-done script">¡Feliz Navidad, Shari!</div>;
  }
  const cells: [string, string][] = [
    [p ? String(p.d) : "--", p?.d === 1 ? "día" : "días"],
    [p ? pad(p.h) : "--", "horas"],
    [p ? pad(p.m) : "--", "minutos"],
    [p ? pad(p.s) : "--", "segundos"],
  ];
  return (
    <div className="xmas" role="timer" aria-live="off" aria-label="Cuenta regresiva para Navidad">
      <div className="xmas-label">Para Navidad faltan</div>
      <div className="xmas-cells">
        {cells.map(([v, l], i) => (
          <div key={l} className={`xmas-cell ${i % 2 ? "g" : "r"}`}>
            <span className="v">{v}</span>
            <span className="l">{l}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
