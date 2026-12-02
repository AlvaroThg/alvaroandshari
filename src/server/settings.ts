import { sql } from "./db";
import { DEFAULT_HAND, parseHand, type HandConfig } from "@/lib/hand";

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
