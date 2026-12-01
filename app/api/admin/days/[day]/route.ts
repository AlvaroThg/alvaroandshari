import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { parseDay } from "@/server/days";
import { sql } from "@/server/db";
import { TYPE_LABEL, type DayType } from "@/lib/calendar";

export async function PUT(req: Request, { params }: { params: Promise<{ day: string }> }) {
  const user = await currentUser();
  if (user?.role !== "admin") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const day = parseDay((await params).day);
  if (!day) return NextResponse.json({ error: "Día inválido" }, { status: 404 });

  let body: { type?: unknown; content?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Petición inválida" }, { status: 400 });
  }
  const type = body.type as DayType;
  if (!type || !(type in TYPE_LABEL)) return NextResponse.json({ error: "Tipo inválido" }, { status: 400 });
  const content = body.content && typeof body.content === "object" ? body.content : {};
  if (JSON.stringify(content).length > 50_000) return NextResponse.json({ error: "Contenido demasiado largo" }, { status: 400 });

  await sql()`UPDATE days SET type = ${type}, content = ${sql().json(content as never)}, updated_at = now() WHERE day = ${day}`;
  return NextResponse.json({ ok: true });
}
