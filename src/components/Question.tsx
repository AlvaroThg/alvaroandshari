"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { DayView } from "@/lib/calendar";

type Answer = { answer: string; createdAt: string; updatedAt: string; reply: string | null; replyAt: string | null };

const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat("es-BO", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "America/La_Paz" }).format(new Date(iso));

function Paragraphs({ text }: { text: string }) {
  return <>{text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p.split("\n").map((l, j, a) => <span key={j}>{l}{j < a.length - 1 && <br />}</span>)}</p>)}</>;
}

// La hoja entra al sobre, la solapa se cierra, cae el sello de lacre y el sobre sale volando.
function EnvelopeSend({ onDone }: { onDone: () => void }) {
  return (
    <div className="env-stage" aria-live="polite">
      <motion.div
        className="env-fly"
        initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 1 }}
        animate={{ x: [0, 0, 260], y: [0, -10, -320], rotate: [0, -4, 22], opacity: [1, 1, 0], scale: [1, 1.04, 0.45] }}
        transition={{ duration: 1.1, delay: 2.0, times: [0, 0.2, 1], ease: "easeIn" }}
        onAnimationComplete={onDone}
      >
        <svg viewBox="0 -110 260 290" className="env-svg" aria-hidden="true">
          <rect x={10} y={20} width={240} height={150} rx={10} fill="#e9d3b0" stroke="#2b1a12" strokeWidth={3} />
          {/* la hoja baja dentro del sobre */}
          <motion.g initial={{ y: -120 }} animate={{ y: 0 }} transition={{ delay: 0.15, duration: 0.8, ease: [0.3, 0.7, 0.3, 1] }}>
            <rect x={36} y={6} width={188} height={130} rx={4} fill="#fffdf7" stroke="#cdb89a" strokeWidth={2} />
            {[30, 48, 66, 84, 102].map((y) => <path key={y} d={`M52,${y} H${y === 102 ? 150 : 208}`} stroke="#c9d6ea" strokeWidth={2} />)}
          </motion.g>
          {/* bolsillo delantero */}
          <path d="M10,60 L130,128 L250,60 V160 Q250,170 240,170 H20 Q10,170 10,160 Z" fill="#f3e2c4" stroke="#2b1a12" strokeWidth={3} strokeLinejoin="round" />
          <path d="M10,168 L108,112 M250,168 L152,112" stroke="#d9c09a" strokeWidth={2} />
          {/* solapa: se abre hacia arriba y se cierra */}
          <motion.path
            d="M12,22 L130,104 L248,22 Z"
            fill="#e2c79c"
            stroke="#2b1a12"
            strokeWidth={3}
            strokeLinejoin="round"
            style={{ transformBox: "fill-box", transformOrigin: "50% 0%" }}
            initial={{ scaleY: -1 }}
            animate={{ scaleY: 1 }}
            transition={{ delay: 1.0, duration: 0.45, ease: "easeInOut" }}
          />
          {/* sello de lacre */}
          <motion.g style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }} initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 1.5, type: "spring", stiffness: 420, damping: 11 }}>
            <circle cx={130} cy={102} r={22} fill="#b3122b" stroke="#7d0b1e" strokeWidth={3} />
            <path d="M130,113 C119,105 117,98 122,94 C125,92 128,93 130,96 C132,93 135,92 138,94 C143,98 141,105 130,113Z" fill="#f6c9cf" />
          </motion.g>
        </svg>
      </motion.div>
      <motion.p className="env-caption" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
        Guardando tu respuesta en un sobre…
      </motion.p>
    </div>
  );
}

