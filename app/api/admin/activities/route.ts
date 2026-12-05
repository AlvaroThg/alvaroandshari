import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { sql } from "@/server/db";
import { listTickets } from "@/server/activities";
import { parseActivityInput } from "../activityInput";

export async function GET() {
  const user = await currentUser();
  if (user?.role !== "admin") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  return NextResponse.json({ tickets: await listTickets() });
}

export async function POST(req: Request) {
  const user = await currentUser();
  if (user?.role !== "admin") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const a = parseActivityInput(await req.json().catch(() => null));
  if (!a) return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
  await sql()`INSERT INTO activities (title, color, fixed_date, note, block_from, block_to, position)
    VALUES (${a.title}, ${a.color}, ${a.fixedDate}, ${a.note}, ${a.blockFrom}, ${a.blockTo}, (SELECT coalesce(max(position), 0) + 1 FROM activities))`;
  return NextResponse.json({ ok: true });
}
