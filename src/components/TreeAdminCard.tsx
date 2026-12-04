"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AMBIENTS, EXTRAS, FINISHES, LIGHTS, PALETTES, TOPPERS, type TreeConfig } from "@/lib/tree";

// Lo que eligió Shari en el configurador del día 4, y un botón para reiniciarlo.
export default function TreeAdminCard({ tree }: { tree: { config: TreeConfig; at: string } | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const fmt = new Intl.DateTimeFormat("es-BO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/La_Paz" });
  async function reset() {
    if (!window.confirm("¿Reiniciar el árbol de Shari? Su página volverá a la cuadrícula hasta que lo arme otra vez.")) return;
    setBusy(true);
    await fetch("/api/admin/tree", { method: "DELETE" });
    setBusy(false);
    router.refresh();
  }
  const c = tree?.config;
  return (
    <section className="hand-editor">
      <h2>Árbol de Shari (día 4)</h2>
      {!c ? (
        <p className="lead">Todavía no lo armó. Lo hará desde el regalo 4 (página <a href="/arbol">/arbol</a>; tú puedes probarla, pero como admin no se guarda).</p>
      ) : (
        <>
          <p className="lead">Lo armó (o lo cambió por última vez) el {fmt.format(new Date(tree!.at))}.</p>
          <ul className="tree-summary">
            <li><b>Vista:</b> {c.mode === "2d" ? "2D (ilustración)" : "3D"}</li>
            <li><b>Ambiente:</b> {AMBIENTS[c.ambient]}</li>
            <li><b>Bolas:</b> {PALETTES[c.palette].label} · {FINISHES[c.finish]}</li>
            <li><b>Luces:</b> {LIGHTS[c.lights].label}</li>
            <li><b>Punta:</b> {TOPPERS[c.topper]}</li>
            <li><b>Extras:</b> {c.extras.length ? c.extras.map((e) => EXTRAS[e]).join(", ") : "ninguno"}</li>
            <li><b>Contorno:</b> {c.ink ? "Sí" : "No"}</li>
          </ul>
          <button className="btn red" onClick={reset} disabled={busy}>Reiniciar árbol</button>
        </>
      )}
    </section>
  );
}
