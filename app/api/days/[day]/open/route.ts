import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { isUnlocked, parseDay } from "@/server/days";
import { sql } from "@/server/db";

// Registra la primera vez que Shari abre un día (las aperturas del admin no cuentan).
export async function POST(_req: Request, { params }: { params: Promise<{ day: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const day = parseDay((await params).day);
  if (!day) return NextResponse.json({ error: "Día inválido" }, { status: 404 });
  if (user.role !== "shari") return NextResponse.json({ ok: true, preview: true });
  if (!isUnlocked(day)) return NextResponse.json({ error: "Todavía no" }, { status: 403 });

  const rows = await sql()<{ opened_at: Date }[]>`
    INSERT INTO openings (day, user_id) VALUES (${day}, ${user.id})
    ON CONFLICT (day, user_id) DO UPDATE SET opened_at = openings.opened_at
    RETURNING opened_at`;
  return NextResponse.json({ ok: true, openedAt: rows[0].opened_at.toISOString() });
}
