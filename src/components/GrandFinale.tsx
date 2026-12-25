"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import type { FinaleAudio } from "@/lib/finaleAudio";
import { FinaleLandscape, landTop, useLand } from "./FinaleLandscape";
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
  const lit = useRef<SVGSVGElement>(null);
  const land = useLand();
  const [noFx, setNoFx] = useState(false);
  const [noMusic, setNoMusic] = useState(false);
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
    if (!bg.current || !fx.current || !shaker.current || !flash.current || !lit.current) return;
    let e: FinaleEngine | null = null, gone = false;
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-script").trim() || "cursive";
    const start = () => {
      if (gone) return;
      e = engine.current = createFinaleEngine({
        bg: bg.current!, fx: fx.current!, shaker: shaker.current!, flash: flash.current!, lit: lit.current!,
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
  function toggleFx() {
    audio?.resume();
    audio?.setFxMuted(!noFx);
    setNoFx(!noFx);
  }
  function toggleMusic() {
    audio?.resume();
    audio?.setMusicMuted(!noMusic);
    setNoMusic(!noMusic);
  }

  const count = cue === "count3" ? 3 : cue === "count2" ? 2 : cue === "count1" ? 1 : 0;
  const canSkip = cue !== "names" && cue !== "end";

  return createPortal(
    <motion.div className="gf" role="dialog" aria-modal="true" aria-label={title} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.7 }} onPointerDown={tap}>
      <div className="gf-shake" ref={shaker}>
        <canvas ref={bg} className="gf-cv" aria-hidden="true" />
        <canvas ref={fx} className="gf-cv" aria-hidden="true" />
        <FinaleLandscape land={land} lit={lit} still={reduced} />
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
        <motion.p className="gf-hint" style={{ bottom: landTop(land) + 16 }} initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.55, 1] }} transition={{ delay: 3, duration: 2.4 }}>Toca el cielo y lanza tus propios fuegos</motion.p>
      )}

      <div className="gf-bar">
        {audio && <button onClick={toggleMusic} aria-label={noMusic ? "Activar la música" : "Silenciar la música"}><Icon name="music" off={noMusic} /></button>}
        {audio && <button onClick={toggleFx} aria-label={noFx ? "Activar los efectos de sonido" : "Silenciar los efectos de sonido"}><Icon name="sound" off={noFx} /></button>}
        {canSkip && <button onClick={() => engine.current?.skip()}>Saltar</button>}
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

// Altavoz o nota musical; tachados cuando están en silencio.
function Icon({ name, off }: { name: "sound" | "music"; off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {name === "sound" ? (
        <><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" fill="currentColor" />{!off && <path d="M15.2 9.2a4 4 0 0 1 0 5.6M17.8 6.6a7.6 7.6 0 0 1 0 10.8" />}</>
      ) : (
        <><path d="M9 17.5V6l10-2v11.5" /><ellipse cx="6.6" cy="17.6" rx="2.5" ry="2" fill="currentColor" /><ellipse cx="16.6" cy="15.6" rx="2.5" ry="2" fill="currentColor" /></>
      )}
      {off && <path d="M3.5 3.5l17 17" stroke="#ff7a8a" strokeWidth="2.3" />}
    </svg>
  );
}
