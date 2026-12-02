"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { MotifIcon } from "./Decor";
import { DEFAULT_HAND, type HandConfig } from "@/lib/hand";
import { BackContent } from "./Backs";
import { TILES } from "@/lib/layout";
import { formatDayLong, type DayView } from "@/lib/calendar";

type Phase = "fly" | "hand" | "flip" | "release" | "done";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const CONTROLS_SPACE = 84; // alto reservado abajo para "Dar la vuelta / Cerrar"
const BACK_INSET = 10; // margen entre el borde de la tarjeta y el marco dorado

function useViewport() {
  const [vp, setVp] = useState({ w: 390, h: 800 });
  useEffect(() => {
    const read = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  return vp;
}

// Tamaño de la "polaroid": proporcional a la foto y a la pantalla.
function computeSize(view: DayView, vw: number, vh: number) {
  const a = view.photo ? clamp(view.photo.w / view.photo.h, 0.68, 1.35) : 0.8;
  const k = 0.05 + 0.9 / a + 0.17; // alto / ancho
  const maxW = vw < 600 ? vw * 0.82 : Math.min(vw * 0.9, 620);
  const maxH = vh * 0.76 - 40;
  const W = Math.max(Math.min(maxW, maxH / k), Math.min(280, vw * 0.9));
  const H = W * k;
  // El reverso puede "desplegarse" hasta casi toda la pantalla (deja sitio a los botones).
  const maxBackH = vh - CONTROLS_SPACE - 24;
  return { W, H, maxBackH, pad: W * 0.05, bottom: W * 0.17, photoH: (W * 0.9) / a };
}

export default function OpenModal({
  view,
  origin,
  firstOpen,
  year,
  onClose,
  onOpened,
  hand = DEFAULT_HAND,
}: {
  hand?: HandConfig;
  view: DayView;
  origin: DOMRect | null;
  firstOpen: boolean;
  year: number;
  onClose: () => void;
  onOpened?: () => void;
}) {
  const vp = useViewport();
  const reduce = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  const [phase, setPhase] = useState<Phase>("fly");
  const [side, setSide] = useState<"front" | "back">("front");
  const s = computeSize(view, vp.w, vp.h);
  const spec = TILES[view.day];

  // Medidas de la mano (foto): su punto de agarre (gx, gy) se coloca sobre el borde derecho de la foto.
  const narrow = vp.w < 600;
  const handH = s.H * hand.h;
  const handW = handH * hand.aspect;
  const gripOffset = handW * hand.gx;

  // Desde dónde vuela la foto (el bloque pulsado) hacia el centro.
  const from = origin
    ? {
        x: origin.left + origin.width / 2 - vp.w / 2,
        y: origin.top + origin.height / 2 - (vp.h - CONTROLS_SPACE) / 2,
        scale: clamp(origin.width / s.W, 0.15, 1),
      }
    : { x: 0, y: 40, scale: 0.85 };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && phase === "done" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, onClose]);

  // El reverso mide su contenido para crecer lo justo (y si no cabe, se desplaza dentro del marco).
  const contentRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [contentH, setContentH] = useState(0);
  const [atEnd, setAtEnd] = useState(true);
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setContentH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const backH = clamp(contentH + 2 * BACK_INSET + 2, s.H, s.maxBackH);
  const overflowing = contentH + 2 * BACK_INSET + 2 > s.maxBackH;
  const onScroll = () => {
    const el = scrollRef.current;
    if (el) setAtEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 8);
  };
  useEffect(() => {
    setAtEnd(!overflowing);
  }, [overflowing]);

  const flipP = useMotionValue(0);
  const wRef = useRef(s.W);
  wRef.current = s.W;
  const rotateY = useTransform(flipP, (p) => -180 * p);
  const handX = useTransform(flipP, (p) => -wRef.current * p);
  const handScaleX = useTransform(flipP, (p) => Math.cos(Math.PI * p));
  const handScaleY = useTransform(flipP, (p) => 1 + 0.12 * Math.sin(Math.PI * p));
  const handLift = useTransform(flipP, (p) => -18 * Math.sin(Math.PI * p));

  useEffect(() => {
    const target = side === "back" ? 1 : 0;
    const controls = animate(flipP, target, {
      duration: phase === "flip" ? 1.4 : 0.8,
      ease: [0.65, 0, 0.35, 1],
      onComplete: () => setPhase((ph) => (ph === "flip" ? "release" : ph)),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [side]);

  const afterFly = () => {
    if (phase !== "fly") return;
    if (firstOpen && !reduce) setPhase("hand");
    else {
      if (firstOpen) setSide("back");
      setPhase("done");
      if (firstOpen) onOpened?.();
    }
  };
  const afterHand = () => {
    if (phase === "hand") window.setTimeout(() => { setPhase("flip"); setSide("back"); }, 280);
  };
  const afterRelease = () => {
    if (phase === "release") { setPhase("done"); onOpened?.(); }
  };

  const height = side === "back" && phase === "done" ? backH : s.H;
  const photoUrl = view.photo ? `/api/days/${view.day}/photo?v=${view.photo.v}` : null;

  if (typeof document === "undefined") return null;
  return createPortal(
    <>
      <motion.div
        className="overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => phase === "done" && onClose()}
      />
      <div className="stage">
        <motion.div
          className="card-wrap"
          style={{ width: s.W }}
          initial={{ ...from, opacity: 0.4, height: s.H }}
          animate={{ x: phase === "hand" && narrow ? -vp.w * 0.12 : 0, y: 0, scale: 1, opacity: 1, height }}
          exit={{ scale: 0.9, opacity: 0, transition: { duration: 0.25 } }}
          transition={{ type: "spring", stiffness: 120, damping: 18, mass: 0.9, height: { duration: 0.5, ease: "easeInOut" } }}
          onAnimationComplete={afterFly}
          role="dialog"
          aria-modal="true"
          aria-label={`Día ${view.day}`}
        >
          <motion.div className="flipper" style={{ rotateY }}>
            {/* Frente: la foto */}
            <div className="face front" style={{ height: s.H }}>
              {photoUrl ? (
                <div className="photo" style={{ left: s.pad, top: s.pad, width: s.W - 2 * s.pad, height: s.photoH, backgroundImage: `url(${photoUrl})` }} />
              ) : (
                <div className="nophoto" style={{ left: s.pad, top: s.pad, width: s.W - 2 * s.pad, height: s.photoH, background: spec.color === "g" ? "var(--green)" : "var(--red)" }}>
                  <MotifIcon m={spec.motif} className="nophoto-icon" />
                </div>
              )}
              <div className="caption" style={{ top: s.pad + s.photoH, height: s.bottom, lineHeight: `${s.bottom}px`, fontSize: s.bottom * 0.46 }}>
                Día {view.day}
              </div>
            </div>
            {/* Reverso */}
            <div className="face back">
              <div
                ref={scrollRef}
                className={`back-scroll${overflowing && !atEnd ? " fade" : ""}`}
                style={{ inset: BACK_INSET }}
                onScroll={onScroll}
              >
                <div ref={contentRef} className="back-content">
                  <div className="back-date">{cap(formatDayLong(view.day, year))}</div>
                  <BackContent view={view} />
                </div>
              </div>
              {overflowing && !atEnd && side === "back" && phase === "done" && (
                <div className="more-hint" aria-hidden="true">Desliza para leer más ↓</div>
              )}
            </div>
          </motion.div>

          {/* La mano que gira la foto */}
          {(phase === "hand" || phase === "flip" || phase === "release") && (
            <motion.div
              className="hand"
              style={{ width: handW, height: handH, left: s.W - gripOffset, top: s.H * 0.5 - handH * hand.gy }}
              initial={{ x: 220, y: 140, opacity: 0, rotate: 10 }}
              animate={
                phase === "release"
                  ? { x: -160, y: 160, opacity: 0, rotate: -8 }
                  : { x: 0, y: 0, opacity: 1, rotate: 0 }
              }
              transition={phase === "release" ? { duration: 0.65, ease: "easeIn" } : { duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              onAnimationComplete={phase === "hand" ? afterHand : phase === "release" ? afterRelease : undefined}
            >
              {/* Sigue el borde de la foto durante el giro (mismo progreso que la tarjeta) */}
              <motion.div
                style={{
                  width: "100%",
                  height: "100%",
                  x: handX,
                  y: handLift,
                  scaleX: handScaleX,
                  scaleY: handScaleY,
                  transformOrigin: `${hand.gx * 100}% ${hand.gy * 100}%`,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={hand.src} alt="" draggable={false} style={{ width: "100%", height: "100%", display: "block", filter: "drop-shadow(0 10px 14px rgba(42,27,24,.28))", WebkitMaskImage: "linear-gradient(to bottom, #000 72%, transparent 98%)", maskImage: "linear-gradient(to bottom, #000 72%, transparent 98%)" }} />
              </motion.div>
            </motion.div>
          )}
        </motion.div>
      </div>

      {phase === "done" && (
        <motion.div className="controls" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
          <button className="alt" onClick={() => setSide((v) => (v === "back" ? "front" : "back"))}>
            {side === "back" ? "Ver la foto" : "Dar la vuelta"}
          </button>
          <button onClick={onClose}>Cerrar</button>
        </motion.div>
      )}
    </>,
    document.body,
  );
}
