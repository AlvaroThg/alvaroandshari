import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { getDayRow, parseDay } from "@/server/days";
import { clearResponse, getResponse, saveResponse } from "@/server/responses";
import { hidePicks, parseChoiceData, type ChoiceData } from "@/lib/responses";

async function admin(params: Promise<{ day: string }>) {
  const user = await currentUser();
  if (user?.role !== "admin") return { error: NextResponse.json({ error: "No autorizado" }, { status: 401 }) };
  const day = parseDay((await params).day);
  if (!day) return { error: NextResponse.json({ error: "Día inválido" }, { status: 404 }) };
  return { day };
}

// Lo que ella mandó. En «elige entre dos», sin sus elecciones mientras no hayas adivinado.
export async function GET(_req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await admin(params);
  if ("error" in g) return g.error;
  const r = await getResponse(g.day);
  const type = (await getDayRow(g.day))?.type;
  if (r && type === "eleccion") {
    const d = parseChoiceData(r.data);
    if (d) return NextResponse.json({ response: { ...r, data: hidePicks(d) } });
  }
  return NextResponse.json({ response: r });
}

// Tus respuestas en «elige entre dos»: una sola vez, y sobre la versión de sus preguntas que viste.
export async function PUT(req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await admin(params);
  if ("error" in g) return g.error;
  if ((await getDayRow(g.day))?.type !== "eleccion") return NextResponse.json({ error: "Este día no es «Elige entre dos»" }, { status: 400 });
  const r = await getResponse(g.day);
  const d = parseChoiceData(r?.data);
  if (!r || !d) return NextResponse.json({ error: "Ella todavía no escribió sus preguntas" }, { status: 404 });
  if (d.guessedAt) return NextResponse.json({ error: "Ya adivinaste este día" }, { status: 409 });
  const body = (await req.json().catch(() => ({}))) as { guesses?: unknown; updatedAt?: unknown };
  if (body.updatedAt !== r.updatedAt) return NextResponse.json({ error: "Ella cambió sus preguntas mientras adivinabas. Recarga y vuelve a intentarlo." }, { status: 409 });
  const guesses = Array.isArray(body.guesses) ? body.guesses : [];
  if (guesses.length !== d.rounds.length || guesses.some((x) => x !== "a" && x !== "b")) {
    return NextResponse.json({ error: "Responde todas las preguntas" }, { status: 400 });
  }
  const data: ChoiceData = { rounds: d.rounds.map((x, i) => ({ ...x, guess: guesses[i] as "a" | "b" })), guessedAt: new Date().toISOString() };
  return NextResponse.json({ response: await saveResponse(g.day, data) });
}

// Borra todo lo de ese día (para que vuelva a empezar desde cero).
export async function DELETE(_req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await admin(params);
  if ("error" in g) return g.error;
  await clearResponse(g.day);
  return NextResponse.json({ ok: true });
}
