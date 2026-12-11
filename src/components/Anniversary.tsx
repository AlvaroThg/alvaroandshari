"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { DayView } from "@/lib/calendar";
import { Confetti } from "./Confetti";
import { Finale } from "./Finale";

type Phase = "map" | "memo" | "quiz" | "order" | "lock" | "opening" | "envelope" | "letter";
type Progress = { done: boolean[]; opened: boolean };

const STEPS = [
  { key: "memo", icon: "🃏", title: "Memorama", desc: "Encuentra las parejas de nuestras fotos" },
  { key: "quiz", icon: "💭", title: "Nuestra historia", desc: "Una pregunta que solo tú sabes" },
  { key: "order", icon: "🗓️", title: "Ordena los momentos", desc: "¿En qué orden pasó todo?" },
] as const;
const EMOJIS = ["❤️", "🌹", "🍫", "⭐", "🎁", "🌙"];

const rand = (n: number) => Math.floor(Math.random() * n);
function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = rand(i + 1); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

function Paragraphs({ text }: { text?: string }) {
  if (!text) return null;
  return <>{text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p.split("\n").map((l, j, a) => <span key={j}>{l}{j < a.length - 1 && <br />}</span>)}</p>)}</>;
}

// ---------- Cofre (SVG) ----------
function Chest({ state, small }: { state: "locked" | "unlocking" | "open"; small?: boolean }) {
  const open = state === "open";
  const unlocking = state !== "locked";
  return (
    <div className={`chest ${small ? "small" : ""} ${open ? "is-open" : ""}`}>
      {open && <motion.div className="chest-rays" initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1, rotate: 360 }} transition={{ opacity: { duration: 0.6, delay: 0.5 }, scale: { duration: 0.8, delay: 0.5 }, rotate: { duration: 18, repeat: Infinity, ease: "linear" } }} aria-hidden="true" />}
      <svg viewBox="0 0 220 175" className="chest-svg" aria-hidden="true">
        <defs>
          <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9a5531" /><stop offset="1" stopColor="#5a2c15" /></linearGradient>
          <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f7dc8c" /><stop offset=".5" stopColor="#c99a35" /><stop offset="1" stopColor="#f3d27a" /></linearGradient>
          <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stopColor="#fff6c8" /><stop offset="1" stopColor="#ffd56b" stopOpacity="0" /></radialGradient>
        </defs>
        <ellipse cx="110" cy="166" rx="92" ry="7" fill="rgba(0,0,0,.18)" />
        {/* luz que sale de adentro */}
        {open && <motion.ellipse cx="110" cy="74" rx="95" ry="34" fill="url(#glow)" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.85] }} transition={{ duration: 1.2, delay: 0.35 }} />}
        {/* cuerpo */}
        <rect x="18" y="74" width="184" height="86" rx="10" fill="url(#wood)" stroke="#3a1a0b" strokeWidth="3" />
        {[96, 118, 140].map((y) => <path key={y} d={`M22,${y} H198`} stroke="#4a220f" strokeWidth="2" opacity=".55" />)}
        <rect x="42" y="74" width="13" height="86" fill="url(#gold)" />
        <rect x="165" y="74" width="13" height="86" fill="url(#gold)" />
        <rect x="18" y="150" width="184" height="10" rx="4" fill="url(#gold)" opacity=".9" />
        {/* tapa abierta: se ve el interior, inclinada hacia atrás */}
        {open && (
          <motion.g initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.55, ease: [0.3, 0.7, 0.3, 1] }}>
            <path d="M22,76 L40,22 Q110,10 180,22 L198,76 Z" fill="#4a220f" stroke="#3a1a0b" strokeWidth="3" strokeLinejoin="round" />
            <path d="M32,72 L46,30 Q110,20 174,30 L188,72 Z" fill="#6b3a1f" />
            <path d="M40,22 Q110,10 180,22" fill="none" stroke="url(#gold)" strokeWidth="6" />
            <path d="M22,76 L40,22 M198,76 L180,22" stroke="url(#gold)" strokeWidth="4" />
          </motion.g>
        )}
        {/* tapa cerrada: se levanta y desaparece al abrir */}
        <motion.g
          initial={false}
          animate={open ? { y: [0, -14], opacity: [1, 0] } : { y: 0, opacity: 1 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
        >
          <path d="M18,76 V56 Q18,20 110,20 Q202,20 202,56 V76 Z" fill="url(#wood)" stroke="#3a1a0b" strokeWidth="3" strokeLinejoin="round" />
          <path d="M42,76 V30 Q47,26 55,25 V76 Z M165,25 Q173,26 178,30 V76 H165 Z" fill="url(#gold)" />
          <path d="M18,70 H202" stroke="url(#gold)" strokeWidth="7" />
        </motion.g>
        {/* candado */}
        <motion.g
          initial={false}
          animate={unlocking ? { y: [0, -6, 70], rotate: [0, -8, 28], opacity: [1, 1, 0] } : { y: 0, rotate: 0, opacity: 1 }}
          transition={{ duration: 0.85, times: [0, 0.3, 1], ease: "easeIn" }}
          style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}
        >
          <motion.path d="M98,82 V72 Q98,58 110,58 Q122,58 122,72 V82" fill="none" stroke="#b9b9c4" strokeWidth="6" strokeLinecap="round" animate={unlocking ? { y: -8 } : { y: 0 }} transition={{ duration: 0.25 }} />
          <rect x="91" y="80" width="38" height="32" rx="6" fill="url(#gold)" stroke="#7a5512" strokeWidth="2.5" />
          <path d="M110,104 C103,99 101,94 104,91 C106,89 109,90 110,92 C111,90 114,89 116,91 C119,94 117,99 110,104Z" fill="#8a0c22" />
        </motion.g>
      </svg>
      {open && (
        <div className="chest-sparkles" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => (
            <motion.i key={i} style={{ left: `${20 + ((i * 37) % 60)}%` }} initial={{ y: 40, opacity: 0, scale: 0.4 }} animate={{ y: -90 - (i % 4) * 25, opacity: [0, 1, 0], scale: [0.4, 1, 0.6] }} transition={{ duration: 1.6, delay: 0.5 + i * 0.07, repeat: Infinity, repeatDelay: 0.8 }}>✦</motion.i>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- Reto 1: memorama ----------
function Memory({ cards, onWin }: { cards: { id: string; src?: string; emoji?: string }[]; onWin: () => void }) {
  const deck = useMemo(() => shuffle([...cards, ...cards].map((c, i) => ({ ...c, uid: i }))), [cards]);
  const [up, setUp] = useState<number[]>([]);
  const [found, setFound] = useState<Set<string>>(new Set());
  const [moves, setMoves] = useState(0);
  const busy = useRef(false);

  function flip(i: number) {
    if (busy.current || up.includes(i) || found.has(deck[i].id)) return;
    const next = [...up, i];
    setUp(next);
    if (next.length < 2) return;
    setMoves((m) => m + 1);
    busy.current = true;
    const [a, b] = next;
    if (deck[a].id === deck[b].id) {
      if (navigator.vibrate) navigator.vibrate(25);
      setTimeout(() => {
        const f = new Set(found).add(deck[a].id);
        setFound(f);
        setUp([]);
        busy.current = false;
        if (f.size === cards.length) setTimeout(onWin, 700);
      }, 380);
    } else {
      setTimeout(() => { setUp([]); busy.current = false; }, 850);
    }
  }

  return (
    <>
      <p className="aniv-sub">🃏 {moves} {moves === 1 ? "intento" : "intentos"} · {found.size} de {cards.length} parejas</p>
      <div className="memo-grid" style={{ gridTemplateColumns: `repeat(${cards.length <= 3 ? 3 : 4}, 1fr)` }}>
        {deck.map((c, i) => {
          const shown = up.includes(i) || found.has(c.id);
          return (
            <button key={c.uid} className={`memo-card ${found.has(c.id) ? "found" : ""}`} onClick={() => flip(i)} aria-label={shown ? "Carta destapada" : "Carta tapada"}>
              <motion.div className="memo-inner" initial={false} animate={{ rotateY: shown ? 180 : 0 }} transition={{ duration: 0.45, ease: [0.3, 0.7, 0.3, 1] }}>
                <span className="memo-face memo-back" aria-hidden="true">♥</span>
                <span className="memo-face memo-front">
                  {c.src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.src} alt="" draggable={false} />
                  ) : <span className="memo-emoji">{c.emoji}</span>}
                </span>
              </motion.div>
            </button>
          );
        })}
      </div>
    </>
  );
}

// ---------- Reto 2: pregunta ----------
function Quiz({ question, answers, hint, onWin }: { question: string; answers: string[]; hint: string; onWin: () => void }) {
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState(0);
  const [shake, setShake] = useState(0);
  const [gaveUp, setGaveUp] = useState(false);

  function check(e: React.FormEvent) {
    e.preventDefault();
    const n = norm(text);
    if (!n) return;
    const ok = answers.some((a) => { const A = norm(a); return A && (n === A || (A.length >= 3 && n.includes(A))); });
    if (ok) { if (navigator.vibrate) navigator.vibrate(25); onWin(); return; }
    setWrong((w) => w + 1);
    setShake((s) => s + 1);
    if (navigator.vibrate) navigator.vibrate([15, 40, 15]);
  }

  return (
    <>
      <div className="aniv-q">{question}</div>
      <motion.form className="aniv-answer" onSubmit={check} key={shake} animate={shake ? { x: [0, -9, 9, -6, 6, 0] } : undefined} transition={{ duration: 0.4 }}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Tu respuesta…" aria-label="Tu respuesta" autoComplete="off" />
        <button className="btn" type="submit" disabled={!text.trim()}>Responder</button>
      </motion.form>
      {wrong > 0 && !gaveUp && <p className="aniv-sub">Mmm… no es esa 🤭 {wrong >= 2 && hint ? "" : "Intenta otra vez."}</p>}
      {wrong >= 2 && hint && !gaveUp && <motion.p className="aniv-hint" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>💡 Pista: {hint}</motion.p>}
      {wrong >= 3 && !gaveUp && (
        <p style={{ textAlign: "center" }}><button className="btn-alt" onClick={() => setGaveUp(true)}>Me rindo 😅</button></p>
      )}
      {gaveUp && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ textAlign: "center" }}>
          <p className="aniv-hint">Era: <b>{answers[0]}</b>. Te lo perdono por esta vez 😘</p>
          <button className="btn" onClick={onWin}>Tomar mi número</button>
        </motion.div>
      )}
    </>
  );
}

