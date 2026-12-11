"use client";
import { useEffect, useState } from "react";
import type { DayContent } from "@/lib/calendar";
import { categoriesToText, cleanCategories, cleanRounds, parseCategoriesText, parseRoundsText, type ChoicePick, type ChoiceRound, type PlanPick } from "@/lib/responses";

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

// «Elige entre dos»: rondas A / B y lo que tú crees que va a elegir.
export function ChoiceEditor({ content, setContent }: Props) {
  const rounds: ChoiceRound[] = Array.isArray(content.rounds) ? (content.rounds as ChoiceRound[]) : [];
  const [bulk, setBulk] = useState("");
  const set = (rs: ChoiceRound[]) => setContent({ ...content, rounds: rs });
  const upd = (i: number, patch: Partial<ChoiceRound>) => set(rounds.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const valid = cleanRounds(rounds).length;
  const guessed = rounds.filter((r) => r.guess).length;

  return (
    <>
      <Text k="title" label="Título (opcional)" placeholder="¿Esto o aquello?" content={content} setContent={setContent} />
      <Text k="intro" label="Texto antes de empezar (opcional)" area placeholder="Te voy a hacer unas preguntas rápidas…" content={content} setContent={setContent} />
      <fieldset className="voice-rec">
        <legend>Rondas ({valid}) · marcaste tu apuesta en {guessed}</legend>
        <small style={{ color: "var(--mute)" }}>En cada ronda toca la opción que crees que va a elegir ella: al final verá cuántas acertaste.</small>
        {rounds.map((r, i) => (
          <div key={i} className="choice-ed-row">
            <span className="choice-ed-n">{i + 1}</span>
            <input value={r.a} placeholder="Opción A" onChange={(e) => upd(i, { a: e.target.value })} />
            <input value={r.b} placeholder="Opción B" onChange={(e) => upd(i, { b: e.target.value })} />
            <div className="choice-ed-guess" role="radiogroup" aria-label={`Tu apuesta en la ronda ${i + 1}`}>
              {(["a", "b"] as const).map((s) => (
                <button key={s} type="button" className={r.guess === s ? "on" : ""} onClick={() => upd(i, { guess: r.guess === s ? null : s })} aria-pressed={r.guess === s}>
                  {s.toUpperCase()}
                </button>
              ))}
            </div>
            <button type="button" className="btn-alt" onClick={() => set(rounds.filter((_, j) => j !== i))} aria-label={`Quitar ronda ${i + 1}`}>✕</button>
          </div>
        ))}
        <div className="actions">
          <button type="button" className="btn light" onClick={() => set([...rounds, { a: "", b: "", guess: null }])}>+ Añadir ronda</button>
        </div>
        <label>
          Pegar varias de golpe (una por línea, separadas con «/»). Se agregan al final.
          <textarea className="short" value={bulk} placeholder={"Playa / Montaña\nPizza / Hamburguesa"} onChange={(e) => setBulk(e.target.value)} />
        </label>
        <div className="actions">
          <button type="button" className="btn light" disabled={!parseRoundsText(bulk).length} onClick={() => { set([...rounds, ...parseRoundsText(bulk)]); setBulk(""); }}>
            Agregar {parseRoundsText(bulk).length || ""} rondas
          </button>
        </div>
      </fieldset>
      <Text k="ending" label="Mensaje al final, debajo del resultado (opcional)" area content={content} setContent={setContent} />
      <Text k="signature" label="Firma (opcional)" content={content} setContent={setContent} />
    </>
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
      {cats.length > 0 && (
        <small style={{ color: "var(--mute)" }}>
          {cats.length} pasos: {cats.map((c) => `${c.name} (${c.options.length})`).join(" · ")}
        </small>
      )}
      <Text k="note" label="Mensaje cuando lo envía (opcional)" area placeholder="Recibido. Yo me encargo del resto 😌" content={content} setContent={setContent} />
      <Text k="signature" label="Firma (opcional)" content={content} setContent={setContent} />
    </>
  );
}

// Lo que eligió Shari en «Elige entre dos» o «Tú eliges el plan».
export function ResponseAdmin({ day, type }: { day: number; type: "eleccion" | "plan" }) {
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

  const rows = Array.isArray(r?.data) ? r.data : [];
  let body: React.ReactNode = null;
  if (type === "eleccion") {
    const picks = rows as ChoicePick[];
    const g = picks.filter((p) => p.guess);
    const hits = g.filter((p) => p.guess === p.pick).length;
    body = (
      <>
        {g.length > 0 && <p style={{ margin: 0 }}><b>Acertaste {hits} de {g.length}</b></p>}
        <ul className="choice-list">
          {picks.map((p, n) => (
            <li key={n}>
              <span className={p.pick === "a" ? "on" : ""}>{p.a}</span>
              <i>o</i>
              <span className={p.pick === "b" ? "on" : ""}>{p.b}</span>
              {p.guess && <b className={p.guess === p.pick ? "hit" : "miss"}>{p.guess === p.pick ? "✓" : "✗"}</b>}
            </li>
          ))}
        </ul>
      </>
    );
  } else {
    body = (
      <ul className="plan-review static">
        {(rows as PlanPick[]).map((p, n) => (
          <li key={n}><span className="plan-name">{p.name}</span> <span className="plan-val">{p.value}{p.custom && " ✏️"}</span></li>
        ))}
      </ul>
    );
  }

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
            {type === "plan" && " · ✏️ = lo escribió ella"}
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
