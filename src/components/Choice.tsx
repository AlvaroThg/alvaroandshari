"use client";
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { DayView } from "@/lib/calendar";
import { CHOICE_LEN, CHOICE_MAX, CHOICE_MIN, choiceScore, cleanOwnRounds, parseChoiceData, type ChoiceData } from "@/lib/responses";
import { Confetti } from "./Confetti";

type Row = { a: string; b: string; pick: "a" | "b" | null };
type Saved = { data: ChoiceData; createdAt: string; updatedAt: string };

// Ideas genéricas por si se queda en blanco (ella decide si las usa o las cambia).
const IDEAS: [string, string][] = [
  ["Playa", "Montaña"], ["Café", "Té"], ["Dulce", "Salado"], ["Perros", "Gatos"], ["Amanecer", "Atardecer"],
  ["Película en casa", "Ir al cine"], ["Pizza", "Hamburguesa"], ["Frío", "Calor"], ["Avión", "Viaje por carretera"],
  ["Mensajes", "Llamadas"], ["Lluvia", "Sol"], ["Libro", "Serie"], ["Helado", "Torta"], ["Madrugar", "Trasnochar"],
  ["Fiesta", "Plan tranquilo"], ["Ciudad", "Campo"], ["Chocolate", "Vainilla"], ["Sorpresas", "Planes organizados"],
  ["Bailar", "Cantar"], ["Fotos", "Videos"], ["Comida casera", "Restaurante"], ["Mar", "Piscina"], ["Desayuno", "Cena"],
];

const empty = (): Row => ({ a: "", b: "", pick: null });

function Paragraphs({ text }: { text?: string }) {
  if (!text) return null;
  return <>{text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p.trim()}</p>)}</>;
}

function verdict(hits: number, total: number) {
  const r = total ? hits / total : 0;
  if (r === 1) return "¡Te conoce de memoria! 💘";
  if (r >= 0.7) return "Te conoce muy bien 😌";
  if (r >= 0.4) return "Nada mal… pero le quedan cosas por descubrir 😉";
  return "¡Lo dejaste en evidencia! Tiene tarea para conocerte más 😂";
}

async function fetchSaved(day: number): Promise<Saved | null> {
  const r = await fetch(`/api/days/${day}/response`, { cache: "no-store" });
  if (!r.ok) throw new Error();
  const d = await r.json();
  const data = parseChoiceData(d?.response?.data);
  return d?.response && data ? { ...d.response, data } : null;
}