// ---------- Reto 3: ordenar momentos ----------
function Order({ moments, onWin }: { moments: string[]; onWin: () => void }) {
  const [list, setList] = useState<number[]>(() => {
    const ids = moments.map((_, i) => i);
    let s = shuffle(ids);
    for (let k = 0; k < 10 && s.every((v, i) => v === i); k++) s = shuffle(ids);
    return s;
  });
  const [checked, setChecked] = useState(false);
  const [tries, setTries] = useState(0);

  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const n = [...list];
    [n[i], n[j]] = [n[j], n[i]];
    setList(n);
    setChecked(false);
  };
  function check() {
    setChecked(true);
    setTries((t) => t + 1);
    if (list.every((v, i) => v === i)) { if (navigator.vibrate) navigator.vibrate(25); setTimeout(onWin, 900); }
    else if (navigator.vibrate) navigator.vibrate([15, 40, 15]);
  }
  const right = list.filter((v, i) => v === i).length;

  return (
    <>
      <p className="aniv-sub">Del primero (arriba) al más reciente (abajo). Usa las flechas.</p>
      <ol className="order-list">
        {list.map((id, i) => (
          <motion.li key={id} layout transition={{ type: "spring", stiffness: 500, damping: 36 }} className={checked ? (id === i ? "ok" : "bad") : ""}>
            <span className="order-n">{i + 1}</span>
            <span className="order-t">{moments[id]}</span>
            <span className="order-btns">
              <button onClick={() => move(i, -1)} disabled={i === 0} aria-label="Subir">▲</button>
              <button onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="Bajar">▼</button>
            </span>
          </motion.li>
        ))}
      </ol>
      {checked && right < list.length && <p className="aniv-sub">{right} de {list.length} en su lugar. ¡Casi! Las rojas todavía no.</p>}
      <p style={{ textAlign: "center" }}>
        <button className="btn" onClick={check} disabled={checked && right === list.length}>{tries ? "Comprobar otra vez" : "Comprobar"}</button>
      </p>
    </>
  );
}

