import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { scheduleTicket } from "@/server/activities";

// Shari agenda la fecha de una cita del frasco. Como admin es solo vista previa.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { date } = (await req.json().catch(() => ({}))) as { date?: string };
  if (user.role === "admin") return NextResponse.json({ ok: true, preview: true });
  const err = await scheduleTicket(Number((await params).id), String(date ?? ""));
  if (err) return NextResponse.json({ error: err }, { status: 400 });
  return NextResponse.json({ ok: true });
}
