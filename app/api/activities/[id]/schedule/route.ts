import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { listTickets, scheduleTicket } from "@/server/activities";

// Agenda (o cambia) la fecha de una cita del frasco, con las mismas reglas para los dos.
// Como admin solo es vista previa si el vale todavía no salió de verdad (cuando Alvaro prueba un día de
// ruleta antes que ella); si ya salió, el cambio se guarda.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const { date } = (await req.json().catch(() => ({}))) as { date?: string };
  const id = Number((await params).id);
  const preview = user.role === "admin" && !(await listTickets()).find((t) => t.id === id)?.draw;
  const err = await scheduleTicket(id, String(date ?? ""), preview);
  if (err) return NextResponse.json({ error: err }, { status: 400 });
  return NextResponse.json({ ok: true, preview });
}
