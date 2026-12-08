import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { parseDay } from "@/server/days";
import { getAnswer, saveReply } from "@/server/answers";

async function admin(params: Promise<{ day: string }>) {
  const user = await currentUser();
  if (user?.role !== "admin") return { error: NextResponse.json({ error: "No autorizado" }, { status: 401 }) };
  const day = parseDay((await params).day);
  if (!day) return { error: NextResponse.json({ error: "Día inválido" }, { status: 404 }) };
  return { day };
}

export async function GET(_req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await admin(params);
  if ("error" in g) return g.error;
  return NextResponse.json({ answer: await getAnswer(g.day) });
}

// Alvaro le contesta (se le muestra debajo de su respuesta).
export async function PUT(req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await admin(params);
  if ("error" in g) return g.error;
  const { reply } = (await req.json().catch(() => ({}))) as { reply?: unknown };
  if (typeof reply !== "string" || reply.length > 10_000) return NextResponse.json({ error: "Respuesta inválida" }, { status: 400 });
  const a = await saveReply(g.day, reply);
  if (!a) return NextResponse.json({ error: "Ella todavía no respondió" }, { status: 409 });
  return NextResponse.json({ answer: a });
}
