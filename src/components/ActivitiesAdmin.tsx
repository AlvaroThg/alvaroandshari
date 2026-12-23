"use client";
import { useCallback, useEffect, useState } from "react";
import { formatIsoLong, type Ticket } from "@/lib/activities";

type Form = { title: string; color: "dorado" | "rojo"; fixedDate: string; note: string; blockFrom: string; blockTo: string };
const EMPTY: Form = { title: "", color: "rojo", fixedDate: "", note: "", blockFrom: "", blockTo: "" };
const toForm = (t: Ticket): Form => ({ title: t.title, color: t.color, fixedDate: t.fixedDate ?? "", note: t.note ?? "", blockFrom: t.blockFrom ?? "", blockTo: t.blockTo ?? "" });

function Fields({ f, set }: { f: Form; set: (f: Form) => void }) {
  return (
    <div className="form">
      <div className="two">
        <label>Actividad<input value={f.title} placeholder="Día de patinar" onChange={(e) => set({ ...f, title: e.target.value })} /></label>
        <label>Color del vale
          <select value={f.color} onChange={(e) => set({ ...f, color: e.target.value as Form["color"] })}>
            <option value="rojo">Rojo</option>
            <option value="dorado">Dorado</option>
          </select>
        </label>
      </div>
      <div className="two">
        <label>Fecha fija (opcional: si la tiene, no se elige en el calendario)<input type="date" value={f.fixedDate} onChange={(e) => set({ ...f, fixedDate: e.target.value })} /></label>
        <label>Recordatorio que verá en el vale (opcional)<input value={f.note} onChange={(e) => set({ ...f, note: e.target.value })} /></label>
      </div>
      <div className="two">
        <label>Días de viaje: ninguna cita se puede agendar desde (opcional)<input type="date" value={f.blockFrom} onChange={(e) => set({ ...f, blockFrom: e.target.value })} /></label>
        <label>…hasta<input type="date" value={f.blockTo} onChange={(e) => set({ ...f, blockTo: e.target.value })} /></label>
      </div>
    </div>
  );
}

// Frasco de actividades en el panel: lo que hay dentro, lo que ya salió (y cuándo) y sus fechas.
export default function ActivitiesAdmin() {
  const [items, setItems] = useState<Ticket[]>([]);
  const [add, setAdd] = useState<Form>(EMPTY);
  const [edit, setEdit] = useState<{ id: number; f: Form } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [dates, setDates] = useState<Record<number, string>>({}); // fecha que se está eligiendo para cada vale
  const load = useCallback(async () => {
    const r = await fetch("/api/admin/activities");
    if (r.ok) setItems((await r.json()).tickets);
  }, []);
  useEffect(() => { load(); }, [load]);
  const send = async (url: string, method: string, body: unknown) => {
    const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    setMsg(r.ok ? "Guardado ✓" : d.error || "Error");
    if (r.ok) load();
    return r.ok;
  };
  const payload = (f: Form) => ({ ...f, fixedDate: f.fixedDate || null, blockFrom: f.blockFrom || null, blockTo: f.blockTo || null });
  return (
    <section className="hand-editor">
      <h2>Frasco de actividades (días de ruleta: 5, 13, 19 y 23)</h2>
      <p className="lead">Cada vale sale una sola vez. Si tiene fecha fija, solo puede salir hasta esa fecha. Cuando ya salió, puedes cambiarle la fecha aquí (cualquier día) o desde el frasco (con las mismas reglas que Shari).</p>
      {msg && <p className="builder-msg" role="status">{msg}</p>}
      {items.map((t) => (
        <div key={t.id} className="admin-row" style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
          <div className="meta">
            <span className="pill" style={{ background: t.color === "dorado" ? "#f4e2b0" : "#f6d3d8" }}>{t.color}</span>
            <strong style={{ color: "var(--ink)" }}>{t.title}</strong>
            {t.fixedDate && <span className="pill">fecha fija: {formatIsoLong(t.fixedDate)}</span>}
            {t.blockFrom && t.blockTo && <span className="pill warn">viaje (bloquea todas): {t.blockFrom} → {t.blockTo}</span>}
            {t.draw ? (
              <span className="pill ok">
                Salió el día {t.draw.day} ({t.draw.mode === "ruleta" ? "ruleta" : "la eligió ella"})
                {t.draw.scheduledDate ? ` · agendado: ${formatIsoLong(t.draw.scheduledDate)}` : " · sin fecha"}
              </span>
            ) : (
              <span className="pill">en el frasco</span>
            )}
          </div>
          {t.draw && edit?.id !== t.id && (
            <div className="actions">
              <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                Fecha del vale
                <input type="date" value={dates[t.id] ?? t.draw.scheduledDate ?? ""} onChange={(e) => setDates({ ...dates, [t.id]: e.target.value })} />
              </label>
              <button className="btn" disabled={!(dates[t.id] ?? "") || dates[t.id] === t.draw.scheduledDate}
                onClick={async () => (await send(`/api/admin/activities/${t.id}`, "PUT", { schedule: dates[t.id] })) && setDates(({ [t.id]: _, ...rest }) => rest)}>
                Guardar fecha
              </button>
              {t.draw.scheduledDate && (
                <button className="btn light" onClick={() => window.confirm("¿Quitar la fecha? El vale queda «por agendar» y Shari podrá elegirla.") && send(`/api/admin/activities/${t.id}`, "PUT", { schedule: null })}>
                  Quitar fecha
                </button>
              )}
            </div>
          )}
          {edit?.id === t.id ? (
            <>
              <Fields f={edit.f} set={(f) => setEdit({ id: t.id, f })} />
              <div className="actions">
                <button className="btn" onClick={async () => (await send(`/api/admin/activities/${t.id}`, "PUT", payload(edit.f))) && setEdit(null)}>Guardar</button>
                <button className="btn light" onClick={() => setEdit(null)}>Cancelar</button>
              </div>
            </>
          ) : (
            <div className="actions">
              <button className="btn light" onClick={() => setEdit({ id: t.id, f: toForm(t) })}>Editar</button>
              {t.draw && <button className="btn light" onClick={() => window.confirm("¿Devolver este vale al frasco? Se borra el resultado de ese día.") && send(`/api/admin/activities/${t.id}`, "PUT", { resetDraw: true })}>Devolver al frasco</button>}
              <button className="btn red" onClick={() => window.confirm(`¿Borrar «${t.title}»?`) && fetch(`/api/admin/activities/${t.id}`, { method: "DELETE" }).then(load)}>Borrar</button>
            </div>
          )}
        </div>
      ))}
      <details open={items.length === 0}>
        <summary>Añadir actividad</summary>
        <Fields f={add} set={setAdd} />
        <div className="actions">
          <button className="btn" onClick={async () => (await send("/api/admin/activities", "POST", payload(add))) && setAdd(EMPTY)}>Añadir al frasco</button>
        </div>
      </details>
    </section>
  );
}
