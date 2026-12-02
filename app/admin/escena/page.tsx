import Link from "next/link";
import SceneView from "@/components/SceneView";
import { requireAdmin } from "@/server/auth";
import { listDaysFor } from "@/server/days";
import { now } from "@/server/clock";
import { env } from "@/server/env";
import { DEFAULT_TREE } from "@/lib/tree";

export const dynamic = "force-dynamic";

// Prueba de la escena del día 4 (solo admin). Usa los días reales y el árbol por defecto.
export default async function ScenePreviewPage({ searchParams }: { searchParams: Promise<{ ink?: string; regalo?: string; modo?: string }> }) {
  const user = await requireAdmin();
  const days = await listDaysFor(user);
  const sp = await searchParams;
  const ink = sp.ink !== "0";
  const mode = sp.modo === "2d" ? "2d" : "3d";
  const qs = (o: Record<string, string>) => "?" + new URLSearchParams({ ...(mode === "2d" ? { modo: "2d" } : {}), ...(ink ? {} : { ink: "0" }), ...o }).toString();
  const focus = Number(sp.regalo);
  const initialFocus = Number.isInteger(focus) && focus >= 1 && focus <= 25 ? focus : null;
  return (
    <main className="scene-page">
      <div className="scene-top">
        <Link className="ghost" href="/admin">Volver al panel</Link>
        <div className="actions">
          <Link className="ghost" href={"/admin/escena" + qs({ modo: mode === "3d" ? "2d" : "3d" })}>
            {mode === "3d" ? "Ver en 2D" : "Ver en 3D"}
          </Link>
          <Link className="ghost" href={"/admin/escena" + qs({ ink: ink ? "0" : "1" })}>
            {ink ? "Sin contorno" : "Con contorno"}
          </Link>
        </div>
      </div>
      <SceneView days={days} tree={{ ...DEFAULT_TREE, mode }} year={env.calendarYear} serverNowIso={now().toISOString()} isAdmin={user.role === "admin"} ink={ink} initialFocus={initialFocus} />
    </main>
  );
}
