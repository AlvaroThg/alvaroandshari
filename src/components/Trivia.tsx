"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, animate, motion } from "motion/react";
import type { DayView } from "@/lib/calendar";
import { CALL_SECONDS, CONFETTI_MIN, cleanTrivia, triviaRank, type TriviaContent, type TriviaSeries } from "@/lib/trivia";
import { Confetti, Vale } from "./Activities";

const LETTERS = ["A", "B", "C", "D"];

function shuffle(n: number) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function Paragraphs({ text }: { text: string }) {
  return <>{text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p.trim()}</p>)}</>;
}

// Número que sube de 0 al puntaje.
function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const c = animate(0, to, { duration: 1.2, ease: "easeOut", onUpdate: (v) => { if (ref.current) ref.current.textContent = String(Math.round(v)); } });
    return () => c.stop();
  }, [to]);
  return <span ref={ref}>0</span>;
}

// Comodín de la llamada: 60 segundos para llamar a Alvaro (cuenta con la hora real, aunque salga a la app del teléfono).
function CallPanel({ phone, startedAt }: { phone: string; startedAt: number }) {
  const [left, setLeft] = useState(CALL_SECONDS);
  useEffect(() => {
    const tick = () => {
      const l = Math.max(0, CALL_SECONDS - Math.floor((Date.now() - startedAt) / 1000));
      setLeft(l);
      if (l === 0) {
        clearInterval(t);
        navigator.vibrate?.([200, 100, 200]);
      }
    };
    const t = setInterval(tick, 250);
    tick();
    return () => clearInterval(t);
  }, [startedAt]);
  const R = 44;
  const C = 2 * Math.PI * R;
  const urgent = left <= 10;
  return (
    <motion.div className={`tv-call ${urgent ? "urgent" : ""}`} initial={{ opacity: 0, scale: 0.9, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}>
      <div className="tv-clock" role="timer" aria-live="polite" aria-label={`${left} segundos`}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx={50} cy={50} r={R} className="tv-clock-bg" />
          <circle cx={50} cy={50} r={R} className="tv-clock-fg" strokeDasharray={C} strokeDashoffset={C * (1 - left / CALL_SECONDS)} />
        </svg>
        <motion.span key={left} initial={{ scale: urgent ? 1.35 : 1.1 }} animate={{ scale: 1 }}>{left}</motion.span>
      </div>
      {left > 0 ? (
        <>
          <a className="btn-tree tv-call-btn" href={`tel:${phone}`}>📞 Llamar a Alvaro</a>
          <small>Tienes {CALL_SECONDS} segundos para pedirme ayuda.</small>
        </>
      ) : (
        <p className="tv-call-end">⏰ ¡Se acabó el tiempo! Ahora te toca a ti.</p>
      )}
    </motion.div>
  );
}

type First = { score: number; total: number; at: string } | null;

// Reverso de los días de trivia.
export function TriviaDay({ view }: { view: DayView }) {
  const c = (view.content ?? {}) as TriviaContent;
  const qs = useMemo(() => cleanTrivia(c.questions), [c.questions]);
  const n = qs.length;
  const [phase, setPhase] = useState<"intro" | "play" | "end">("intro");
  const [i, setI] = useState(0);
  const [order, setOrder] = useState<number[][]>([]);
  const [picked, setPicked] = useState<(number | null)[]>([]);
  const [fifty, setFifty] = useState<{ q: number; hidden: number[] } | null>(null);
  const [hintAt, setHintAt] = useState<number | null>(null);
  const [first, setFirst] = useState<First>(null);
  const [plays, setPlays] = useState(0);
  const [preview, setPreview] = useState(false);
  const [party, setParty] = useState(0);
  const [phone, setPhone] = useState<string | null>(null);
  const [call, setCall] = useState<{ q: number; at: number } | null>(null);
  const [series, setSeries] = useState<TriviaSeries | null>(null);
  const memoryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`/api/days/${view.day}/trivia`).then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (d) { setFirst(d.first); setPlays(d.plays); setPhone(d.phone); setSeries(d.series); }
    }).catch(() => {});
  }, [view.day]);

  function start() {
    setOrder(qs.map((q) => shuffle(q.options.length)));
    setPicked(qs.map(() => null));
    setFifty(null);
    setHintAt(null);
    setCall(null);
    setI(0);
    setPhase("play");
  }

  const q = qs[i];
  const answered = picked[i] !== null && picked[i] !== undefined;
  const score = picked.filter((p, k) => p !== null && p === qs[k]?.correct).length;

  function answer(k: number) {
    if (answered) return;
    const next = [...picked];
    next[i] = k;
    setPicked(next);
    setTimeout(() => memoryRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 450);
  }

  function applyFifty() {
    const wrong = shuffle(q.options.length).filter((k) => k !== q.correct);
    setFifty({ q: i, hidden: wrong.slice(0, Math.max(0, q.options.length - 2)) });
  }

  async function finish() {
    setPhase("end");
    const final = picked.filter((p, k) => p !== null && p === qs[k].correct).length;
    if (final >= Math.min(CONFETTI_MIN, n)) setParty((p) => p + 1);
    const res = await fetch(`/api/days/${view.day}/trivia`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ picks: qs.map((qq, k) => (picked[k] === null ? null : qq.options[picked[k] as number])) }),
    }).catch(() => null);
    const d = res?.ok ? await res.json() : null;
    if (d) {
      setPreview(!!d.preview);
      setFirst(d.first);
      setSeries(d.series);
      if (!d.preview) setPlays((p) => p + 1);
      if (d.series?.won) setTimeout(() => setParty((p) => p + 1), 1600); // segunda lluvia al ganar el premio
    }
  }

  if (!n) {
    return (
      <div className="letter">
        <h2>{c.title || "¿Cuánto sabes de nosotros?"}</h2>
        <p className="pending">Las preguntas se están escribiendo… vuelve en un ratito.</p>
      </div>
    );
  }

  return (
    <div className="letter trivia">
      {party > 0 && <Confetti key={party} />}

      {phase === "intro" && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <h2>{c.title || "¿Cuánto sabes de nosotros?"}</h2>
          {c.intro ? <Paragraphs text={c.intro} /> : (
            <p>Son <b>{n} preguntas</b> sobre nosotros. Después de cada una te cuento un recuerdo.</p>
          )}
          <div className="tv-rules">
            <span className="tv-chip">½ <b>50/50</b>: quita dos respuestas incorrectas</span>
            <span className="tv-chip">💡 <b>Pista de Alvaro</b></span>
            {phone && <span className="tv-chip">📞 <b>Llamada a Alvaro</b>: {CALL_SECONDS} segundos</span>}
            <small>Cada comodín se puede usar una sola vez por partida.</small>
          </div>
          <PrizeTeaser series={series} />
          {first && (
            <p className="pending">
              Ya jugaste: tu primer intento fue <b>{first.score} de {first.total}</b>. Puedes volver a jugar, pero cuenta el primero 😉
            </p>
          )}
          <p style={{ textAlign: "center", marginTop: 14 }}>
            <motion.button className="btn-tree" onClick={start} whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} animate={{ y: [0, -3, 0] }} transition={{ y: { repeat: Infinity, duration: 1.8 } }}>
              {first || plays ? "Jugar otra vez" : "Empezar"}
            </motion.button>
          </p>
        </motion.div>
      )}

      {phase === "play" && q && (
        <>
          <div className="tv-top">
            <span>Pregunta {i + 1} de {n}</span>
            <div className="tv-dots" aria-hidden="true">
              {qs.map((qq, k) => (
                <i key={k} className={picked[k] === null || picked[k] === undefined ? (k === i ? "now" : "") : picked[k] === qq.correct ? "ok" : "bad"} />
              ))}
            </div>
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={i} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.3 }}>
              <h3 className="tv-q">{q.q}</h3>
              <div className="tv-options">
                {(order[i] ?? []).map((k, pos) => {
                  const gone = fifty?.q === i && fifty.hidden.includes(k);
                  const state = !answered ? "" : k === q.correct ? "ok" : k === picked[i] ? "bad" : "dim";
                  return (
                    <motion.button
                      key={k}
                      className={`tv-opt ${state} ${gone ? "gone" : ""}`}
                      disabled={answered || gone}
                      onClick={() => answer(k)}
                      initial={{ opacity: 0, y: 14 }}
                      animate={state === "bad" ? { opacity: 1, y: 0, x: [0, -8, 8, -6, 6, 0] } : state === "ok" ? { opacity: 1, y: 0, scale: [1, 1.05, 1] } : { opacity: gone ? 0.25 : 1, y: 0 }}
                      transition={{ delay: answered ? 0 : 0.06 * pos, duration: state ? 0.45 : 0.3 }}
                      whileTap={answered ? undefined : { scale: 0.97 }}
                    >
                      <span className="tv-letter">{LETTERS[pos]}</span>
                      <span>{q.options[k]}</span>
                      {state === "ok" && <span className="tv-mark">✓</span>}
                      {state === "bad" && <span className="tv-mark">✗</span>}
                    </motion.button>
                  );
                })}
              </div>

              {!answered && (
                <div className="tv-lifelines">
                  <button className="tv-life" disabled={!!fifty || q.options.length < 3} onClick={applyFifty}>½ 50/50</button>
                  <button className="tv-life" disabled={hintAt !== null || !q.hint} onClick={() => setHintAt(i)}>💡 Pista</button>
                  {phone && <button className="tv-life" disabled={call !== null} onClick={() => setCall({ q: i, at: Date.now() })}>📞 Llamada</button>}
                </div>
              )}
              <AnimatePresence>
                {hintAt === i && q.hint && (
                  <motion.p className="tv-hint" initial={{ opacity: 0, scale: 0.9, y: -4 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0 }}>
                    💡 {q.hint}
                  </motion.p>
                )}
              </AnimatePresence>
              <AnimatePresence>
                {call?.q === i && !answered && phone && <CallPanel phone={phone} startedAt={call.at} />}
              </AnimatePresence>

              {answered && (
                <motion.div ref={memoryRef} className="tv-after" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
                  <p className={`tv-verdict ${picked[i] === q.correct ? "ok" : "bad"}`}>
                    {picked[i] === q.correct ? "¡Correcto! 🎉" : <>¡Uy! Era <b>{q.options[q.correct]}</b></>}
                  </p>
                  {q.memory && (
                    <div className="tv-memory">
                      <span className="tv-memory-k">💭 Recuerdo</span>
                      <Paragraphs text={q.memory} />
                    </div>
                  )}
                  <p style={{ textAlign: "center", margin: "12px 0 0" }}>
                    <button className="btn-tree" onClick={() => (i + 1 < n ? setI(i + 1) : finish())}>
                      {i + 1 < n ? "Siguiente" : "Ver mi resultado"}
                    </button>
                  </p>
                </motion.div>
              )}
            </motion.div>
          </AnimatePresence>
        </>
      )}

      {phase === "end" && (
        <motion.div className="tv-end" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
          <h2>{triviaRank(score, n)}</h2>
          <div className="tv-score"><CountUp to={score} /><small> de {n}</small></div>
          <div className="tv-stars" aria-label={`${score} de ${n} correctas`}>
            {qs.map((qq, k) => (
              <motion.span key={k} className={picked[k] === qq.correct ? "on" : ""} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.3 + k * 0.18, type: "spring", stiffness: 300, damping: 12 }}>
                ★
              </motion.span>
            ))}
          </div>
          <SeriesResult series={series} />
          <details className="tv-review">
            <summary>Repasar respuestas</summary>
            <ol>
              {qs.map((qq, k) => (
                <li key={k}>
                  {qq.q} <b className={picked[k] === qq.correct ? "ok" : "bad"}>{picked[k] === qq.correct ? "✓" : "✗"} {qq.options[qq.correct]}</b>
                </li>
              ))}
            </ol>
          </details>
          {preview && <p className="pending">Vista previa de admin: esto no se guarda.</p>}
          {!preview && first && plays > 1 && (
            <p className="pending">Tu primer intento (el que cuenta) fue <b>{first.score} de {first.total}</b>.</p>
          )}
          <p style={{ textAlign: "center" }}>
            <button className="btn-alt" onClick={start}>Jugar otra vez</button>
          </p>
        </motion.div>
      )}
    </div>
  );
}

