import { NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { currentUser } from "@/server/auth";
import { getDayRow, isUnlocked, parseDay } from "@/server/days";
import { drawForDay, eligible, listTickets, todayLaPaz } from "@/server/activities";

async function guard(params: Promise<{ day: string }>) {
  const user = await currentUser();
  if (!user) return { error: NextResponse.json({ error: "No autorizado" }, { status: 401 }) };
  const day = parseDay((await params).day);
  if (!day) return { error: NextResponse.json({ error: "Día inválido" }, { status: 404 }) };
  if (user.role !== "admin") {
    const row = await getDayRow(day);
    if (!isUnlocked(day) || row?.type !== "ruleta") return { error: NextResponse.json({ error: "Todavía no" }, { status: 403 }) };
  }
  return { user, day };
}

// Estado de la ruleta de ese día: lo que queda en el frasco y, si ya salió, el vale del día.
export async function GET(_req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await guard(params);
  if ("error" in g) return g.error;
  const tickets = await listTickets();
  const mine = tickets.find((t) => t.draw?.day === g.day) ?? null;
  const pool = eligible(tickets).map(({ id, title, color }) => ({ id, title, color }));
  return NextResponse.json({ today: todayLaPaz(), ticket: mine, pool, blocked: tickets.filter((t) => t.blockFrom && t.blockTo).map((t) => [t.blockFrom, t.blockTo]) });
}

// Girar (al azar) o elegir. Como admin es solo vista previa: no se guarda.
export async function POST(req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await guard(params);
  if ("error" in g) return g.error;
  const body = (await req.json().catch(() => ({}))) as { mode?: string; id?: number };
  const mode = body.mode === "elegida" ? "elegida" : "ruleta";
  if (g.user.role === "admin") {
    const pool = eligible(await listTickets());
    const t = mode === "elegida" ? pool.find((x) => x.id === body.id) : pool[randomInt(Math.max(1, pool.length))];
    if (!t) return NextResponse.json({ error: "El frasco está vacío" }, { status: 409 });
    return NextResponse.json({ preview: true, ticket: { ...t, draw: { activityId: t.id, day: g.day, mode, drawnAt: new Date().toISOString(), scheduledDate: t.fixedDate } } });
  }
  const r = await drawForDay(g.day, mode, body.id);
  if (!r.ticket) return NextResponse.json({ error: r.error ?? "No se pudo" }, { status: 409 });
  return NextResponse.json({ ticket: r.ticket });
}
