"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import type { DayView } from "@/lib/calendar";
import { Confetti } from "./Confetti";

type Level = 9 | 16 | 32;
type Best = Partial<Record<string, { moves: number; secs: number }>>;

const LEVELS: { pieces: Level; label: string; cls: string }[] = [
  { pieces: 9, label: "Fácil · 9 piezas", cls: "btn" },
  { pieces: 16, label: "Difícil · 16 piezas", cls: "btn light" },
  { pieces: 32, label: "Experta · 32 piezas", cls: "btn red" },
];

// Columnas × filas. 32 no es un cuadrado: se elige 4×8 u 8×4 según la forma de la foto,
// para que cada pieza quede lo más cuadrada posible.
function gridFor(pieces: Level, ratio: number): [number, number] {
  if (pieces === 9) return [3, 3];
  if (pieces === 16) return [4, 4];
  const opts: [number, number][] = [[4, 8], [8, 4]];
  const off = ([c, r]: [number, number]) => Math.abs(Math.log((ratio * r) / c));
  return off(opts[0]) <= off(opts[1]) ? opts[0] : opts[1];
}

function Paragraphs({ text }: { text?: string }) {
  if (!text) return null;
  return <>{text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p.trim()}</p>)}</>;
}

const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

// Mezcla las piezas: nunca sale resuelto y casi ninguna queda en su sitio.
function shuffled(total: number): number[] {
  for (;;) {
    const a = Array.from({ length: total }, (_, k) => k);
    for (let k = total - 1; k > 0; k--) {
      const j = Math.floor(Math.random() * (k + 1));
      [a[k], a[j]] = [a[j], a[k]];
    }
    if (a.filter((t, k) => t === k).length <= Math.floor(total / 5)) return a;
  }
}

