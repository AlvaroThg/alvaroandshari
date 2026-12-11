import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { parseDay } from "@/server/days";
import { clearResponse, getResponse } from "@/server/responses";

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
  return NextResponse.json({ response: await getResponse(g.day) });
}

// Borra lo que eligió (para que vuelva a jugar desde cero).
export async function DELETE(_req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await admin(params);
  if ("error" in g) return g.error;
  await clearResponse(g.day);
  return NextResponse.json({ ok: true });
}