// Reverso de los días de «pregunta para ella».
export function QuestionDay({ view }: { view: DayView }) {
  const c = view.content ?? {};
  const question = typeof c.question === "string" ? c.question.trim() : "";
  const hint = typeof c.hint === "string" ? c.hint.trim() : "";
  const draftKey = `aas-answer-${view.day}`;
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [phase, setPhase] = useState<"loading" | "write" | "sending" | "sent">("loading");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const paper = useRef<HTMLTextAreaElement>(null);

  // Al corregir, el cursor empieza al final de lo que ya escribió.
  useEffect(() => {
    if (phase !== "write" || !answer) return;
    const el = paper.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [phase, answer]);

  useEffect(() => {
    fetch(`/api/days/${view.day}/answer`).then((r) => (r.ok ? r.json() : null)).then((d) => {
      const a: Answer | null = d?.answer ?? null;
      setAnswer(a);
      if (a) setPhase("sent");
      else {
        setText(localStorage.getItem(draftKey) ?? "");
        setPhase("write");
      }
    }).catch(() => setPhase("write"));
  }, [view.day, draftKey]);

  // Borrador: se guarda en el teléfono mientras escribe.
  useEffect(() => {
    if (phase === "write" && text) localStorage.setItem(draftKey, text);
  }, [text, phase, draftKey]);

  async function send() {
    setBusy(true);
    setMsg(null);
    const res = await fetch(`/api/days/${view.day}/answer`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) return setMsg(d.error || "No se pudo enviar. Revisa tu conexión: tu texto sigue guardado aquí.");
    setPreview(!!d.preview);
    const wasEditing = !!answer;
    setAnswer(d.answer);
    if (!d.preview) localStorage.removeItem(draftKey);
    setPhase(wasEditing ? "sent" : "sending");
    if (wasEditing) setMsg("Cambios guardados ✓");
  }

  if (!question) {
    return (
      <div className="letter">
        <h2>Una pregunta para ti</h2>
        <p className="pending">La pregunta se está escribiendo… vuelve en un ratito.</p>
      </div>
    );
  }

  return (
    <div className="letter question">
      <h2>{c.title ? String(c.title) : "Una pregunta para ti"}</h2>
      <motion.div className="q-card" initial={{ rotate: -2, y: 12, opacity: 0 }} animate={{ rotate: -1, y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 160, damping: 15 }}>
        <span className="q-pin" aria-hidden="true" />
        <p className="q-text">{question}</p>
        {hint && <p className="q-hint">{hint}</p>}
      </motion.div>

      <AnimatePresence mode="wait">
        {phase === "loading" && <p key="l" className="pending">Abriendo tu cuaderno…</p>}

        {phase === "write" && (
          <motion.div key="w" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 30 }}>
            <label className="q-label" htmlFor={`ans-${view.day}`}>Tu respuesta</label>
            <textarea
              ref={paper}
              id={`ans-${view.day}`}
              className="q-paper"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Escribe aquí, con calma…"
              maxLength={10000}
              rows={8}
            />
            <div className="q-foot">
              <small>{text ? "Tu borrador se guarda solo en este teléfono." : " "}</small>
              <small>{text.length > 9000 ? `${text.length}/10000` : ""}</small>
            </div>
            <div className="roulette-actions">
              <motion.button className="btn-tree" disabled={!text.trim() || busy} onClick={send} whileTap={{ scale: 0.95 }}>
                {busy ? "Enviando…" : answer ? "Guardar cambios" : "Enviar a Alvaro 💌"}
              </motion.button>
              {answer && <button className="btn-alt" onClick={() => { setPhase("sent"); setMsg(null); }}>Cancelar</button>}
            </div>
          </motion.div>
        )}

        {phase === "sending" && (
          <motion.div key="s" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <EnvelopeSend onDone={() => setPhase("sent")} />
          </motion.div>
        )}

        {phase === "sent" && answer && (
          <motion.div key="d" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
            <p className="q-sent">💌 ¡Enviado! Ya lo puedo leer.</p>
            <div className="q-answer">
              <span className="q-answer-k">Tu respuesta</span>
              <Paragraphs text={answer.answer} />
              <small>
                Enviada el {fmtDate(answer.createdAt)}
                {answer.updatedAt.slice(0, 16) !== answer.createdAt.slice(0, 16) && ` · corregida el ${fmtDate(answer.updatedAt)}`}
              </small>
            </div>
            {answer.reply ? (
              <motion.div className="q-reply" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 }}>
                <span className="q-answer-k">Alvaro respondió 💛</span>
                <Paragraphs text={answer.reply} />
              </motion.div>
            ) : (
              <p className="pending">Cuando la lea, te contestaré aquí mismo.</p>
            )}
            <p style={{ textAlign: "center" }}>
              <button className="btn-alt" onClick={() => { setText(answer.answer); setPhase("write"); setMsg(null); }}>Corregir mi respuesta</button>
            </p>
          </motion.div>
        )}
      </AnimatePresence>
      {preview && <p className="pending">Vista previa de admin: esto no se guarda.</p>}
      {msg && <p className="builder-msg">{msg}</p>}
    </div>
  );
}