// ---------- Candado de 3 ruedas ----------
function Lock({ code, onOpen }: { code: string[]; onOpen: () => void }) {
  const [vals, setVals] = useState([0, 0, 0]);
  const [shake, setShake] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const spin = (i: number, d: number) => { setVals(vals.map((v, j) => (j === i ? (v + d + 10) % 10 : v))); setMsg(null); if (navigator.vibrate) navigator.vibrate(6); };
  function tryOpen() {
    if (vals.join("") === code.join("")) { if (navigator.vibrate) navigator.vibrate([30, 50, 60]); onOpen(); return; }
    setShake((s) => s + 1);
    setMsg("Mmm… esa no es la combinación. Revisa tus números 👀");
    if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
  }
  return (
    <>
      <p className="aniv-sub">Tus números, en orden: <b className="aniv-code">{code.join(" · ")}</b></p>
      <motion.div className="lock" key={shake} animate={shake ? { x: [0, -10, 10, -7, 7, 0] } : undefined} transition={{ duration: 0.45 }}>
        {vals.map((v, i) => (
          <div key={i} className="wheel">
            <button onClick={() => spin(i, 1)} aria-label={`Subir rueda ${i + 1}`}>▲</button>
            <div className="wheel-win" aria-live="polite">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={v} initial={{ y: -26, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 26, opacity: 0 }} transition={{ duration: 0.18 }}>{v}</motion.span>
              </AnimatePresence>
            </div>
            <button onClick={() => spin(i, -1)} aria-label={`Bajar rueda ${i + 1}`}>▼</button>
          </div>
        ))}
      </motion.div>
      <p style={{ textAlign: "center" }}><button className="btn aniv-big" onClick={tryOpen}>🔓 Abrir</button></p>
      {msg && <p className="aniv-sub">{msg}</p>}
    </>
  );
}