// Reverso del puzzle: la foto del día en piezas; se tocan dos para intercambiarlas.
export function PuzzleDay({ view }: { view: DayView }) {
  const c = view.content ?? {};
  const photo = view.photo;
  const src = photo ? `/api/days/${view.day}/photo?v=${photo.v}` : "";
  const key = `aas-puzzle-${view.day}`;
  const [loaded, setLoaded] = useState(false);
  const [level, setLevel] = useState<Level | null>(null);
  const [order, setOrder] = useState<number[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [secs, setSecs] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [solved, setSolved] = useState(false);
  const [peek, setPeek] = useState(false);
  const [party, setParty] = useState(0);
  const [best, setBest] = useState<Best>({});
  const [record, setRecord] = useState(false);
  const flash = useRef<number | null>(null);
  const [wrong, setWrong] = useState<number | null>(null);

  useEffect(() => {
    try { setBest(JSON.parse(localStorage.getItem(key) ?? "{}")); } catch { /* nada */ }
  }, [key]);

  // Precarga la foto para que las piezas no aparezcan vacías.
  useEffect(() => {
    if (!src) return;
    const img = new Image();
    img.onload = () => setLoaded(true);
    img.onerror = () => setLoaded(true);
    img.src = src;
  }, [src]);

  // Cronómetro: empieza con el primer movimiento y para al resolver.
  useEffect(() => {
    if (!startedAt || solved) return;
    const t = setInterval(() => setSecs(Math.floor((Date.now() - startedAt) / 1000)), 500);
    return () => clearInterval(t);
  }, [startedAt, solved]);

  useEffect(() => () => { if (flash.current) clearTimeout(flash.current); }, []);

  const ratio = photo ? photo.w / photo.h : 1;
  const [cols, rows] = gridFor(level ?? 9, ratio);

  function start(l: Level) {
    setLevel(l);
    setOrder(shuffled(l));
    setSel(null);
    setMoves(0);
    setSecs(0);
    setStartedAt(null);
    setSolved(false);
    setRecord(false);
  }

  function tap(pos: number) {
    if (solved || !level) return;
    if (sel === null) return setSel(pos);
    if (sel === pos) return setSel(null);
    const next = [...order];
    [next[sel], next[pos]] = [next[pos], next[sel]];
    setOrder(next);
    setSel(null);
    setMoves((m) => m + 1);
    const t0 = startedAt ?? Date.now();
    if (!startedAt) setStartedAt(t0);
    if (navigator.vibrate) navigator.vibrate(10);
    // Si ninguna de las dos quedó en su sitio, un pequeño temblor.
    if (next[sel] !== sel && next[pos] !== pos) {
      setWrong(pos);
      if (flash.current) clearTimeout(flash.current);
      flash.current = window.setTimeout(() => setWrong(null), 350);
    }
    if (next.every((t, k) => t === k)) {
      const total = Math.max(1, Math.round((Date.now() - t0) / 1000));
      const m = moves + 1;
      setSecs(total);
      setSolved(true);
      setParty((p) => p + 1);
      if (navigator.vibrate) navigator.vibrate([30, 60, 30]);
      const k = String(level);
      const prev = best[k];
      if (!prev || m < prev.moves || (m === prev.moves && total < prev.secs)) {
        const nb = { ...best, [k]: { moves: m, secs: total } };
        setBest(nb);
        setRecord(!!prev);
        try { localStorage.setItem(key, JSON.stringify(nb)); } catch { /* sin espacio */ }
      }
    }
  }

  const title = c.title ? String(c.title) : "Arma nuestra foto";

  if (!photo) {
    return (
      <div className="letter">
        <h2>{title}</h2>
        <p className="pending">Las piezas todavía se están recortando… vuelve en un ratito.</p>
      </div>
    );
  }

  return (
    <div className="letter puzzle">
      {party > 0 && <Confetti key={party} />}
      <h2>{title}</h2>

      {!level ? (
        <>
          <Paragraphs text={c.intro ? String(c.intro) : "Esta foto se rompió en pedacitos. Toca dos piezas para cambiarlas de lugar hasta armarla de nuevo."} />
          <div className="pz-pick">
            {LEVELS.map((l) => {
              const b = best[String(l.pieces)];
              return (
                <button key={l.pieces} className={l.cls} onClick={() => start(l.pieces)} disabled={!loaded}>
                  {l.label}{b && <small>Tu mejor: {b.moves} mov. en {fmtTime(b.secs)}</small>}
                </button>
              );
            })}
          </div>
          {!loaded && <p className="pending" style={{ textAlign: "center" }}>Cargando la foto…</p>}
        </>
      ) : (
        <>
          <div className="pz-stats" aria-live="polite">
            <span>🧩 {moves} {moves === 1 ? "movimiento" : "movimientos"}</span>
            <span>⏱ {fmtTime(secs)}</span>
          </div>
          <div
            className={`pz-board ${solved ? "solved" : ""} ${level === 32 ? "many" : ""}`}
            style={{ aspectRatio: `${photo.w} / ${photo.h}`, width: `min(100%, calc(60vh * ${ratio.toFixed(4)}))`, gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }}
          >
            {order.map((tile, pos) => {
              const col = tile % cols, row = Math.floor(tile / cols);
              return (
                <motion.button
                  key={tile}
                  layout
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className={`pz-tile ${sel === pos ? "sel" : ""} ${!solved && tile === pos ? "ok" : ""}`}
                  style={{
                    backgroundImage: `url(${src})`,
                    backgroundSize: `${cols * 100}% ${rows * 100}%`,
                    backgroundPosition: `${(col / (cols - 1)) * 100}% ${(row / (rows - 1)) * 100}%`,
                  }}
                  animate={wrong === pos ? { x: [0, -4, 4, -2, 0] } : { x: 0 }}
                  onClick={() => tap(pos)}
                  aria-label={`Pieza ${pos + 1}${sel === pos ? " (elegida)" : ""}`}
                  disabled={solved}
                />
              );
            })}
            {peek && !solved && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="pz-peek" src={src} alt="La foto completa" />
            )}
            {solved && (
              // Al terminar, la foto entera encima: sin las rayitas entre piezas.
              // eslint-disable-next-line @next/next/no-img-element
              <motion.img className="pz-full" src={src} alt="" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.45, duration: 0.5 }} />
            )}
            {solved && <motion.div className="pz-shine" initial={{ x: "-120%" }} animate={{ x: "120%" }} transition={{ duration: 1.2, delay: 0.3 }} aria-hidden="true" />}
          </div>

          {!solved ? (
            <div className="pz-actions">
              <button
                className="btn-alt"
                onPointerDown={() => setPeek(true)}
                onPointerUp={() => setPeek(false)}
                onPointerLeave={() => setPeek(false)}
                onPointerCancel={() => setPeek(false)}
                onContextMenu={(e) => e.preventDefault()}
              >
                👀 Mantén para ver la foto
              </button>
              <button className="btn-alt" onClick={() => start(level)}>🔀 Mezclar de nuevo</button>
            </div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.7 }}>
              <p className="pz-done">
                ¡La armaste! 🎉 {moves} movimientos en {fmtTime(secs)}.
                {record && <><br /><b>¡Nuevo récord!</b></>}
              </p>
              <Paragraphs text={c.message ? String(c.message) : undefined} />
              {c.signature && <div className="sign"><span className="script">{String(c.signature)}</span></div>}
              <p style={{ textAlign: "center" }}>
                <button className="btn-alt" onClick={() => setLevel(null)}>Jugar otra vez</button>
              </p>
            </motion.div>
          )}
        </>
      )}
    </div>
  );
}
