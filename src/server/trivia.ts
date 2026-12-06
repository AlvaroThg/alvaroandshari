import { sql } from "./db";
import { getDayRow } from "./days";
import { cleanTrivia, type TriviaAnswer } from "@/lib/trivia";

export type Attempt = { id: number; score: number; total: number; answers: TriviaAnswer[]; at: string };

export async function triviaQuestions(day: number) {
  const row = await getDayRow(day);
  return row?.type === "trivia" ? cleanTrivia((row.content as { questions?: unknown })?.questions) : [];
}

export async function listAttempts(day: number): Promise<Attempt[]> {
  const rows = await sql()<{ id: number; score: number; total: number; answers: TriviaAnswer[]; created_at: Date }[]>`
    SELECT id, score, total, answers, created_at FROM trivia_attempts WHERE day = ${day} ORDER BY created_at, id`;
  return rows.map((r) => ({ id: r.id, score: r.score, total: r.total, answers: r.answers, at: r.created_at.toISOString() }));
}

// Corrige en el servidor con las preguntas guardadas. `picks[i]` es el texto de la opción elegida (o null).
export async function gradeTrivia(day: number, picks: unknown[]) {
  const qs = await triviaQuestions(day);
  const answers: TriviaAnswer[] = qs.map((q, i) => {
    const chosen = typeof picks[i] === "string" && q.options.includes(picks[i] as string) ? (picks[i] as string) : null;
    const correct = q.options[q.correct];
    return { q: q.q, chosen, correct, ok: chosen === correct };
  });
  return { answers, score: answers.filter((a) => a.ok).length, total: qs.length };
}

export async function saveAttempt(day: number, g: { answers: TriviaAnswer[]; score: number; total: number }) {
  await sql()`INSERT INTO trivia_attempts (day, answers, score, total) VALUES (${day}, ${sql().json(g.answers as never)}, ${g.score}, ${g.total})`;
}
