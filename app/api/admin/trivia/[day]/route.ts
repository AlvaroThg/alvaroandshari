import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { parseDay } from "@/server/days";
import { listAttempts } from "@/server/trivia";

// Para el panel: todas las partidas de Shari en ese día, con lo que respondió.
export async function GET(_req: Request, { params }: { params: Promise<{ day: string }> }) {
  const user = await currentUser();
  if (user?.role !== "admin") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const day = parseDay((await params).day);
  if (!day) return NextResponse.json({ error: "Día inválido" }, { status: 404 });
  return NextResponse.json({ attempts: await listAttempts(day) });
}
