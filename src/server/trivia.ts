import { sql } from "./db";
import { getDayRow } from "./days";
import { cleanTrivia, parseTriviaSettings, type TriviaAnswer, type TriviaSeries, type TriviaSettings } from "@/lib/trivia";
import { getSetting, setSetting } from "./settings";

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

export async function getTriviaSettings(): Promise<TriviaSettings> {
  return parseTriviaSettings(await getSetting("trivia"));
}

export async function saveTriviaSettings(raw: unknown) {
  const s = parseTriviaSettings(raw);
  await setSetting("trivia", s);
  return s;
}

// Premio acumulado: suma el primer intento de cada día de trivia. `preview` sustituye el puntaje
// de un día que Shari todavía no jugó (vista previa de admin).
export async function triviaSeries(day: number, preview?: { score: number }): Promise<TriviaSeries> {
  const db = sql();
  const rows = await db<{ day: number; content: { questions?: unknown } }[]>`SELECT day, content FROM days WHERE type = 'trivia' ORDER BY day`;
  const firsts = await db<{ day: number; score: number }[]>`
    SELECT DISTINCT ON (day) day, score FROM trivia_attempts ORDER BY day, created_at, id`;
  const days = rows.map((r) => {
    const f = firsts.find((x) => x.day === r.day);
    const score = f ? f.score : preview && r.day === day ? preview.score : null;
    return { day: r.day, total: cleanTrivia(r.content?.questions).length, score };
  });
  const s = await getTriviaSettings();
  const lastDay = days.length ? days[days.length - 1].day : null;
  const correct = days.reduce((a, d) => a + (d.score ?? 0), 0);
  const complete = days.length > 0 && days.every((d) => d.score !== null);
  const isLast = lastDay === day;
  const won = isLast && complete && !!s.prize && correct >= s.prizeMin;
  return {
    days, lastDay, isLast, correct, totalQ: days.reduce((a, d) => a + d.total, 0),
    min: s.prizeMin, hasPrize: !!s.prize, complete, won, ...(won ? { prize: s.prize } : {}),
  };
}