// Reverso de «Elige entre dos»: ella escribe las preguntas y marca lo que prefiere; Alvaro adivina desde su panel.
export function ChoiceDay({ view }: { view: DayView }) {
  const c = view.content ?? {};
  const draftKey = `aas-choice-${view.day}`;
  const seenKey = `aas-choice-seen-${view.day}`;
  const [phase, setPhase] = useState<"loading" | "write" | "sent" | "result">("loading");
  const [rows, setRows] = useState<Row[]>([empty(), empty(), empty()]);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [justSent, setJustSent] = useState(false);
  const [party, setParty] = useState(0);

  const show = useCallback((s: Saved | null) => {
    setSaved(s);
    if (!s) return;
    if (s.data.guessedAt) {
      setPhase("result");
      // Confeti la primera vez que ve el resultado.
      if (localStorage.getItem(seenKey) !== s.data.guessedAt) {
        localStorage.setItem(seenKey, s.data.guessedAt);
        setParty((n) => n + 1);
        if (navigator.vibrate) navigator.vibrate([30, 60, 30]);
      }
    } else setPhase("sent");
  }, [seenKey]);

  useEffect(() => {
    fetchSaved(view.day).then((s) => {
      if (s) return show(s);
      try {
        const d = JSON.parse(localStorage.getItem(draftKey) ?? "null");
        if (Array.isArray(d) && d.length) setRows(d.slice(0, CHOICE_MAX).map((r: Row) => ({ a: String(r.a ?? ""), b: String(r.b ?? ""), pick: r.pick === "a" || r.pick === "b" ? r.pick : null })));
      } catch { /* sin borrador */ }
      setPhase("write");
    }).catch(() => setPhase("write"));
  }, [view.day, draftKey, show]);

  // Borrador en el teléfono mientras escribe.
  useEffect(() => {
    if (phase === "write") try { localStorage.setItem(draftKey, JSON.stringify(rows)); } catch { /* sin espacio */ }
  }, [rows, phase, draftKey]);

  // Mientras espera, revisa cada 15 s si Alvaro ya adivinó (solo con la pantalla visible).
  useEffect(() => {
    if (phase !== "sent" || preview) return;
    const t = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      fetchSaved(view.day).then((s) => { if (s?.data.guessedAt) show(s); }).catch(() => {});
    }, 15000);
    return () => clearInterval(t);
  }, [phase, preview, view.day, show]);

  const set = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  function idea() {
    const used = new Set(rows.flatMap((r) => [r.a.toLowerCase(), r.b.toLowerCase()]));
    const free = IDEAS.filter(([a, b]) => !used.has(a.toLowerCase()) && !used.has(b.toLowerCase()));
    if (!free.length) return;
    const [a, b] = free[Math.floor(Math.random() * free.length)];
    const i = rows.findIndex((r) => !r.a.trim() && !r.b.trim());
    if (i >= 0) set(i, { a, b, pick: null });
    else if (rows.length < CHOICE_MAX) setRows([...rows, { a, b, pick: null }]);
  }

  async function send() {
    const clean = cleanOwnRounds(rows);
    if (typeof clean === "string") return setMsg(clean);
    setBusy(true);
    setMsg(null);
    const res = await fetch(`/api/days/${view.day}/response`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rounds: rows }) }).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) {
      // Si Alvaro ya adivinó mientras ella corregía, se muestra el resultado.
      if (res?.status === 409) fetchSaved(view.day).then(show).catch(() => {});
      return setMsg(d.error || "No se pudo enviar. Revisa tu conexión: tus preguntas siguen guardadas aquí.");
    }
    setPreview(!!d.preview);
    if (!d.preview) localStorage.removeItem(draftKey);
    setJustSent(true);
    show({ ...d.response, data: parseChoiceData(d.response.data)! });
  }

  function edit() {
    if (saved) setRows(saved.data.rounds.map((r) => ({ a: r.a, b: r.b, pick: r.pick })));
    setMsg(null);
    setJustSent(false);
    setPhase("write");
  }

  const title = c.title ? String(c.title) : "¿Esto o aquello?";
  if (phase === "loading") return <div className="letter"><h2>{title}</h2><p className="pending">Cargando…</p></div>;

  // ---- Resultado: Alvaro ya adivinó ----
  if (phase === "result" && saved) {
    const { hits, total } = choiceScore(saved.data);
    return (
      <div className="letter choice">
        {party > 0 && <Confetti key={party} />}
        <h2>{title}</h2>
        <motion.div className="choice-score" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14 }}>
          <span className="choice-score-k">Alvaro acertó</span>
          <span className="choice-score-v">{hits}<small> de {total}</small></span>
          <span className="choice-score-t">{verdict(hits, total)}</span>
        </motion.div>
        <ul className="choice-list">
          {saved.data.rounds.map((r, n) => {
            const hit = r.guess === r.pick;
            return (
              <motion.li key={n} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + n * 0.12 }}>
                <span className={r.pick === "a" ? "on" : ""}>{r.a}</span>
                <i>o</i>
                <span className={r.pick === "b" ? "on" : ""}>{r.b}</span>
                <b className={hit ? "hit" : "miss"} aria-label={hit ? "acertó" : "falló"}>{hit ? "✓" : "✗"}</b>
                {!hit && r.guess && <em className="choice-said">Él dijo «{r[r.guess]}»</em>}
              </motion.li>
            );
          })}
        </ul>
        <p className="choice-legend">Subrayado: lo que elegiste tú.</p>
        <Paragraphs text={c.ending ? String(c.ending) : undefined} />
        {c.signature && <div className="sign"><span className="script">{String(c.signature)}</span></div>}
      </div>
    );
  }

  // ---- Enviado: esperando a que Alvaro adivine ----
  if (phase === "sent" && saved) {
    return (
      <div className="letter choice">
        <h2>{title}</h2>
        <motion.div className="choice-wait" initial={justSent ? { y: 40, opacity: 0, rotate: -3 } : false} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 200, damping: 16 }}>
          <motion.span className="choice-wait-ico" animate={{ scale: [1, 1.15, 1] }} transition={{ repeat: Infinity, duration: 1.6 }} aria-hidden="true">💌</motion.span>
          <strong>{justSent ? "¡Enviado!" : "Esperando a Alvaro…"}</strong>
          <span>Tus {saved.data.rounds.length} preguntas ya le llegaron. Él tiene que adivinar qué elegiste en cada una, sin ver tus respuestas. Cuando termine, aquí vas a ver cuántas acertó.</span>
        </motion.div>
        <ul className="choice-list">
          {saved.data.rounds.map((r, n) => (
            <li key={n} className="nomark">
              <span className={r.pick === "a" ? "on" : ""}>{r.a}</span>
              <i>o</i>
              <span className={r.pick === "b" ? "on" : ""}>{r.b}</span>
            </li>
          ))}
        </ul>
        {preview && <p className="pill warn" style={{ justifySelf: "start" }}>Vista previa: no se guardó nada</p>}
        <p style={{ textAlign: "center" }}>
          <button className="btn-alt" onClick={edit}>Cambiar mis preguntas</button>
        </p>
        <small className="choice-legend">Puedes cambiarlas hasta que él responda.</small>
      </div>
    );
  }

  // ---- Escribir las preguntas ----
  const clean = cleanOwnRounds(rows);
  const ready = typeof clean !== "string";
  const count = rows.filter((r) => r.a.trim() && r.b.trim() && r.pick).length;
  return (
    <div className="letter choice">
      <h2>{title}</h2>
      <Paragraphs text={c.intro ? String(c.intro) : "Hoy las preguntas las pones tú. Escribe pares de cosas «¿esto o aquello?» y toca el ❤ de la que prefieres. Después Alvaro tendrá que adivinar qué elegiste en cada una… a ver cuánto te conoce."} />
      <div className="ch-rows">
        <AnimatePresence initial={false}>
          {rows.map((r, i) => (
            <motion.div key={i} className="ch-row" layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
              <span className="ch-n">{i + 1}</span>
              <div className="ch-pair">
                {(["a", "b"] as const).map((side) => (
                  <div key={side} className={`ch-opt ${r.pick === side ? "on" : ""}`}>
                    <input
                      value={r[side]}
                      maxLength={CHOICE_LEN}
                      placeholder={side === "a" ? "Esto…" : "…o aquello"}
                      onChange={(e) => set(i, { [side]: e.target.value })}
                      aria-label={`Pregunta ${i + 1}, opción ${side.toUpperCase()}`}
                    />
                    <motion.button
                      type="button"
                      className="ch-heart"
                      whileTap={{ scale: 0.8 }}
                      animate={r.pick === side ? { scale: [1, 1.35, 1] } : { scale: 1 }}
                      onClick={() => set(i, { pick: r.pick === side ? null : side })}
                      aria-pressed={r.pick === side}
                      aria-label={`Prefiero esta (pregunta ${i + 1})`}
                    >
                      {r.pick === side ? "❤" : "♡"}
                    </motion.button>
                  </div>
                ))}
                <span className="ch-o" aria-hidden="true">o</span>
              </div>
              {rows.length > 1 && (
                <button type="button" className="ch-del" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label={`Borrar pregunta ${i + 1}`}>✕</button>
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <div className="ch-tools">
        <button type="button" className="btn-alt" onClick={() => setRows([...rows, empty()])} disabled={rows.length >= CHOICE_MAX}>+ Otra pregunta</button>
        <button type="button" className="btn-alt" onClick={idea}>💡 Dame una idea</button>
      </div>
      <p className="ch-count">{count} {count === 1 ? "lista" : "listas"} · mínimo {CHOICE_MIN}, máximo {CHOICE_MAX}</p>
      <p style={{ textAlign: "center" }}>
        <button className="btn" onClick={send} disabled={!ready || busy}>{busy ? "Enviando…" : saved ? "Guardar cambios 💌" : "Enviar a Alvaro 💌"}</button>
      </p>
      {(msg || (!ready && count >= CHOICE_MIN)) && <p className="pending" style={{ textAlign: "center" }}>{msg || (clean as string)}</p>}
    </div>
  );
}
