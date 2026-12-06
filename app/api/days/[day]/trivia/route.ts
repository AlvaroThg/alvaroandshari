import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { getDayRow, isUnlocked, parseDay } from "@/server/days";
import { gradeTrivia, listAttempts, saveAttempt } from "@/server/trivia";

async function guard(params: Promise<{ day: string }>) {
  const user = await currentUser();
  if (!user) return { error: NextResponse.json({ error: "No autorizado" }, { status: 401 }) };
  const day = parseDay((await params).day);
  if (!day) return { error: NextResponse.json({ error: "Día inválido" }, { status: 404 }) };
  if (user.role !== "admin") {
    const row = await getDayRow(day);
    if (!isUnlocked(day) || row?.type !== "trivia") return { error: NextResponse.json({ error: "Todavía no" }, { status: 403 }) };
  }
  return { user, day };
}

// Su primer intento (el que cuenta) y cuántas veces jugó.
export async function GET(_req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await guard(params);
  if ("error" in g) return g.error;
  const all = await listAttempts(g.day);
  const first = all[0] ? { score: all[0].score, total: all[0].total, at: all[0].at } : null;
  return NextResponse.json({ first, plays: all.length });
}

// Termina una partida: el servidor corrige. Como admin es solo vista previa (no se guarda).
export async function POST(req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await guard(params);
  if ("error" in g) return g.error;
  const body = (await req.json().catch(() => ({}))) as { picks?: unknown };
  const picks = Array.isArray(body.picks) ? body.picks.slice(0, 50) : [];
  const result = await gradeTrivia(g.day, picks);
  if (!result.total) return NextResponse.json({ error: "Esta trivia no tiene preguntas" }, { status: 409 });
  const preview = g.user.role === "admin";
  if (!preview) await saveAttempt(g.day, result);
  const first = (await listAttempts(g.day))[0];
  return NextResponse.json({ score: result.score, total: result.total, preview, first: first ? { score: first.score, total: first.total, at: first.at } : null });
}