// ---------- Sobre con sello de lacre ----------
function Envelope({ onOpen }: { onOpen: () => void }) {
  const [broken, setBroken] = useState(false);
  return (
    <div className="aniv-env">
      <motion.button
        className="aniv-env-btn"
        onClick={() => { if (broken) return; setBroken(true); if (navigator.vibrate) navigator.vibrate(30); setTimeout(onOpen, 1500); }}
        initial={{ y: 60, opacity: 0, scale: 0.8 }}
        animate={broken ? { y: [0, 0, -30], opacity: [1, 1, 0], scale: [1, 1.02, 1.1] } : { y: 0, opacity: 1, scale: 1 }}
        transition={broken ? { duration: 1.5, times: [0, 0.6, 1] } : { type: "spring", stiffness: 160, damping: 14 }}
        aria-label="Romper el sello y abrir la carta"
      >
        <svg viewBox="0 -100 260 290" className="env-svg" aria-hidden="true">
          <rect x={10} y={20} width={240} height={150} rx={10} fill="#e9d3b0" stroke="#2b1a12" strokeWidth={3} />
          <motion.g initial={{ y: 0 }} animate={broken ? { y: -95 } : { y: 0 }} transition={{ delay: 0.55, duration: 0.7, ease: [0.3, 0.7, 0.3, 1] }}>
            <rect x={36} y={30} width={188} height={120} rx={4} fill="#fffdf7" stroke="#cdb89a" strokeWidth={2} />
            {[52, 70, 88, 106].map((y) => <path key={y} d={`M52,${y} H${y === 106 ? 150 : 208}`} stroke="#c9d6ea" strokeWidth={2} />)}
          </motion.g>
          <path d="M10,60 L130,128 L250,60 V160 Q250,170 240,170 H20 Q10,170 10,160 Z" fill="#f3e2c4" stroke="#2b1a12" strokeWidth={3} strokeLinejoin="round" />
          <motion.path d="M12,22 L130,104 L248,22 Z" fill="#e2c79c" stroke="#2b1a12" strokeWidth={3} strokeLinejoin="round"
            style={{ transformBox: "fill-box", transformOrigin: "50% 0%" }} initial={false} animate={broken ? { scaleY: -1 } : { scaleY: 1 }} transition={{ delay: 0.3, duration: 0.45 }} />
          {/* sello partido en dos mitades */}
          {[-1, 1].map((s) => (
            <motion.g key={s} initial={false} animate={broken ? { x: s * 70, y: 60, rotate: s * 50, opacity: 0 } : { x: 0, y: 0, rotate: 0, opacity: 1 }} transition={{ duration: 0.7, ease: "easeIn" }} style={{ transformBox: "fill-box", transformOrigin: "50% 50%" }}>
              <clipPath id={`half${s}`}><rect x={s < 0 ? 100 : 130} y={70} width={30} height={70} /></clipPath>
              <g clipPath={`url(#half${s})`}>
                <circle cx={130} cy={102} r={25} fill="#b3122b" stroke="#7d0b1e" strokeWidth={3} />
                <path d="M130,115 C118,106 116,99 121,95 C124,93 128,94 130,97 C132,94 136,93 139,95 C144,99 142,106 130,115Z" fill="#f6c9cf" />
              </g>
            </motion.g>
          ))}
        </svg>
        {!broken && <motion.span className="aniv-env-tip" animate={{ scale: [1, 1.06, 1] }} transition={{ repeat: Infinity, duration: 1.4 }}>Toca el sello 💌</motion.span>}
      </motion.button>
    </div>
  );
}

