import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { getDayRow, isUnlocked, parseDay } from "@/server/days";
import { MAX_ANSWER, getAnswer, saveAnswer } from "@/server/answers";

async function guard(params: Promise<{ day: string }>) {
  const user = await currentUser();
  if (!user) return { error: NextResponse.json({ error: "No autorizado" }, { status: 401 }) };
  const day = parseDay((await params).day);
  if (!day) return { error: NextResponse.json({ error: "Día inválido" }, { status: 404 }) };
  if (user.role !== "admin") {
    const row = await getDayRow(day);
    if (!isUnlocked(day) || row?.type !== "pregunta") return { error: NextResponse.json({ error: "Todavía no" }, { status: 403 }) };
  }
  return { user, day };
}

// Lo que ella ya respondió (y la respuesta de Alvaro, si hay).
export async function GET(_req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await guard(params);
  if ("error" in g) return g.error;
  return NextResponse.json({ answer: await getAnswer(g.day) });
}

// Ella envía o corrige su respuesta. Como admin es solo vista previa (no se guarda).
export async function POST(req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await guard(params);
  if ("error" in g) return g.error;
  const { text } = (await req.json().catch(() => ({}))) as { text?: unknown };
  const clean = typeof text === "string" ? text.trim() : "";
  if (!clean) return NextResponse.json({ error: "Escribe algo antes de enviarlo" }, { status: 400 });
  if (clean.length > MAX_ANSWER) return NextResponse.json({ error: "Es demasiado largo (máximo 10 000 caracteres)" }, { status: 400 });
  if (g.user.role === "admin") {
    const now = new Date().toISOString();
    return NextResponse.json({ preview: true, answer: { answer: clean, createdAt: now, updatedAt: now, reply: null, replyAt: null } });
  }
  return NextResponse.json({ answer: await saveAnswer(g.day, clean) });
}
