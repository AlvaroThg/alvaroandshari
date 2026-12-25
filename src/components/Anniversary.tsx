"use client";
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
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

export function Paragraphs({ text }: { text?: string }) {
  if (!text) return null;
  return <>{text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p.split("\n").map((l, j, a) => <span key={j}>{l}{j < a.length - 1 && <br />}</span>)}</p>)}</>;
}

// ---------- Piezas 3D ----------
// El cofre y el sobre son objetos 3D de verdad: cada cara es un div con su transform 3D dentro de un
// contexto preserve-3d, y es el navegador el que decide qué tapa a qué según la profundidad.
// Nada que tenga preserve-3d puede llevar opacity ni filter (lo aplanaría): solo se animan giros.

/** Una cara plana centrada en el origen de su grupo 3D. */
function F({ w, h, t, className, style, children }: { w: number; h: number; t: string; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return <div className={`f3 ${className ?? ""}`} style={{ width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2, transform: t, ...style }}>{children}</div>;
}
const shade = (v: number) => ({ "--sh": v.toFixed(2) }) as CSSProperties;

// ---------- Cofre ----------
// Caja de madera sin tapa (por fuera madera, por dentro terciopelo) y una tapa curva hecha de tablas.
// La tapa gira sobre su bisagra, que es el borde de arriba y de atrás de la caja.
const LID_STRIPS = 7;

function Chest({ state, small }: { state: "locked" | "open"; small?: boolean }) {
  const open = state === "open";
  const k = small ? 0.72 : 1;
  const w = 190 * k, h = 86 * k, d = 118 * k, lh = 44 * k, r = 7 * k;
  const top = -h / 2; // y del borde de arriba de la caja (el origen está en su centro)

  // Perfil de la tapa (media elipse) de adelante (φ = 0) hacia atrás (φ = π).
  const arc = Array.from({ length: LID_STRIPS + 1 }, (_, i) => {
    const p = (Math.PI * i) / LID_STRIPS;
    return { y: top - lh * Math.sin(p), z: (d / 2) * Math.cos(p) };
  });
  const strips = arc.slice(0, -1).map((a, i) => {
    const b = arc[i + 1];
    const L = Math.hypot(a.y - b.y, a.z - b.z);
    const al = Math.atan2((a.z - b.z) / L, (a.y - b.y) / L); // gira la tabla para que su "abajo" apunte hacia adelante
    const lit = Math.max(0, 0.7 * Math.sin(al) + 0.7 * Math.cos(al)); // luz que viene de adelante y de arriba
    return { y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, L, deg: (al * 180) / Math.PI, sh: 0.34 * (1 - lit) };
  });
  const side = arc.map((p) => `${(d / 2 - p.z).toFixed(1)},${(p.y - (top - lh)).toFixed(1)}`).join(" ");
  const rim = `polygon(evenodd, 0 0, ${w}px 0, ${w}px ${d}px, 0 ${d}px, 0 0, ${r}px ${r}px, ${r}px ${d - r}px, ${w - r}px ${d - r}px, ${w - r}px ${r}px, ${r}px ${r}px)`;

  return (
    <div className={`c3 ${small ? "small" : ""}`} aria-hidden="true">
      {open && (
        <motion.div className="chest-rays" initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1, rotate: 360 }}
          transition={{ opacity: { duration: 0.6, delay: 1.1 }, scale: { duration: 0.9, delay: 1.1 }, rotate: { duration: 18, repeat: Infinity, ease: "linear" } }} />
      )}
      <motion.div
        className="c3-scene"
        initial={{ rotateX: -16, rotateY: -28 }}
        animate={open ? { rotateX: -34, rotateY: -14 } : { rotateX: -16, rotateY: [-34, -20, -34] }}
        transition={open ? { delay: 0.4, duration: 1.4, ease: [0.4, 0, 0.2, 1] } : { rotateY: { duration: 7, repeat: Infinity, ease: "easeInOut" }, rotateX: { duration: 0.5 } }}
      >
        {/* sombra en el piso */}
        <F w={w + 70 * k} h={d + 70 * k} t={`translate3d(0,${h / 2 + 1}px,0) rotateX(90deg)`} className="c3-shadow" />

        {/* interior de terciopelo: pared de atrás, paredes de los lados y piso con la luz */}
        <F w={w - 2 * r} h={h - r} t={`translate3d(0,${-r / 2}px,${-d / 2 + r}px)`} className="c3-in" style={shade(0)} />
        <F w={d - 2 * r} h={h - r} t={`translate3d(${-w / 2 + r}px,${-r / 2}px,0) rotateY(90deg)`} className="c3-in" style={shade(0.15)} />
        <F w={d - 2 * r} h={h - r} t={`translate3d(${w / 2 - r}px,${-r / 2}px,0) rotateY(-90deg)`} className="c3-in" style={shade(0.3)} />
        <F w={w - 2 * r} h={d - 2 * r} t={`translate3d(0,${h / 2 - r}px,0) rotateX(90deg)`} className="c3-in c3-floor">
          <motion.div className="c3-glow" initial={{ opacity: 0 }} animate={{ opacity: open ? 1 : 0 }} transition={{ delay: 1.0, duration: 0.8 }} />
        </F>

        {/* caja por fuera: atrás, lados, frente y el borde dorado de arriba */}
        <F w={w} h={h} t={`translate3d(0,0,${-d / 2}px) rotateY(180deg)`} className="c3-wood" style={shade(0.36)} />
        <F w={d} h={h} t={`translate3d(${-w / 2}px,0,0) rotateY(-90deg)`} className="c3-wood c3-side" style={shade(0.3)} />
        <F w={d} h={h} t={`translate3d(${w / 2}px,0,0) rotateY(90deg)`} className="c3-wood c3-side" style={shade(0.16)} />
        <F w={w} h={h} t={`translate3d(0,0,${d / 2}px)`} className="c3-wood c3-front" style={shade(0)} />
        <F w={w} h={d} t={`translate3d(0,${top}px,0) rotateX(90deg)`} className="c3-rim" style={{ clipPath: rim }} />

        {/* tapa: grupo en la bisagra → giro → de vuelta a las coordenadas de la caja */}
        <div className="c3-g" style={{ transform: `translate3d(0,${top}px,${-d / 2}px)` }}>
          <motion.div className="c3-g" style={{ transformOrigin: "0 0" }} initial={{ rotateX: 0 }} animate={{ rotateX: open ? 112 : 0 }}
            transition={{ delay: 0.7, type: "spring", stiffness: 60, damping: 9 }}>
            <div className="c3-g" style={{ transform: `translate3d(0,${-top}px,${d / 2}px)` }}>
              {/* por dentro de la tapa: terciopelo con un corazón bordado */}
              <F w={w} h={d} t={`translate3d(0,${top}px,0) rotateX(-90deg)`} className="c3-under">
                <svg viewBox="0 0 40 36"><path d="M20,33 C7,24 2,17 5,10 C8,3 16,3 20,10 C24,3 32,3 35,10 C38,17 33,24 20,33Z" fill="none" stroke="#e8c463" strokeWidth="2.2" strokeDasharray="3 2" /></svg>
              </F>
              {[-1, 1].map((sx) => (
                <F key={sx} w={d} h={lh} t={`translate3d(${(sx * w) / 2}px,${top - lh / 2}px,0) rotateY(${sx * 90}deg)`}>
                  <svg viewBox={`0 0 ${d} ${lh}`}>
                    <polygon points={side} fill={sx < 0 ? "#6a3519" : "#82441f"} />
                    <polyline points={side} fill="none" stroke="#e0b752" strokeWidth={5 * k} strokeLinejoin="round" />
                    <polygon points={side} fill="none" stroke="#3a1a0b" strokeWidth="2" strokeLinejoin="round" />
                  </svg>
                </F>
              ))}
              {strips.map((s, i) => (
                <F key={i} w={w} h={s.L + 0.8} t={`translate3d(0,${s.y}px,${s.z}px) rotateX(${s.deg}deg)`} className={`c3-strip ${i === 0 ? "lip" : ""}`} style={shade(s.sh)} />
              ))}
            </div>
          </motion.div>
        </div>

        {/* candado: sobre el frente; se suelta y desaparece antes de que se mueva la tapa */}
        <F w={36 * k} h={44 * k} t={`translate3d(0,${top + 12 * k}px,${d / 2 + 2}px)`} className="c3-lock">
          <motion.div initial={{ scale: 1, opacity: 1 }} animate={open ? { scale: [1, 1.15, 0.5], opacity: [1, 1, 0] } : { scale: 1, opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.45, times: [0, 0.35, 1], ease: "easeIn" }}>
            <svg viewBox="0 0 36 44">
              <motion.path d="M10,19 V11 Q10,3 18,3 Q26,3 26,11 V19" fill="none" stroke="#b9b9c4" strokeWidth="4" strokeLinecap="round"
                initial={{ y: 0 }} animate={open ? { y: -6 } : { y: 0 }} transition={{ duration: 0.2 }} />
              <rect x="3" y="17" width="30" height="25" rx="5" fill="#e0b752" stroke="#7a5512" strokeWidth="2" />
              <path d="M18,36 C12,32 10,28 13,25 C15,23 17,24 18,26 C19,24 21,23 23,25 C26,28 24,32 18,36Z" fill="#8a0c22" />
            </svg>
          </motion.div>
        </F>
      </motion.div>
      {open && (
        <>
          <motion.div className="c3-light" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: [0, 1, 0.8], scale: 1 }} transition={{ delay: 1.0, duration: 1.2 }} />
          <div className="chest-sparkles">
            {Array.from({ length: 14 }, (_, i) => (
              <motion.i key={i} style={{ left: `${22 + ((i * 37) % 56)}%` }} initial={{ y: 10, opacity: 0, scale: 0.4 }} animate={{ y: -90 - (i % 4) * 22, opacity: [0, 1, 0], scale: [0.4, 1, 0.6] }}
                transition={{ duration: 1.6, delay: 1.2 + i * 0.07, repeat: Infinity, repeatDelay: 0.8 }}>✦</motion.i>
            ))}
          </div>
        </>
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
// De atrás hacia adelante: fondo (z -6), carta (z -2), bolsillo (z 0), solapa cerrada (z +2) y sello (z +8).
// La solapa es una sola pieza con dos caras que gira 180° sobre el borde de arriba. Su eje está en z -3,
// así que al terminar de girar queda en z -8: físicamente detrás de la carta, como en un sobre real.
const EW = 240, EH = 150, EF = 92; // ancho, alto y largo de la solapa

function Envelope({ onOpen }: { onOpen: () => void }) {
  const [broken, setBroken] = useState(false);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const top = -EH / 2;
  const flap = `M2,1.5 H${EW - 2} L${EW / 2 + 6},${EF - 4} Q${EW / 2},${EF} ${EW / 2 - 6},${EF - 4} Z`;
  return (
    <div className="aniv-env">
      <motion.button
        className="aniv-env-btn"
        onClick={() => { if (broken) return; setBroken(true); if (navigator.vibrate) navigator.vibrate(30); setTimeout(onOpen, 2300); }}
        initial={{ y: 60, opacity: 0, scale: 0.85 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 160, damping: 15 }}
        aria-label="Romper el sello y abrir la carta"
      >
        <div className="e3" aria-hidden="true">
          <div className="e3-shadow" />
          {/* al abrirse se inclina hacia atrás, para ver la solapa girando desde arriba */}
          <motion.div className="e3-scene" initial={{ rotateX: 0, rotateY: 0 }} animate={broken ? { rotateX: 18, rotateY: 0 } : { rotateX: 0, rotateY: [-8, 8, -8] }}
            transition={broken ? { duration: 0.5, ease: "easeOut" } : { rotateY: { duration: 5, repeat: Infinity, ease: "easeInOut" } }}>
            {/* fondo: el interior del sobre */}
            <F w={EW} h={EH} t="translateZ(-6px)">
              <svg viewBox={`0 0 ${EW} ${EH}`}><rect x="1.5" y="1.5" width={EW - 3} height={EH - 3} rx="8" fill="#c9a774" stroke="#2b1a12" strokeWidth="3" /></svg>
            </F>
            {/* la carta: sube cuando la solapa ya terminó de abrirse */}
            <F w={EW - 30} h={EH - 16} t="translate3d(0,4px,-2px)">
              <motion.div className="e3-paper" initial={{ y: 0 }} animate={{ y: broken ? -EH * 0.62 : 0 }} transition={{ delay: 1.2, duration: 0.8, ease: [0.3, 0.7, 0.3, 1] }}>
                <svg viewBox={`0 0 ${EW - 30} ${EH - 16}`}>
                  <rect x="1" y="1" width={EW - 32} height={EH - 18} rx="4" fill="#fffdf7" stroke="#cdb89a" strokeWidth="2" />
                  {[22, 40, 58, 76].map((y) => <path key={y} d={`M18,${y} H${y === 76 ? 120 : EW - 48}`} stroke="#c9d6ea" strokeWidth="2" />)}
                  <path d={`M${(EW - 30) / 2},${EH - 34} c-7,-5 -9,-10 -6,-13 c2,-2 5,-1 6,1 c1,-2 4,-3 6,-1 c3,3 1,8 -6,13Z`} fill="#c8102e" opacity=".8" />
                </svg>
              </motion.div>
            </F>
            {/* bolsillo (frente del sobre), con la abertura en V arriba */}
            <F w={EW} h={EH} t="translateZ(0px)">
              <svg viewBox={`0 0 ${EW} ${EH}`}>
                <path d={`M1.5,1.5 L${EW / 2},${EH * 0.56} L${EW - 1.5},1.5 V${EH - 9} Q${EW - 1.5},${EH - 1.5} ${EW - 9},${EH - 1.5} H9 Q1.5,${EH - 1.5} 1.5,${EH - 9} Z`}
                  fill="#f1dfbf" stroke="#2b1a12" strokeWidth="3" strokeLinejoin="round" />
                <path d={`M5,${EH - 4} L${EW / 2 - 14},${EH * 0.52} M${EW - 5},${EH - 4} L${EW / 2 + 14},${EH * 0.52}`} stroke="#d9c09a" strokeWidth="2" />
              </svg>
            </F>
            {/* solapa: bisagra en el borde de arriba → giro → sus dos caras */}
            <div className="c3-g" style={{ transform: `translate3d(0,${top}px,-3px)` }}>
              <motion.div className="c3-g" style={{ transformOrigin: "0 0" }} initial={{ rotateX: 0 }} animate={{ rotateX: broken ? 180 : 0 }}
                transition={{ delay: 0.35, duration: 0.9, ease: [0.5, 0, 0.25, 1] }}>
                <F w={EW} h={EF} t={`translate3d(0,${EF / 2}px,5px)`}>
                  <svg viewBox={`0 0 ${EW} ${EF}`}><path d={flap} fill="#e4c99e" stroke="#2b1a12" strokeWidth="3" strokeLinejoin="round" /></svg>
                </F>
                <F w={EW} h={EF} t={`translate3d(0,${EF / 2}px,5px) rotateY(180deg)`}>
                  <svg viewBox={`0 0 ${EW} ${EF}`}>
                    <path d={flap} fill="#a8102a" stroke="#2b1a12" strokeWidth="3" strokeLinejoin="round" />
                    <path d={`M18,8 H${EW - 18} L${EW / 2},${EF - 16} Z`} fill="#c8102e" stroke="#e8c463" strokeWidth="1.6" strokeDasharray="4 3" strokeLinejoin="round" />
                  </svg>
                </F>
              </motion.div>
            </div>
            {/* sello: se parte en dos mitades que salen volando (lo primero que pasa) */}
            <F w={56} h={56} t={`translate3d(0,${top + EF - 22}px,8px)`}>
              {[-1, 1].map((s) => (
                <motion.div key={s} className="e3-seal" initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
                  animate={broken ? { x: s * 60, y: 50, rotate: s * 50, opacity: 0 } : { x: 0, y: 0, rotate: 0, opacity: 1 }} transition={{ duration: 0.5, ease: "easeIn" }}>
                  <svg viewBox="0 0 56 56">
                    <clipPath id={`h${uid}${s}`}><rect x={s < 0 ? 0 : 28} y="0" width="28" height="56" /></clipPath>
                    <g clipPath={`url(#h${uid}${s})`}>
                      <circle cx="28" cy="28" r="24" fill="#b3122b" stroke="#7d0b1e" strokeWidth="3" />
                      <path d="M28,41 C16,32 14,25 19,21 C22,19 26,20 28,23 C30,20 34,19 37,21 C42,25 40,32 28,41Z" fill="#f6c9cf" />
                    </g>
                  </svg>
                </motion.div>
              ))}
            </F>
          </motion.div>
        </div>
        <motion.span className="aniv-env-tip" animate={broken ? { opacity: 0 } : { opacity: 1, scale: [1, 1.06, 1] }} transition={broken ? { duration: 0.2 } : { repeat: Infinity, duration: 1.4 }}>
          Toca el sello 💌
        </motion.span>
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
