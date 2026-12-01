import postgres from "postgres";
import { env } from "./env";

// Una sola conexión compartida por proceso (también entre recargas en desarrollo).
const g = globalThis as unknown as { __sql?: postgres.Sql };

export function sql(): postgres.Sql {
  if (!g.__sql) {
    // onnotice silencia avisos informativos (p. ej. "la tabla ya existe, se omite").
    g.__sql = postgres(env.databaseUrl, { max: 5, idle_timeout: 30, onnotice: () => {} });
  }
  return g.__sql;
}