// ---------- Día del aniversario ----------
export function AnniversaryDay({ view }: { view: DayView }) {
  const c = view.content ?? {};
  const s = (k: string) => (typeof c[k] === "string" ? (c[k] as string).trim() : "");
  const key = `aas-aniv-${view.day}`;
  const digits = useMemo(() => {
    const d = s("code").replace(/\D/g, "").slice(0, 3);
    return (d.length === 3 ? d : "312").split("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.code]);
  const answers = s("answers").split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);
  const moments = s("moments").split(/\r?\n/).map((x) => x.trim()).filter(Boolean).slice(0, 7);
  const cards = useMemo(() => {
    const photos = (view.memo ?? []).map((m) => ({ id: `d${m.day}`, src: `/api/days/${m.day}/photo?size=thumb&v=${m.v}` }));
    return photos.length >= 3 ? photos.slice(0, 6) : EMOJIS.map((e, i) => ({ id: `e${i}`, emoji: e }));
  }, [view.memo]);
  const hasQuiz = !!s("question") && answers.length > 0;
  const hasOrder = moments.length >= 3;

  const [phase, setPhase] = useState<Phase>("map");
  const [prog, setProg] = useState<Progress>({ done: [false, false, false], opened: false });
  const [fresh, setFresh] = useState<number | null>(null);
  const [party, setParty] = useState(0);
  const [finale, setFinale] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem(key) ?? "null");
      if (p && Array.isArray(p.done)) {
        setProg({ done: [0, 1, 2].map((i) => !!p.done[i]), opened: !!p.opened });
        if (p.opened) setPhase("letter");
      }
    } catch { /* nada */ }
    setReady(true);
  }, [key]);
  useEffect(() => { if (ready) try { localStorage.setItem(key, JSON.stringify(prog)); } catch { /* sin espacio */ } }, [prog, ready, key]);

  // Que cada pantalla nueva empiece arriba.
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { top.current?.closest(".back-scroll")?.scrollTo({ top: 0, behavior: "smooth" }); }, [phase]);

  function win(i: number) {
    setProg((p) => ({ ...p, done: p.done.map((d, j) => d || j === i) }));
    setFresh(i);
    setParty((n) => n + 1);
    setPhase("map");
    setTimeout(() => setFresh(null), 2200);
  }
  function open() {
    setPhase("opening");
    setTimeout(() => setPhase("envelope"), 2600);
  }
  function readLetter() {
    setProg((p) => ({ ...p, opened: true }));
    setPhase("letter");
    setTimeout(() => setFinale(true), 400);
  }

  const title = s("title") || "Feliz aniversario";
  const allDone = prog.done.every(Boolean);
  const back = <button className="aniv-back" onClick={() => setPhase("map")}>← Volver al cofre</button>;

  return (
    <div className="letter aniv" ref={top}>
      {party > 0 && <Confetti key={party} />}
      <AnimatePresence>{finale && <Finale key="f" title={title} subtitle={s("finaleSub") || "Alvaro & Shari"} onClose={() => setFinale(false)} />}</AnimatePresence>
      <h2>{title}</h2>

      <AnimatePresence mode="wait">
        <motion.div key={phase} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }}>
          {phase === "map" && (
            <>
              <Paragraphs text={s("intro") || "Hoy es un día especial, así que tu sorpresa viene guardada en un cofre. Para abrirlo necesitas los 3 números del candado: cada reto que superes te da uno."} />
              <Chest state="locked" small />
              <div className="aniv-slots" aria-label="Números del candado">
                {digits.map((d, i) => (
                  <motion.span key={i} className={`aniv-slot ${prog.done[i] ? "on" : ""}`} animate={fresh === i ? { scale: [1, 1.5, 1], rotate: [0, -8, 0] } : {}} transition={{ duration: 0.6 }}>
                    {prog.done[i] ? d : "?"}
                  </motion.span>
                ))}
              </div>
              <AnimatePresence>
                {fresh !== null && (
                  <motion.p className="aniv-won" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                    ¡Ganaste el número {digits[fresh]}! ✨
                  </motion.p>
                )}
              </AnimatePresence>
              <div className="aniv-steps">
                {STEPS.map((st, i) => (
                  <motion.button
                    key={st.key}
                    className={`aniv-step ${prog.done[i] ? "done" : ""}`}
                    onClick={() => !prog.done[i] && setPhase(st.key)}
                    disabled={prog.done[i]}
                    whileTap={{ scale: 0.97 }}
                  >
                    <span className="aniv-step-ico" aria-hidden="true">{prog.done[i] ? "✓" : st.icon}</span>
                    <span className="aniv-step-txt"><b>Reto {i + 1}: {st.title}</b><small>{prog.done[i] ? `Número ganado: ${digits[i]}` : st.desc}</small></span>
                  </motion.button>
                ))}
              </div>
              {allDone && (
                <motion.p style={{ textAlign: "center" }} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.3 }}>
                  <button className="btn aniv-big" onClick={() => setPhase("lock")}>🔓 Abrir el cofre</button>
                </motion.p>
              )}
            </>
          )}

          {phase === "memo" && <>{back}<h3 className="aniv-h">Reto 1: Memorama</h3><Memory cards={cards} onWin={() => win(0)} /></>}

          {phase === "quiz" && (
            <>{back}<h3 className="aniv-h">Reto 2: Nuestra historia</h3>
              {hasQuiz ? <Quiz question={s("question")} answers={answers} hint={s("hint")} onWin={() => win(1)} /> : (
                <><p className="aniv-sub">Este reto viene de regalo 🎁</p><p style={{ textAlign: "center" }}><button className="btn" onClick={() => win(1)}>Tomar mi número</button></p></>
              )}
            </>
          )}

          {phase === "order" && (
            <>{back}<h3 className="aniv-h">Reto 3: Ordena los momentos</h3>
              {hasOrder ? <Order moments={moments} onWin={() => win(2)} /> : (
                <><p className="aniv-sub">Este reto viene de regalo 🎁</p><p style={{ textAlign: "center" }}><button className="btn" onClick={() => win(2)}>Tomar mi número</button></p></>
              )}
            </>
          )}

          {phase === "lock" && <>{back}<Chest state="locked" small /><Lock code={digits} onOpen={open} /></>}

          {phase === "opening" && (
            <>
              <Chest state="open" />
              <motion.p className="aniv-won" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}>¡Se abrió! Hay algo adentro…</motion.p>
            </>
          )}

          {phase === "envelope" && <Envelope onOpen={readLetter} />}

          {phase === "letter" && (
            <>
              <motion.div className="aniv-paper" initial={{ opacity: 0, y: 30, rotateX: 25 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}>
                {s("letterTitle") && <h3 className="aniv-letter-t">{s("letterTitle")}</h3>}
                {s("body") ? <Paragraphs text={s("body")} /> : <p className="pending">Tu carta todavía se está escribiendo…</p>}
                {s("signature") && <div className="sign"><span className="script">{s("signature")}</span></div>}
              </motion.div>
              <motion.div className="aniv-gift" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.6, type: "spring", stiffness: 200, damping: 15 }}>
                <motion.span className="aniv-gift-ico" animate={{ rotate: [0, -10, 10, -6, 6, 0] }} transition={{ repeat: Infinity, repeatDelay: 2.2, duration: 0.8 }} aria-hidden="true">🎁</motion.span>
                <b>Tu regalo te espera</b>
                <span>{s("gift") || "Pídeselo a Alvaro… está más cerca de lo que crees 😉"}</span>
              </motion.div>
              <p style={{ textAlign: "center", display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
                <button className="btn-alt" onClick={() => setFinale(true)}>Ver los fuegos otra vez ✨</button>
                <button className="btn-alt" onClick={() => { setProg({ done: [false, false, false], opened: false }); setPhase("map"); }}>Jugar los retos otra vez</button>
              </p>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
