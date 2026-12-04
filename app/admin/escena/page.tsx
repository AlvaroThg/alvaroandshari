import Link from "next/link";
import SceneView from "@/components/SceneView";
import { requireAdmin } from "@/server/auth";
import { listDaysFor } from "@/server/days";
import { now } from "@/server/clock";
import { env } from "@/server/env";
import { DEFAULT_TREE } from "@/lib/tree";
import { getHand } from "@/server/settings";

export const dynamic = "force-dynamic";

// Prueba de la escena del día 4 (solo admin). Usa los días reales y el árbol por defecto.
export default async function ScenePreviewPage({ searchParams }: { searchParams: Promise<{ ink?: string; regalo?: string; modo?: string; ambiente?: string }> }) {
  const user = await requireAdmin();
  const days = await listDaysFor(user);
  const sp = await searchParams;
  const ink = sp.ink !== "0";
  const mode = sp.modo === "2d" ? "2d" : "3d";
  const ambient = (["salon", "bosque", "ciudad"] as const).find((a) => a === sp.ambiente) ?? "estudio";
  const focus = Number(sp.regalo);
  const initialFocus = Number.isInteger(focus) && focus >= 1 && focus <= 25 ? focus : null;
  return (
    <main className="scene-page">
      <div className="scene-top">
        <Link className="ghost" href="/admin">Volver al panel</Link>
      </div>
      <SceneView days={days} tree={{ ...DEFAULT_TREE, mode, ambient, ink, extras: [...DEFAULT_TREE.extras, "polaroids"] }} year={env.calendarYear} serverNowIso={now().toISOString()} isAdmin={user.role === "admin"} initialFocus={initialFocus} hand={await getHand()} />
    </main>
  );
}
