import { sql } from "./db";

export type DayResponse = { data: unknown; createdAt: string; updatedAt: string };

export async function getResponse(day: number): Promise<DayResponse | null> {
  const rows = await sql()<{ data: unknown; created_at: Date; updated_at: Date }[]>`
    SELECT data, created_at, updated_at FROM day_responses WHERE day = ${day}`;
  const r = rows[0];
  return r ? { data: r.data, createdAt: r.created_at.toISOString(), updatedAt: r.updated_at.toISOString() } : null;
}

export async function saveResponse(day: number, data: unknown): Promise<DayResponse> {
  const rows = await sql()<{ data: unknown; created_at: Date; updated_at: Date }[]>`
    INSERT INTO day_responses (day, data) VALUES (${day}, ${sql().json(data as never)})
    ON CONFLICT (day) DO UPDATE SET data = EXCLUDED.data, updated_at = now()
    RETURNING data, created_at, updated_at`;
  const r = rows[0];
  return { data: r.data, createdAt: r.created_at.toISOString(), updatedAt: r.updated_at.toISOString() };
}

export async function clearResponse(day: number) {
  await sql()`DELETE FROM day_responses WHERE day = ${day}`;
}
