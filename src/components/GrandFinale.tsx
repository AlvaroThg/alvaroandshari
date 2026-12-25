"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import type { FinaleAudio } from "@/lib/finaleAudio";
import { createFinaleEngine, type Cue, type FinaleEngine } from "@/lib/fireworks";

// Gran final del día 25 a pantalla completa. Este componente pone lo que es HTML (textos, espiral de fotos,
// cuenta regresiva, botones) y el motor de src/lib/fireworks.ts lleva el reloj, los fuegos y las chispas.

const SPIRAL = 7.6; // segundos que dura la espiral de fotos

export type FinalePhoto = { day: number; src: string };

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x); };

export function GrandFinale({ photos, days, title, subtitle, audio, onClose }: {
  photos: FinalePhoto[];
  days: number; // cuántos días hubo antes de este
  title: string;
  subtitle?: string;
  audio: FinaleAudio | null;
  onClose: () => void;
}) {
  const bg = useRef<HTMLCanvasElement>(null);
  const fx = useRef<HTMLCanvasElement>(null);
  const shaker = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const engine = useRef<FinaleEngine | null>(null);
  const falling = useRef(false);
  const [cue, setCue] = useState<Cue | null>(null);
  const [muted, setMuted] = useState(false);
  const [tapped, setTapped] = useState(false);
  const reduced = useMemo(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, []);
  const hasSpiral = photos.length >= 3 && !reduced;
  const n = photos.length;

  // Espiral: cada foto entra girando desde abajo, da vueltas alrededor del centro y al final todas caen al medio.
  const moveSpiral = useCallback((t: number) => {
    const w = window.innerWidth, h = window.innerHeight;
    const R = Math.min(w * 0.41, h * 0.36, 330);
    if (t >= SPIRAL - 1.25 && !falling.current) { falling.current = true; audio?.whoosh(1.25); }
    const inn = smooth(t / 1.7), out = clamp01((t - (SPIRAL - 1.25)) / 1.25), fall = out * out * out;
    const turn = t * 62 + 300 * inn + fall * 620;
    const perTurn = Math.min(n, 8), dy = Math.min((h * 0.62) / Math.max(1, n - 1), h * 0.035);
    cards.current.forEach((el, i) => {
      if (!el) return;
      const own = smooth((t - 0.045 * i) / 1.1);
      const a = turn + (i * 360) / perTurn;
      const y = (i - (n - 1) / 2) * dy;
      const r = R * (0.25 + 0.75 * own) * (1 - fall);
      const yy = (y + (1 - own) * h * 0.75 + Math.sin(t * 1.6 + i) * 5) * (1 - fall);
      el.style.transform = `translate3d(0, ${yy.toFixed(1)}px, 0) rotateY(${a.toFixed(2)}deg) translateZ(${r.toFixed(1)}px) scale(${((0.55 + 0.45 * own) * (1 - fall * 0.85)).toFixed(3)})`;
      el.style.visibility = t < 0.045 * i || out >= 1 ? "hidden" : "visible";
    });
    if (out >= 1 && flash.current) flash.current.style.opacity = String(Math.max(0, 0.95 - (t - SPIRAL) * 2.4));
  }, [n, audio]);

  useEffect(() => {
    if (!bg.current || !fx.current || !shaker.current || !flash.current) return;
    let e: FinaleEngine | null = null, gone = false;
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-script").trim() || "cursive";
    const start = () => {
      if (gone) return;
      e = engine.current = createFinaleEngine({
        bg: bg.current!, fx: fx.current!, shaker: shaker.current!, flash: flash.current!,
        audio, scriptFont: font, hasSpiral, reduced, spiralSeconds: SPIRAL,
        onCue: setCue,
        onSpiral: moveSpiral,
      });
    };
    // Los nombres se escriben con la letra del sitio: hay que tenerla lista antes de empezar.
    document.fonts.load(`400 80px ${font}`, "Alvaro & Shari").then(start, start);
    return () => { gone = true; e?.destroy(); engine.current = null; };
    // El show se arma una sola vez por apertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // El fondo no se desplaza mientras dura el show, y Escape cierra el show (no la tarjeta de atrás).
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return;
      ev.stopImmediatePropagation();
      closeRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => { document.documentElement.style.overflow = prev; window.removeEventListener("keydown", onKey, true); };
  }, []);

  function tap(ev: RPointerEvent) {
    if ((ev.target as HTMLElement).closest("button")) return;
    audio?.resume(); // iPhone puede dejar el audio en pausa
    engine.current?.tap(ev.clientX, ev.clientY);
    if (cue === "end") setTapped(true);
  }
  function toggleSound() {
    audio?.setMuted(!muted);
    setMuted(!muted);
  }

  const count = cue === "count3" ? 3 : cue === "count2" ? 2 : cue === "count1" ? 1 : 0;
  const canSkip = cue !== "names" && cue !== "end";

  return createPortal(
    <motion.div className="gf" role="dialog" aria-modal="true" aria-label={title} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }} onPointerDown={tap}>
      <div className="gf-shake" ref={shaker}>
        <canvas ref={bg} className="gf-cv" aria-hidden="true" />
        <canvas ref={fx} className="gf-cv" aria-hidden="true" />
        <Hills />
        <Hills second />
      </div>

      {hasSpiral && (cue === "spiral" || cue === "intro2") && (
        <div className="gf-spiral" aria-hidden="true">
          <div className="gf-helix">
            {photos.map((p, i) => (
              <div key={p.day} className="gf-card" ref={(el) => { cards.current[i] = el; }} style={{ visibility: "hidden" }}>
                <div className="gf-face">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.src} alt="" draggable={false} />
                  <span>Día {p.day}</span>
                </div>
                <div className="gf-face gf-back"><i>❄</i></div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="gf-flash" ref={flash} aria-hidden="true" />

      <div className="gf-center" aria-live="polite">
        <AnimatePresence>
          {cue === "intro1" && <Say key="a">{days} días…</Say>}
          {cue === "intro2" && <Say key="b">…y hoy, el último</Say>}
          {count > 0 && (
            <motion.div key={count} className="gf-count" initial={{ scale: 2.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0, transition: { duration: 0.22 } }} transition={{ type: "spring", stiffness: 260, damping: 17 }}>
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="46" />
                <motion.circle cx="50" cy="50" r="46" className="on" initial={{ pathLength: 1 }} animate={{ pathLength: 0 }} transition={{ duration: 0.95, ease: "linear" }} />
              </svg>
              <span>{count}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {cue === "end" && (
        <div className="gf-end">
          <motion.div className="gf-title" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 90, damping: 12, delay: 0.3 }}>{title}</motion.div>
          {subtitle && <motion.div className="gf-sub" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2, duration: 0.9 }}>{subtitle}</motion.div>}
          <motion.button className="gf-go" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2, duration: 0.7 }} onClick={onClose}>Seguir ✨</motion.button>
        </div>
      )}
      {cue === "end" && !tapped && (
        <motion.p className="gf-hint" initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.55, 1] }} transition={{ delay: 3, duration: 2.4 }}>Toca el cielo y lanza tus propios fuegos</motion.p>
      )}

      <div className="gf-bar">
        {audio && <button onClick={toggleSound} aria-pressed={muted} aria-label={muted ? "Activar el sonido" : "Silenciar"}>{muted ? "🔇" : "🔊"}</button>}
        {canSkip && <button onClick={() => { audio?.stopMusic(); engine.current?.skip(); }}>Saltar</button>}
      </div>
    </motion.div>,
    document.body,
  );
}

