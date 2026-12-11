import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { getDayRow, isUnlocked, parseDay } from "@/server/days";
import { getResponse, saveResponse } from "@/server/responses";
import { cleanCategories, cleanRounds, type ChoicePick, type PlanPick } from "@/lib/responses";

const TYPES = ["eleccion", "plan"] as const;

async function guard(params: Promise<{ day: string }>) {
  const user = await currentUser();
  if (!user) return { error: NextResponse.json({ error: "No autorizado" }, { status: 401 }) };
  const day = parseDay((await params).day);
  if (!day) return { error: NextResponse.json({ error: "Día inválido" }, { status: 404 }) };
  const row = await getDayRow(day);
  const type = row?.type;
  if (!type || !(TYPES as readonly string[]).includes(type)) return { error: NextResponse.json({ error: "Este día no guarda respuestas" }, { status: 404 }) };
  if (user.role !== "admin" && !isUnlocked(day)) return { error: NextResponse.json({ error: "Todavía no" }, { status: 403 }) };
  return { user, day, type, content: (row.content ?? {}) as Record<string, unknown> };
}

// Lo que ella ya eligió.
export async function GET(_req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await guard(params);
  if ("error" in g) return g.error;
  return NextResponse.json({ response: await getResponse(g.day) });
}

// Guarda sus elecciones. El servidor copia el texto de cada opción desde el contenido del día.
// Como admin es solo vista previa (no se guarda).
export async function POST(req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await guard(params);
  if ("error" in g) return g.error;
  const body = (await req.json().catch(() => ({}))) as { picks?: unknown };
  const picks = Array.isArray(body.picks) ? body.picks : [];
  let data: unknown;
  if (g.type === "eleccion") {
    const rounds = cleanRounds(g.content.rounds);
    if (!rounds.length || picks.length !== rounds.length || picks.some((p) => p !== "a" && p !== "b")) {
      return NextResponse.json({ error: "Faltan elecciones" }, { status: 400 });
    }
    data = rounds.map((r, i): ChoicePick => ({ a: r.a, b: r.b, pick: picks[i] as "a" | "b", guess: r.guess ?? null }));
  } else {
    const cats = cleanCategories(g.content.categories);
    if (!cats.length || picks.length !== cats.length) return NextResponse.json({ error: "Falta elegir algo" }, { status: 400 });
    const out: PlanPick[] = [];
    for (let i = 0; i < cats.length; i++) {
      const p = (picks[i] ?? {}) as { value?: unknown; custom?: unknown };
      const value = typeof p.value === "string" ? p.value.trim().slice(0, 120) : "";
      const custom = !!p.custom;
      if (!value || (!custom && !cats[i].options.includes(value))) return NextResponse.json({ error: `Falta elegir: ${cats[i].name}` }, { status: 400 });
      out.push({ name: cats[i].name, value, custom });
    }
    data = out;
  }
  if (g.user.role === "admin") {
    const now = new Date().toISOString();
    return NextResponse.json({ preview: true, response: { data, createdAt: now, updatedAt: now } });
  }
  return NextResponse.json({ response: await saveResponse(g.day, data) });
}
