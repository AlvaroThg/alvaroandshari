import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { sql } from "@/server/db";
import { parseActivityInput } from "../../activityInput";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (user?.role !== "admin") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const id = Number((await params).id);
  const body = await req.json().catch(() => null);
  // Reiniciar: el vale vuelve al frasco (útil para pruebas)
  if (body?.resetDraw) {
    await sql()`DELETE FROM activity_draws WHERE activity_id = ${id}`;
    return NextResponse.json({ ok: true });
  }
  const a = parseActivityInput(body);
  if (!a) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  await sql()`UPDATE activities SET title = ${a.title}, color = ${a.color}, fixed_date = ${a.fixedDate}, note = ${a.note},
    block_from = ${a.blockFrom}, block_to = ${a.blockTo} WHERE id = ${id}`;
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (user?.role !== "admin") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  await sql()`DELETE FROM activities WHERE id = ${Number((await params).id)}`;
  return NextResponse.json({ ok: true });
}
