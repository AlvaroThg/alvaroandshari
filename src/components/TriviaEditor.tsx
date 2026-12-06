"use client";
import { useEffect, useState } from "react";
import type { DayContent } from "@/lib/calendar";
import { DEFAULT_TRIVIA_SETTINGS, parseTriviaText, type TriviaAnswer, type TriviaQ, type TriviaSettings } from "@/lib/trivia";

type Attempt = { id: number; score: number; total: number; answers: TriviaAnswer[]; at: string };
const EXAMPLE = `1. ¿Dónde fue nuestra primera cita?
Opciones: opción A, opción B, opción C, opción D
Correcto: opción A
Recuerdo: lo que quieres que lea después de responder
Pista: una ayudita`;

const blankQ = (): TriviaQ => ({ q: "", options: ["", "", "", ""], correct: 0, memory: "", hint: "" });
const pad4 = (o: string[]) => [...o, "", "", "", ""].slice(0, 4);

// Editor de un día de trivia en el panel: pegar en el formato del chat, ajustar pregunta por pregunta y ver resultados.
export default function TriviaEditor({ day, content, setContent }: { day: number; content: DayContent; setContent: (c: DayContent) => void }) {
  const questions: TriviaQ[] = Array.isArray(content.questions) ? (content.questions as TriviaQ[]) : [];
  const [paste, setPaste] = useState("");
  const [report, setReport] = useState<string[] | null>(null);
  const [attempts, setAttempts] = useState<Attempt[] | null>(null);

  useEffect(() => {
    fetch(`/api/admin/trivia/${day}`).then((r) => (r.ok ? r.json() : null)).then((d) => d && setAttempts(d.attempts)).catch(() => {});
  }, [day]);

  const setQs = (qs: TriviaQ[]) => setContent({ ...content, questions: qs });
  const setQ = (k: number, patch: Partial<TriviaQ>) => setQs(questions.map((q, j) => (j === k ? { ...q, ...patch } : q)));
  const move = (k: number, d: number) => {
    const qs = [...questions];
    const [x] = qs.splice(k, 1);
    qs.splice(k + d, 0, x);
    setQs(qs);
  };

  function importText() {
    const { questions: qs, problems } = parseTriviaText(paste);
    if (qs.length) setQs(qs);
    setReport([qs.length ? `Importé ${qs.length} ${qs.length === 1 ? "pregunta" : "preguntas"}. Revisa abajo y pulsa «Guardar».` : "No importé nada.", ...problems]);
  }

  const first = attempts?.[0];
  return (
    <div className="form trivia-editor">
      <div>
        <label>Título (opcional)<input value={String(content.title ?? "")} placeholder="¿Cuánto sabes de nosotros?" onChange={(e) => setContent({ ...content, title: e.target.value })} /></label>
      </div>
      <SharedSettings />
      <label>Introducción (opcional)<textarea value={String(content.intro ?? "")} onChange={(e) => setContent({ ...content, intro: e.target.value })} /></label>

      <details open={questions.length === 0}>
        <summary>Pegar preguntas como texto (reemplaza las de abajo)</summary>
        <textarea rows={9} value={paste} placeholder={EXAMPLE} onChange={(e) => setPaste(e.target.value)} />
        <div className="actions">
          <button className="btn light" disabled={!paste.trim()} onClick={importText}>Importar</button>
        </div>
        {report && <ul className="tv-report">{report.map((r, k) => <li key={k}>{r}</li>)}</ul>}
      </details>

      {questions.map((q, k) => {
        const opts = pad4(q.options ?? []);
        return (
          <fieldset key={k} className="tv-edit">
            <legend>Pregunta {k + 1}</legend>
            <label>Pregunta<input value={q.q} onChange={(e) => setQ(k, { q: e.target.value })} /></label>
            <div className="tv-edit-opts">
              {opts.map((o, j) => (
                <label key={j} className="tv-edit-opt">
                  <input type="radio" name={`c-${day}-${k}`} checked={q.correct === j} onChange={() => setQ(k, { correct: j })} title="Respuesta correcta" />
                  <input value={o} placeholder={`Opción ${"ABCD"[j]}${j > 1 ? " (opcional)" : ""}`} onChange={(e) => setQ(k, { options: opts.map((x, m) => (m === j ? e.target.value : x)) })} />
                </label>
              ))}
            </div>
            <small style={{ color: "var(--mute)" }}>El círculo marcado es la respuesta correcta. En el juego se barajan.</small>
            <label>Recuerdo (se muestra después de responder)<textarea value={q.memory ?? ""} onChange={(e) => setQ(k, { memory: e.target.value })} /></label>
            <label>Pista (comodín)<input value={q.hint ?? ""} onChange={(e) => setQ(k, { hint: e.target.value })} /></label>
            <div className="actions">
              <button className="btn light" disabled={k === 0} onClick={() => move(k, -1)}>↑</button>
              <button className="btn light" disabled={k === questions.length - 1} onClick={() => move(k, 1)}>↓</button>
              <button className="btn red" onClick={() => window.confirm(`¿Borrar la pregunta ${k + 1}?`) && setQs(questions.filter((_, j) => j !== k))}>Borrar</button>
            </div>
          </fieldset>
        );
      })}
      <div className="actions">
        <button className="btn light" onClick={() => setQs([...questions, blankQ()])}>Añadir pregunta</button>
      </div>

      <div className="tv-results">
        <b>Resultados de Shari:</b>{" "}
        {!attempts ? "…" : !first ? "todavía no jugó." : (
          <>
            primer intento <b>{first.score} de {first.total}</b> ({new Date(first.at).toLocaleString("es-BO", { timeZone: "America/La_Paz", dateStyle: "short", timeStyle: "short" })})
            {attempts.length > 1 && <> · jugó {attempts.length} veces (mejor: {Math.max(...attempts.map((a) => a.score))})</>}
            <ol>
              {first.answers.map((a, k) => (
                <li key={k}>{a.q} → <b style={{ color: a.ok ? "var(--green)" : "var(--red)" }}>{a.chosen ?? "sin responder"}</b>{!a.ok && <> (era {a.correct})</>}</li>
              ))}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}

// Ajustes que valen para TODAS las trivias (se guardan aparte, con su propio botón).
function SharedSettings() {
  const [s, setS] = useState<TriviaSettings>(DEFAULT_TRIVIA_SETTINGS);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/admin/trivia").then((r) => (r.ok ? r.json() : null)).then((d) => d && setS(d)).catch(() => {});
  }, []);
  async function save() {
    const r = await fetch("/api/admin/trivia", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s) });
    if (r.ok) setS(await r.json());
    setMsg(r.ok ? "Guardado ✓" : "Error al guardar");
  }
  return (
    <fieldset className="tv-edit">
      <legend>Para todas las trivias</legend>
      <div className="two">
        <label>Premio acumulado (se descubre al terminar la última trivia)<input value={s.prize} placeholder="Un helado en…" onChange={(e) => setS({ ...s, prize: e.target.value })} /></label>
        <label>Aciertos necesarios sumando todas las trivias<input type="number" min={0} max={100} value={s.prizeMin} onChange={(e) => setS({ ...s, prizeMin: Number(e.target.value) })} /></label>
      </div>
      <label>Tu número para el comodín de la llamada (con código de país; si lo dejas vacío no aparece)<input type="tel" value={s.phone} placeholder="+591…" onChange={(e) => setS({ ...s, phone: e.target.value })} /></label>
      <div className="actions">
        <button className="btn light" onClick={save}>Guardar ajustes de las trivias</button>
        {msg && <span>{msg}</span>}
      </div>
    </fieldset>
  );
}
