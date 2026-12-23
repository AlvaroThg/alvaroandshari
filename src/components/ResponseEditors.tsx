"use client";
import { useCallback, useEffect, useState } from "react";
import type { DayContent } from "@/lib/calendar";
import { DEFAULT_PLAN, categoriesToText, choiceScore, cleanCategories, parseCategoriesText, parseChoiceData, type ChoiceData, type PlanPick } from "@/lib/responses";

type Props = { content: DayContent; setContent: (c: DayContent) => void };
const fmt = (iso: string) => new Date(iso).toLocaleString("es-BO", { timeZone: "America/La_Paz", dateStyle: "medium", timeStyle: "short" });

function Text({ k, label, area, placeholder, content, setContent }: Props & { k: string; label: string; area?: boolean; placeholder?: string }) {
  const v = String(content[k] ?? "");
  return (
    <label>
      {label}
      {area ? (
        <textarea className="short" value={v} placeholder={placeholder} onChange={(e) => setContent({ ...content, [k]: e.target.value })} />
      ) : (
        <input value={v} placeholder={placeholder} onChange={(e) => setContent({ ...content, [k]: e.target.value })} />
      )}
    </label>
  );
}

// «Tú eliges el plan»: categorías con sus opciones, escritas como texto.
export function PlanEditor({ content, setContent }: Props) {
  const [text, setText] = useState(() => categoriesToText(cleanCategories(content.categories)));
  const cats = parseCategoriesText(text);
  return (
    <>
      <Text k="title" label="Título (opcional)" placeholder="Tú eliges el plan" content={content} setContent={setContent} />
      <Text k="intro" label="Texto antes de empezar (opcional)" area placeholder="Hoy mandas tú: arma nuestra próxima cita…" content={content} setContent={setContent} />
      <label>
        Pasos y opciones: una línea por paso, «Nombre: opción, opción, opción». Ella también puede escribir su propia opción.
        <textarea
          className="short"
          style={{ minHeight: 140 }}
          value={text}
          placeholder={"Lugar: …, …, …\nComida: …, …, …\nActividad: …, …, …\nHora: …, …, …"}
          onChange={(e) => {
            setText(e.target.value);
            setContent({ ...content, categories: parseCategoriesText(e.target.value) });
          }}
        />
      </label>
      {cats.length > 0 ? (
        <small style={{ color: "var(--mute)" }}>
          {cats.length} pasos: {cats.map((c) => `${c.name} (${c.options.length})`).join(" · ")}
        </small>
      ) : (
        <small className="pill warn" style={{ whiteSpace: "normal" }}>
          {text.trim() ? "No reconozco ningún paso: cada línea necesita «Nombre: opción, opción». " : "Sin pasos propios. "}
          Mientras tanto ella verá estos pasos genéricos: {DEFAULT_PLAN.map((c) => c.name).join(", ")}.
        </small>
      )}
      <Text k="note" label="Mensaje cuando lo envía (opcional)" area placeholder="Recibido. Yo me encargo del resto 😌" content={content} setContent={setContent} />
      <Text k="signature" label="Firma (opcional)" content={content} setContent={setContent} />
    </>
  );
}

