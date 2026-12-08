import { sql } from "./db";

export const MAX_ANSWER = 10_000;

export type Answer = { answer: string; createdAt: string; updatedAt: string; reply: string | null; replyAt: string | null };

type Row = { answer: string; created_at: Date; updated_at: Date; reply: string | null; reply_at: Date | null };
const toAnswer = (r: Row): Answer => ({
  answer: r.answer,
  createdAt: r.created_at.toISOString(),
  updatedAt: r.updated_at.toISOString(),
  reply: r.reply,
  replyAt: r.reply_at?.toISOString() ?? null,
});

export async function getAnswer(day: number): Promise<Answer | null> {
  const rows = await sql()<Row[]>`SELECT answer, created_at, updated_at, reply, reply_at FROM answers WHERE day = ${day}`;
  return rows[0] ? toAnswer(rows[0]) : null;
}

// Respuesta de Shari (la primera vez la crea; después la actualiza y conserva la fecha original).
export async function saveAnswer(day: number, text: string): Promise<Answer> {
  const rows = await sql()<Row[]>`
    INSERT INTO answers (day, answer) VALUES (${day}, ${text})
    ON CONFLICT (day) DO UPDATE SET answer = EXCLUDED.answer, updated_at = now()
    RETURNING answer, created_at, updated_at, reply, reply_at`;
  return toAnswer(rows[0]);
}

// Respuesta de Alvaro a lo que ella escribió (vacío = quitarla).
export async function saveReply(day: number, reply: string): Promise<Answer | null> {
  const text = reply.trim() || null;
  const rows = await sql()<Row[]>`
    UPDATE answers SET reply = ${text}, reply_at = ${text ? new Date() : null} WHERE day = ${day}
    RETURNING answer, created_at, updated_at, reply, reply_at`;
  return rows[0] ? toAnswer(rows[0]) : null;
}