function Say({ children }: { children: React.ReactNode }) {
  return (
    <motion.div className="gf-say" initial={{ opacity: 0, y: 26, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -22, scale: 1.04, transition: { duration: 0.35 } }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}>
      {children}
    </motion.div>
  );
}

// Colinas con pinos, delante de los fuegos: dan profundidad y suelo al cielo. En pantallas anchas se
// añade una segunda mitad en espejo para que los pinos no salgan estirados.
function Hills({ second }: { second?: boolean }) {
  const pine = (x: number, y: number, s: number) => (
    <path key={`${x}-${y}`} d={`M${x} ${y - 30 * s}l${8 * s} ${13 * s}h${-4 * s}l${7 * s} ${11 * s}h${-22 * s}l${7 * s} ${-11 * s}h${-4 * s}z`} />
  );
  return (
    <svg className={second ? "gf-hills two" : "gf-hills"} viewBox="0 0 400 110" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 62Q60 30 130 52T270 44T400 58V110H0Z" fill="#1a1230" />
      <g fill="#120b22">{[[22, 58, 0.9], [44, 52, 0.7], [118, 54, 0.8], [246, 50, 0.75], [300, 50, 1], [322, 53, 0.7], [380, 60, 0.95]].map(([x, y, s]) => pine(x, y, s))}</g>
      <path d="M0 88Q90 58 190 80T400 74V110H0Z" fill="#0d0819" />
      <g fill="#080510">{[[8, 90, 1.3], [66, 78, 1.1], [92, 76, 0.8], [338, 80, 1.2], [362, 80, 0.85]].map(([x, y, s]) => pine(x, y, s))}</g>
    </svg>
  );
}
