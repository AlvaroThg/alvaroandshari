import { env } from "./env";

// Fecha simulada (solo desarrollo) con NOW_OVERRIDE, p. ej. 2026-12-03T10:00:00-04:00.
// En producción se ignora siempre.
export function simulatedNow(): Date | null {
  const o = process.env.NOW_OVERRIDE;
  if (!o || env.isProd) return null;
  const d = new Date(o);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Hora del servidor (o la simulada en desarrollo).
export function now(): Date {
  return simulatedNow() ?? new Date();
}
