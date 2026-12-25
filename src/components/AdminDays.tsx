"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "motion/react";
import OpenModal from "./OpenModal";
import TriviaEditor from "./TriviaEditor";
import VoiceRecorder from "./VoiceRecorder";
import AnswerAdmin from "./AnswerAdmin";
import AnivEditor from "./AnivEditor";
import { ChoiceGuessAdmin, PlanEditor, ResponseAdmin } from "./ResponseEditors";
import type { HandConfig } from "@/lib/hand";
import { formatDayLong, READY_TYPES, TYPE_LABEL, type DayContent, type DayType, type DayView } from "@/lib/calendar";

type Field = { k: string; label: string; kind?: "text" | "textarea" | "check"; placeholder?: string };

const FIELDS: Partial<Record<DayType, Field[]>> = {
  carta: [
    { k: "title", label: "Saludo / título", placeholder: "Hola, linda!" },
    { k: "body", label: "Cuerpo de la carta (separa párrafos con una línea en blanco)", kind: "textarea" },
    { k: "closing", label: "Despedida", placeholder: "Con amor," },
    { k: "signature", label: "Firma (en letra manuscrita)", placeholder: "Alvaro. Tu Bonito" },
  ],
  cine: [
    { k: "ready", label: "Entradas ya compradas", kind: "check" },
    { k: "movie", label: "Película", placeholder: "Los Juegos del Hambre" },
    { k: "date", label: "Fecha", placeholder: "miércoles 2 de diciembre" },
    { k: "time", label: "Hora", placeholder: "20:30" },
    { k: "cinema", label: "Cine" },
    { k: "room", label: "Sala" },
    { k: "seats", label: "Asientos" },
    { k: "note", label: "Nota (opcional)", kind: "textarea" },
  ],
  cancion: [
    { k: "url", label: "Enlace de Spotify (en Spotify: Compartir → Copiar enlace de la canción)", placeholder: "https://open.spotify.com/track/..." },
    { k: "title", label: "Título del reverso (opcional)", placeholder: "Tu canción de hoy" },
    { k: "why", label: "Por qué te recuerda a ella", kind: "textarea" },
    { k: "song", label: "Nombre de la canción (solo si NO usas Spotify)" },
    { k: "artist", label: "Artista (solo si NO usas Spotify)" },
  ],
  arbol: [
    { k: "title", label: "Título (opcional)", placeholder: "Hoy armamos nuestro árbol" },
    { k: "body", label: "Mensaje (opcional; si lo dejas vacío explica qué va a pasar)", kind: "textarea" },
    { k: "signature", label: "Firma (opcional)" },
  ],
  voz: [
    { k: "title", label: "Título (opcional)", placeholder: "Una nota de voz para ti" },
    { k: "label", label: "Lo que dice la etiqueta del casete (opcional)", placeholder: "Para Shari ♥" },
    { k: "note", label: "Texto debajo del audio (opcional)", kind: "textarea" },
    { k: "signature", label: "Firma (opcional)" },
  ],
  pregunta: [
    { k: "question", label: "La pregunta", kind: "textarea", placeholder: "¿Qué es algo que nunca te he dicho que te gustaría escuchar?" },
    { k: "hint", label: "Aclaración debajo de la pregunta (opcional)", placeholder: "Sin límite: cuéntame todo" },
    { k: "title", label: "Título (opcional)", placeholder: "Una pregunta para ti" },
  ],
  rasca: [
    { k: "prize", label: "Lo que hay debajo del rasca (corto: es lo que sale en grande)", placeholder: "Una cena donde tú elijas" },
    { k: "detail", label: "Texto que aparece después de rascar (opcional)", kind: "textarea" },
    { k: "intro", label: "Texto antes de rascar (opcional)", placeholder: "Hoy te toca un premio escondido…" },
    { k: "title", label: "Título (opcional)", placeholder: "Rasca y gana" },
    { k: "signature", label: "Firma (opcional)" },
  ],
  eleccion: [
    { k: "intro", label: "Texto para ella antes de escribir sus preguntas (opcional)", kind: "textarea", placeholder: "Hoy las preguntas las pones tú…" },
    { k: "ending", label: "Mensaje debajo del resultado, cuando ya adivinaste (opcional)", kind: "textarea" },
    { k: "title", label: "Título (opcional)", placeholder: "¿Esto o aquello?" },
    { k: "signature", label: "Firma (opcional)" },
  ],
  puzzle: [
    { k: "intro", label: "Texto antes de empezar (opcional)", kind: "textarea", placeholder: "Esta foto se rompió en pedacitos…" },
    { k: "message", label: "Mensaje cuando lo arma (opcional)", kind: "textarea" },
    { k: "title", label: "Título (opcional)", placeholder: "Arma nuestra foto" },
    { k: "signature", label: "Firma (opcional)" },
  ],
  final: [
    { k: "title", label: "Título", placeholder: "¡Feliz Navidad!" },
    { k: "intro", label: "Texto antes del show (opcional)", kind: "textarea", placeholder: "24 días después, llegó el último. Sube el volumen…" },
    { k: "finaleSub", label: "Lo que queda escrito al final de los fuegos (opcional)", placeholder: "Gracias por estos 24 días" },
    { k: "body", label: "Tu carta (se lee después del show y va al centro del PDF con el collage de fotos)", kind: "textarea" },
    { k: "signature", label: "Firma" },
    { k: "gift", label: "Tu regalo (opcional; si lo dejas vacío, no sale la tarjeta del regalo)", kind: "textarea", placeholder: "Pídeselo a Alvaro… está más cerca de lo que crees 😉" },
  ],
};