// «Elige entre dos»: ella escribió las preguntas; tú adivinas sin ver lo que eligió.
export function ChoiceGuessAdmin({ day }: { day: number }) {
  const [r, setR] = useState<{ data: ChoiceData; updatedAt: string; createdAt: string } | null | undefined>(undefined);
  const [guesses, setGuesses] = useState<("a" | "b" | null)[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setMsg(null);
    fetch(`/api/admin/responses/${day}`, { cache: "no-store" }).then((x) => (x.ok ? x.json() : null)).then((d) => {
      const data = parseChoiceData(d?.response?.data);
      setR(d?.response && data ? { ...d.response, data } : null);
      setGuesses(data ? data.rounds.map(() => null) : []);
    }).catch(() => setR(null));
  }, [day]);
  useEffect(load, [load]);

  async function send() {
    if (!r || guesses.some((g) => !g)) return;
    if (!confirm("¿Enviar tus respuestas? Ya no se pueden cambiar y ella verá el resultado al instante.")) return;
    setBusy(true);
    const x = await fetch(`/api/admin/responses/${day}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ guesses, updatedAt: r.updatedAt }) });
    const d = await x.json().catch(() => ({}));
    setBusy(false);
    if (!x.ok) return setMsg(d.error || "Error");
    const data = parseChoiceData(d.response?.data);
    if (data) setR({ ...d.response, data });
  }

  async function reset() {
    if (!confirm("¿Borrar sus preguntas y tus respuestas? Ella tendrá que escribirlas de nuevo.")) return;
    const x = await fetch(`/api/admin/responses/${day}`, { method: "DELETE" });
    if (x.ok) { setR(null); setGuesses([]); }
    setMsg(x.ok ? "Borrado ✓" : "Error");
  }

  const done = guesses.filter(Boolean).length;
  return (
    <fieldset className="voice-rec">
      <legend>Adivina lo que eligió Shari</legend>
      {r === undefined ? <p className="lead" style={{ margin: 0 }}>Cargando…</p> : !r ? (
        <>
          <p className="lead" style={{ margin: 0 }}>Todavía no escribió sus preguntas.</p>
          <div className="actions"><button type="button" className="btn light" onClick={load}>🔄 Actualizar</button></div>
        </>
      ) : !r.data.guessedAt ? (
        <>
          <small style={{ color: "var(--mute)" }}>
            Escribió {r.data.rounds.length} preguntas ({fmt(r.updatedAt)}). Toca lo que crees que eligió en cada una: sus respuestas no se ven hasta que envíes las tuyas.
          </small>
          <div className="guess-list">
            {r.data.rounds.map((q, i) => (
              <div key={i} className="guess-row">
                <span className="choice-ed-n">{i + 1}</span>
                {(["a", "b"] as const).map((s) => (
                  <button key={s} type="button" className={guesses[i] === s ? "on" : ""} aria-pressed={guesses[i] === s}
                    onClick={() => setGuesses((gs) => gs.map((g, j) => (j === i ? s : g)))}>
                    {q[s]}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <div className="actions">
            <button type="button" className="btn" onClick={send} disabled={busy || done < guesses.length}>
              {busy ? "Enviando…" : `Enviar mis respuestas (${done}/${guesses.length})`}
            </button>
            <button type="button" className="btn light" onClick={load}>🔄 Actualizar</button>
          </div>
        </>
      ) : (
        <>
          <p style={{ margin: 0 }}><b>Acertaste {choiceScore(r.data).hits} de {choiceScore(r.data).total}</b> · ella ya ve el resultado</p>
          <ul className="choice-list">
            {r.data.rounds.map((q, n) => {
              const hit = q.guess === q.pick;
              return (
                <li key={n}>
                  <span className={q.pick === "a" ? "on" : ""}>{q.a}</span>
                  <i>o</i>
                  <span className={q.pick === "b" ? "on" : ""}>{q.b}</span>
                  <b className={hit ? "hit" : "miss"}>{hit ? "✓" : "✗"}</b>
                  {!hit && q.guess && <em className="choice-said">Dijiste «{q[q.guess]}»</em>}
                </li>
              );
            })}
          </ul>
          <small style={{ color: "var(--mute)" }}>Subrayado: lo que eligió ella · adivinaste el {fmt(r.data.guessedAt)}</small>
        </>
      )}
      {r && (
        <div className="actions">
          <button type="button" className="btn light" onClick={reset}>Borrar todo para que empiece de nuevo</button>
        </div>
      )}
      {msg && <span>{msg}</span>}
    </fieldset>
  );
}

// Lo que eligió Shari en «Tú eliges el plan».
export function ResponseAdmin({ day }: { day: number }) {
  const [r, setR] = useState<{ data: unknown; createdAt: string; updatedAt: string } | null | undefined>(undefined);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/admin/responses/${day}`).then((x) => (x.ok ? x.json() : null)).then((d) => setR(d?.response ?? null)).catch(() => setR(null));
  }, [day]);

  async function reset() {
    if (!confirm("¿Borrar lo que eligió? Podrá jugarlo de nuevo desde cero.")) return;
    const x = await fetch(`/api/admin/responses/${day}`, { method: "DELETE" });
    if (x.ok) setR(null);
    setMsg(x.ok ? "Borrado ✓" : "Error");
  }

  const rows = Array.isArray(r?.data) ? (r.data as PlanPick[]) : [];
  const body = (
    <ul className="plan-review static">
      {rows.map((p, n) => (
        <li key={n}><span className="plan-name">{p.name}</span> <span className="plan-val">{p.value}{p.custom && " ✏️"}</span></li>
      ))}
    </ul>
  );

  return (
    <fieldset className="voice-rec">
      <legend>Lo que eligió Shari</legend>
      {r === undefined ? <p className="lead" style={{ margin: 0 }}>Cargando…</p> : !r ? (
        <p className="lead" style={{ margin: 0 }}>Todavía no eligió.</p>
      ) : (
        <>
          {body}
          <small style={{ color: "var(--mute)" }}>
            Enviado el {fmt(r.createdAt)}{r.updatedAt.slice(0, 16) !== r.createdAt.slice(0, 16) && ` · cambiado el ${fmt(r.updatedAt)}`}
            {" · ✏️ = lo escribió ella"}
          </small>
          <div className="actions">
            <button type="button" className="btn light" onClick={reset}>Borrar para que juegue de nuevo</button>
          </div>
        </>
      )}
      {msg && <span>{msg}</span>}
    </fieldset>
  );
}
