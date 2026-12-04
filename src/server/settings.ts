import { sql } from "./db";
import { DEFAULT_HAND, parseHand, type HandConfig } from "@/lib/hand";
import { parseTreeConfig, type TreeConfig } from "@/lib/tree";

export async function getSetting<T>(key: string): Promise<T | null> {
  const rows = await sql()<{ value: T }[]>`SELECT value FROM settings WHERE key = ${key}`;
  return rows[0]?.value ?? null;
}

export async function setSetting(key: string, value: unknown) {
  await sql()`INSERT INTO settings (key, value) VALUES (${key}, ${sql().json(value as never)})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`;
}

export async function getHand(): Promise<HandConfig> {
  return parseHand(await getSetting("hand")) ?? DEFAULT_HAND;
}

// Árbol que armó Shari (null hasta que lo arme el día 4).
export async function getTree(): Promise<{ config: TreeConfig; at: string } | null> {
  const rows = await sql()<{ value: unknown; updated_at: Date }[]>`SELECT value, updated_at FROM settings WHERE key = 'tree'`;
  const config = rows[0] ? parseTreeConfig(rows[0].value) : null;
  return config ? { config, at: rows[0].updated_at.toISOString() } : null;
}

export async function clearTree() {
  await sql()`DELETE FROM settings WHERE key = 'tree'`;
}
