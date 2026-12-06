import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { getTriviaSettings, saveTriviaSettings } from "@/server/trivia";

// Ajustes de todas las trivias: premio acumulado, mínimo de aciertos y número para el comodín de la llamada.
export async function GET() {
  const user = await currentUser();
  if (user?.role !== "admin") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  return NextResponse.json(await getTriviaSettings());
}

export async function PUT(req: Request) {
  const user = await currentUser();
  if (user?.role !== "admin") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Petición inválida" }, { status: 400 });
  return NextResponse.json(await saveTriviaSettings(body));
}