const triviasWord = (n: number) => (n === 2 ? "las dos trivias" : `las ${n} trivias`);

// En la intro: cómo funciona el premio acumulado.
function PrizeTeaser({ series }: { series: TriviaSeries | null }) {
  if (!series?.hasPrize || !series.lastDay) return null;
  const before = series.days.filter((d) => d.day !== series.lastDay).reduce((a, d) => a + (d.score ?? 0), 0);
  return (
    <p className="tv-prize-note">
      🎁 {series.isLast ? (
        <>Hoy se decide el premio: necesitas <b>{series.min} aciertos o más</b> entre {triviasWord(series.days.length)}. Ya llevas <b>{before}</b>.</>
      ) : (
        <>Esta trivia tiene segunda parte el <b>{series.lastDay} de diciembre</b>. Si entre {triviasWord(series.days.length)} juntas <b>{series.min} aciertos o más</b>, ganas un premio.</>
      )}
    </p>
  );
}

// Al final: acumulado entre trivias y, en la última, el premio.
function SeriesResult({ series }: { series: TriviaSeries | null }) {
  if (!series?.hasPrize || !series.lastDay) return null;
  if (!series.isLast) {
    return (
      <p className="tv-prize-note">
        🎁 Llevas <b>{series.correct}</b> {series.correct === 1 ? "acierto" : "aciertos"}. El {series.lastDay} de diciembre se decide el premio: necesitas juntar <b>{series.min} o más</b>.
      </p>
    );
  }
  return (
    <div className="tv-series">
      <div className="tv-sum">
        {series.days.map((d) => (
          <span key={d.day}>Día {d.day}: <b>{d.score ?? "–"}</b></span>
        ))}
        <span className="tv-total">Total: <b>{series.correct}</b>{series.totalQ ? ` de ${series.totalQ}` : ""}</span>
      </div>
      {series.won && series.prize ? (
        <motion.div initial={{ y: 70, opacity: 0, rotate: -8, scale: 0.8 }} animate={{ y: 0, opacity: 1, rotate: 0, scale: 1 }} transition={{ delay: 1.4, type: "spring", stiffness: 140, damping: 12 }}>
          <p className="tv-won">🎉 ¡Ganaste el premio!</p>
          <Vale t={{ title: series.prize, color: "dorado", note: null }} hideDate kicker="Tu premio" />
        </motion.div>
      ) : series.complete ? (
        <p className="tv-prize-note">Te faltaron <b>{Math.max(0, series.min - series.correct)}</b> para el premio… esta vez no salió 😅</p>
      ) : (
        <p className="tv-prize-note">Para el premio cuentan todas las trivias: te falta jugar alguna.</p>
      )}
    </div>
  );
}