function DayEditor({ view, days, year, onPreview }: { view: DayView; days: DayView[]; year: number; onPreview: (v: DayView) => void }) {
  const router = useRouter();
  const [type, setType] = useState<DayType>(view.type ?? "carta");
  const [content, setContent] = useState<DayContent>(view.content ?? {});
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fields = FIELDS[type];

  async function save() {
    setBusy(true);
    setMsg(null);
    const res = await fetch(`/api/admin/days/${view.day}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, content }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    setMsg(res.ok ? "Guardado ✓" : data.error || "Error al guardar");
    if (res.ok) router.refresh();
  }

  async function upload(file: File) {
    setBusy(true);
    setMsg("Subiendo foto…");
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`/api/admin/days/${view.day}/photo`, { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    setMsg(res.ok ? "Foto subida ✓" : data.error || "Error al subir");
    if (res.ok) router.refresh();
  }

  return (
    <div className="form">
      <div className="two">
        <label>
          Tipo de sorpresa
          <select value={type} onChange={(e) => setType(e.target.value as DayType)}>
            {(Object.keys(TYPE_LABEL) as DayType[]).map((t) => (
              <option key={t} value={t}>
                {TYPE_LABEL[t]}{READY_TYPES.includes(t) ? "" : " (próximamente)"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Foto del día (JPG, PNG, WEBP; se optimiza sola)
          <input type="file" accept="image/*" disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </label>
      </div>
      {type === "voz" && <VoiceRecorder day={view.day} audio={view.audio} />}
      {type === "puzzle" && !view.photo && <p className="pill warn" style={{ justifySelf: "start" }}>El puzzle usa la foto del día: súbela arriba</p>}
      {type === "puzzle" && view.photo && view.photo.w > view.photo.h && (
        <p className="pill warn" style={{ justifySelf: "start", whiteSpace: "normal" }}>
          La foto es horizontal: en el nivel de 32 piezas, las piezas quedan muy angostas en el celular. Mejor una foto vertical.
        </p>
      )}
      {type === "trivia" ? (
        <TriviaEditor day={view.day} content={content} setContent={setContent} />
      ) : type === "aniversario" ? (
        <AnivEditor day={view.day} days={days} content={content} setContent={setContent} />
      ) : type === "plan" ? (
        <PlanEditor content={content} setContent={setContent} />
      ) : fields ? (
        fields.map((f) =>
          f.kind === "check" ? (
            <label key={f.k} className="check">
              <input type="checkbox" checked={!!content[f.k]} onChange={(e) => setContent({ ...content, [f.k]: e.target.checked })} />
              {f.label}
            </label>
          ) : (
            <label key={f.k}>
              {f.label}
              {f.kind === "textarea" ? (
                <textarea value={String(content[f.k] ?? "")} placeholder={f.placeholder} onChange={(e) => setContent({ ...content, [f.k]: e.target.value })} />
              ) : (
                <input value={String(content[f.k] ?? "")} placeholder={f.placeholder} onChange={(e) => setContent({ ...content, [f.k]: e.target.value })} />
              )}
            </label>
          ),
        )
      ) : (
        <p className="pill warn" style={{ justifySelf: "start" }}>Este tipo llega en la próxima tanda</p>
      )}
      {type === "pregunta" && <AnswerAdmin day={view.day} />}
      {type === "eleccion" && <ChoiceGuessAdmin day={view.day} />}
      {type === "plan" && <ResponseAdmin day={view.day} />}
      <div className="actions">
        <button className="btn" onClick={save} disabled={busy}>Guardar</button>
        <button className="btn light" onClick={() => onPreview({ ...view, type, content })}>Vista previa (como la verá ella)</button>
        {msg && <span>{msg}</span>}
      </div>
      <small style={{ color: "var(--mute)" }}>Se desbloquea el {formatDayLong(view.day, year)} a las 00:00.</small>
    </div>
  );
}

export default function AdminDays({ days, year, hand }: { days: DayView[]; year: number; hand?: HandConfig }) {
  const [preview, setPreview] = useState<DayView | null>(null);
  const fmt = new Intl.DateTimeFormat("es-BO", { dateStyle: "short", timeStyle: "short", timeZone: "America/La_Paz" });
  return (
    <>
      {days.map((v) => (
        <div key={v.day} className="admin-row">
          <div className="d">{v.day}</div>
          <div>
            <div className="meta">
              <strong style={{ color: "var(--ink)" }}>{v.type ? TYPE_LABEL[v.type] : "—"}</strong>
              <span className={`pill ${v.unlocked ? "ok" : ""}`}>{v.unlocked ? "Desbloqueado" : "Bloqueado"}</span>
              {/* Node y el navegador formatean «p. m.» con espacios distintos: el texto es el mismo. */}
              <span className={`pill ${v.openedAt ? "ok" : v.unlocked ? "warn" : ""}`} suppressHydrationWarning>
                {v.openedAt ? `Shari lo abrió ${fmt.format(new Date(v.openedAt))}` : "Sin abrir"}
              </span>
              <span className={`pill ${v.photo ? "ok" : "warn"}`}>{v.photo ? "Con foto" : "Sin foto"}</span>
              {v.photo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="thumb" src={`/api/days/${v.day}/photo?size=thumb&v=${v.photo.v}`} alt={`Foto del día ${v.day}`} />
              )}
            </div>
            <details>
              <summary>Editar día {v.day}</summary>
              <DayEditor view={v} days={days} year={year} onPreview={setPreview} />
            </details>
          </div>
        </div>
      ))}
      <AnimatePresence>
        {preview && (
          <OpenModal key={`p${preview.day}`} hand={hand} view={preview} origin={null} firstOpen year={year} onClose={() => setPreview(null)} />
        )}
      </AnimatePresence>
    </>
  );
}
