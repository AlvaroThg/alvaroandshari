"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { DayView } from "@/lib/calendar";
import { cleanRounds, type ChoicePick } from "@/lib/responses";
import { Confetti } from "./Confetti";

type Saved = { data: ChoicePick[]; createdAt: string; updatedAt: string };

function Paragraphs({ text }: { text?: string }) {
  if (!text) return null;
  return <>{text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p.trim()}</p>)}</>;
}

export function scoreOf(picks: ChoicePick[]) {
  const withGuess = picks.filter((p) => p.guess);
  return { hits: withGuess.filter((p) => p.guess === p.pick).length, total: withGuess.length };
}

function verdict(hits: number, total: number) {
  if (!total) return "¡Gracias por jugar!";
  const r = hits / total;
  if (r === 1) return "¡Te conoce de memoria! 💘";
  if (r >= 0.7) return "Te conoce muy bien 😌";
  if (r >= 0.4) return "Nada mal… pero le quedan cosas por descubrir 😉";
  return "¡Lo sorprendiste! Tiene tarea para conocerte más 😂";
}

// Reverso de «Elige entre dos»: una ronda a la vez, ella elige y se revela lo que Alvaro pensó.
export function ChoiceDay({ view }: { view: DayView }) {
  const c = view.content ?? {};
  const rounds = cleanRounds(c.rounds);
  const key = `aas-choice-${view.day}`;
  const [phase, setPhase] = useState<"loading" | "intro" | "play" | "saving" | "done">("loading");
  const [picks, setPicks] = useState<("a" | "b")[]>([]);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [preview, setPreview] = useState(false);
  const [party, setParty] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/days/${view.day}/response`).then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (d?.response) {
        setSaved(d.response);
        setPhase("done");
        return;
      }
      // Si cerró a mitad de juego, sigue donde se quedó.
      try {
        const p = JSON.parse(localStorage.getItem(key) ?? "[]");
        if (Array.isArray(p) && p.length && p.length < rounds.length && p.every((x) => x === "a" || x === "b")) {
          setPicks(p);
          setPhase("play");
          return;
        }
      } catch { /* nada guardado */ }
      setPhase("intro");
    }).catch(() => setPhase("intro"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.day]);

  const i = picks.length; // ronda actual (cuando ya eligió, se muestra la revelación de la anterior)
  const [revealing, setRevealing] = useState<number | null>(null);

  function choose(side: "a" | "b") {
    if (revealing !== null || phase !== "play" || picks.length >= rounds.length) return;
    const next = [...picks, side];
    setPicks(next);
    setRevealing(next.length - 1);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* sin espacio */ }
    if (navigator.vibrate) navigator.vibrate(15);
  }

  async function finish(all: ("a" | "b")[]) {
    setPhase("saving");
    setMsg(null);
    const res = await fetch(`/api/days/${view.day}/response`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ picks: all }) }).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    if (!res?.ok) {
      setMsg(d.error || "No se pudo guardar. Revisa tu conexión y vuelve a intentar.");
      setPhase("play");
      return;
    }
    setPreview(!!d.preview);
    setSaved(d.response);
    localStorage.removeItem(key);
    setPhase("done");
    setParty((n) => n + 1);
  }

  function next() {
    setRevealing(null);
    if (picks.length >= rounds.length) finish(picks);
  }

  if (!rounds.length) {
    return (
      <div className="letter">
        <h2>Elige entre dos</h2>
        <p className="pending">Las preguntas se están preparando… vuelve en un ratito.</p>
      </div>
    );
  }

  const title = c.title ? String(c.title) : "¿Esto o aquello?";

  if (phase === "loading") return <div className="letter"><h2>{title}</h2><p className="pending">Cargando…</p></div>;

  if (phase === "done" && saved) {
    const { hits, total } = scoreOf(saved.data);
    return (
      <div className="letter choice">
        {party > 0 && <Confetti key={party} />}
        <h2>{title}</h2>
        {total > 0 && (
          <motion.div className="choice-score" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14 }}>
            <span className="choice-score-k">Alvaro acertó</span>
            <span className="choice-score-v">{hits}<small> de {total}</small></span>
            <span className="choice-score-t">{verdict(hits, total)}</span>
          </motion.div>
        )}
        <ul className="choice-list">
          {saved.data.map((p, n) => (
            <motion.li key={n} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + n * 0.06 }}>
              <span className={p.pick === "a" ? "on" : ""}>{p.a}</span>
              <i>o</i>
              <span className={p.pick === "b" ? "on" : ""}>{p.b}</span>
              {p.guess && <b className={p.guess === p.pick ? "hit" : "miss"} aria-label={p.guess === p.pick ? "acertó" : "falló"}>{p.guess === p.pick ? "✓" : "✗"}</b>}
            </motion.li>
          ))}
        </ul>
        <Paragraphs text={c.ending ? String(c.ending) : undefined} />
        {c.signature && <div className="sign"><span className="script">{String(c.signature)}</span></div>}
        {preview && <p className="pill warn" style={{ justifySelf: "start" }}>Vista previa: no se guardó nada</p>}
      </div>
    );
  }

  if (phase === "intro") {
    return (
      <div className="letter choice">
        <h2>{title}</h2>
        <Paragraphs text={c.intro ? String(c.intro) : `Te voy a hacer ${rounds.length} preguntas rápidas: elige lo que más te gusta. Antes de que respondas, yo ya anoté lo que creo que vas a elegir… veamos cuánto te conozco.`} />
        <p style={{ textAlign: "center" }}>
          <button className="btn" onClick={() => setPhase("play")}>¡Empezar!</button>
        </p>
      </div>
    );
  }

  // Ronda actual o la que se está revelando.
  const shown = revealing ?? Math.min(i, rounds.length - 1);
  const r = rounds[shown];
  const mine = revealing !== null ? picks[revealing] : null;
  const isLast = revealing !== null && picks.length >= rounds.length;

  return (
    <div className="letter choice">
      <h2>{title}</h2>
      <div className="choice-dots" aria-label={`Pregunta ${shown + 1} de ${rounds.length}`}>
        {rounds.map((_, n) => <i key={n} className={n < picks.length ? "done" : n === shown ? "now" : ""} />)}
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={shown}
          className="choice-round"
          initial={{ opacity: 0, y: 24, rotate: -1 }}
          animate={{ opacity: 1, y: 0, rotate: 0 }}
          exit={{ opacity: 0, y: -24, rotate: 1 }}
          transition={{ duration: 0.35 }}
        >
          {(["a", "b"] as const).map((side, n) => (
            <motion.button
              key={side}
              className={`choice-card ${side} ${mine === side ? "picked" : mine ? "other" : ""}`}
              style={{ gridColumn: n === 0 ? 1 : 3 }}
              onClick={() => choose(side)}
              disabled={revealing !== null || phase === "saving"}
              whileTap={revealing === null ? { scale: 0.94 } : undefined}
              animate={mine === side ? { scale: [1, 1.1, 1.04] } : mine ? { scale: 0.92, opacity: 0.45 } : { scale: 1, opacity: 1 }}
              transition={{ duration: 0.4 }}
            >
              {r[side]}
              {mine === side && <motion.span className="choice-heart" initial={{ scale: 0, y: 0 }} animate={{ scale: [0, 1.4, 1], y: -6 }} transition={{ duration: 0.45 }} aria-hidden="true">❤</motion.span>}
            </motion.button>
          ))}
          <span className="choice-or" aria-hidden="true">o</span>
        </motion.div>
      </AnimatePresence>

      <div className="choice-reveal" aria-live="polite">
        <AnimatePresence>
          {revealing !== null && (
            <motion.div key={`r${revealing}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: 0.35 }}>
              {r.guess ? (
                <p className={`choice-guess ${r.guess === mine ? "hit" : "miss"}`}>
                  {r.guess === mine ? "✓ ¡Alvaro lo adivinó!" : `✗ Alvaro pensó que elegirías «${r[r.guess]}»`}
                </p>
              ) : (
                <p className="choice-guess">Anotado 📝</p>
              )}
              <button className="btn" onClick={next} disabled={phase === "saving"}>
                {phase === "saving" ? "Guardando…" : isLast ? "Ver resultado" : "Siguiente"}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
        {msg && (
          <p className="pending">
            {msg} <button className="btn-alt" onClick={() => finish(picks)}>Reintentar</button>
          </p>
        )}
      </div>
    </div>
  );
}
