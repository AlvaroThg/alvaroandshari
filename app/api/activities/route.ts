import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { eligible, listTickets, todayLaPaz } from "@/server/activities";

// Vales que ya salieron del frasco (con su fecha) y cuántos quedan dentro.
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const tickets = await listTickets();
  return NextResponse.json({
    today: todayLaPaz(),
    drawn: tickets.filter((t) => t.draw),
    remaining: eligible(tickets).length,
    blocked: tickets.filter((t) => t.blockFrom && t.blockTo).map((t) => [t.blockFrom, t.blockTo]),
  });
}
