import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { isUnlocked } from "@/server/days";
import { sql } from "@/server/db";
import { setSetting } from "@/server/settings";
import { parseTreeConfig } from "@/lib/tree";

// Guarda el árbol de Shari (el día 4 o después). Desde la cuenta de admin es solo vista previa: no se guarda.
export async function PUT(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const config = parseTreeConfig(await req.json().catch(() => null));
  if (!config) return NextResponse.json({ error: "Configuración inválida" }, { status: 400 });
  if (user.role === "admin") return NextResponse.json({ ok: true, preview: true });
  if (!isUnlocked(4)) return NextResponse.json({ error: "Todavía no es el día 4" }, { status: 403 });

  await setSetting("tree", config);
  await sql()`INSERT INTO events (user_id, day, kind, payload) VALUES (${user.id}, 4, 'tree', ${sql().json(config as never)})`;
  return NextResponse.json({ ok: true });
}
