import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { clearTree } from "@/server/settings";

// Reinicia el árbol de Shari: su página vuelve a la cuadrícula hasta que lo arme otra vez.
export async function DELETE() {
  const user = await currentUser();
  if (user?.role !== "admin") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  await clearTree();
  return NextResponse.json({ ok: true });
}
