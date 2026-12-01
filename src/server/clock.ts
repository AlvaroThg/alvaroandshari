import { env } from "./env";

// Hora del servidor. En desarrollo se puede simular otra fecha con NOW_OVERRIDE
// (por ejemplo 2026-12-03T10:00:00-04:00). En producción se ignora siempre.
export function now(): Date {
  const o = process.env.NOW_OVERRIDE;
  if (o && !env.isProd) {
    const d = new Date(o);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}
