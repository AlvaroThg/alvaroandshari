import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { sql } from "@/server/db";
import { adminSetSchedule } from "@/server/activities";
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
  // Poner, cambiar o quitar (null) la fecha agendada de un vale que ya salió
  if (body && typeof body === "object" && "schedule" in body) {
    const err = await adminSetSchedule(id, body.schedule ? String(body.schedule) : null);
    if (err) return NextResponse.json({ error: err }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  const a = parseActivityInput(body);
  if (!a) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  await sql()`UPDATE activities SET title = ${a.title}, color = ${a.color}, fixed_date = ${a.fixedDate}, note = ${a.note},
    block_from = ${a.blockFrom}, block_to = ${a.blockTo} WHERE id = ${id}`;
  // Si ya salió del frasco, el vale guarda su propia copia de la fecha: que siga a la nueva fecha fija.
  if (a.fixedDate) await sql()`UPDATE activity_draws SET scheduled_date = ${a.fixedDate}, scheduled_at = now() WHERE activity_id = ${id}`;
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (user?.role !== "admin") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  await sql()`DELETE FROM activities WHERE id = ${Number((await params).id)}`;
  return NextResponse.json({ ok: true });
}
