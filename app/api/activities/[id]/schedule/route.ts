import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { scheduleTicket } from "@/server/activities";

// Shari agenda la fecha de una cita del frasco. Como admin se valida igual, pero es solo vista previa.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { date } = (await req.json().catch(() => ({}))) as { date?: string };
  const preview = user.role === "admin";
  const err = await scheduleTicket(Number((await params).id), String(date ?? ""), preview);
  if (err) return NextResponse.json({ error: err }, { status: 400 });
  return NextResponse.json({ ok: true, preview });
}
