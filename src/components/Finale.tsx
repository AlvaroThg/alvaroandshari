"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";

// Gran final a pantalla completa: cohetes que suben y estallan (en corazón, anillo o palmera dorada),
// y a los ~2,4 s un corazón grande hecho de chispas que se arma en el centro, brilla y luego cae.
// Las estelas se logran borrando cada cuadro solo un poco (destination-out) y dibujando en modo «lighter».

const PAL = ["#ffd56b", "#ff4d6d", "#ff8fab", "#ffffff", "#f7b538", "#ff2e63", "#ffe8a3"];
type Spark = {
  x: number; y: number; vx: number; vy: number;
  life: number; max: number; color: string; size: number; g: number; drag: number;
  tx?: number; ty?: number; seekAt?: number; releaseAt?: number; tw?: number;
};
type Rocket = { x: number; y: number; vx: number; vy: number; color: string; kind: "heart" | "ring" | "palm" };

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
// Curva del corazón: x ∈ [-16, 16], y ∈ [-12, 17] (la punta abajo).
const heartXY = (t: number): [number, number] => [16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))];

export function Finale({ title, subtitle, onClose }: { title: string; subtitle?: string; onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [mounted, setMounted] = useState(false);
  const [canClose, setCanClose] = useState(false);
  const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    setMounted(true);
    const t = setTimeout(() => setCanClose(true), 5200);
    if (navigator.vibrate) navigator.vibrate([20, 80, 20, 80, 40]);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const cv = ref.current;
    if (!cv || !mounted) return;
    const g = cv.getContext("2d")!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let w = 0, h = 0;
    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const sparks: Spark[] = [];
    const rockets: Rocket[] = [];
    const m = Math.min(w, h) / 800 + 0.35; // escala según pantalla
    const GR = 0.16; // gravedad de los cohetes

    const launch = (x = rand(w * 0.15, w * 0.85), apex = rand(h * 0.12, h * 0.42), kind?: Rocket["kind"]) => {
      const vy = -Math.sqrt(2 * GR * (h + 10 - apex));
      rockets.push({ x, y: h + 10, vx: rand(-0.6, 0.6), vy, color: pick(PAL), kind: kind ?? pick<Rocket["kind"]>(["heart", "heart", "ring", "palm"]) });
    };

    const burst = (r: Rocket) => {
      sparks.push({ x: r.x, y: r.y, vx: 0, vy: 0, life: 0, max: 9, color: "#fff", size: 22 * m, g: 0, drag: 1 });
      if (r.kind === "heart") {
        const n = 72, sp = 0.24 * m;
        for (let i = 0; i < n; i++) {
          const [hx, hy] = heartXY((i / n) * Math.PI * 2);
          const k = rand(0.94, 1.06) * sp;
          sparks.push({ x: r.x, y: r.y, vx: hx * k, vy: hy * k, life: 0, max: rand(70, 95), color: i % 5 === 0 ? "#fff" : r.color, size: 2.3, g: 0.03, drag: 0.962 });
        }
      } else if (r.kind === "ring") {
        const n = 84;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2, s = rand(3.6, 4.4) * m;
          sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: rand(60, 80), color: i % 2 ? r.color : pick(PAL), size: 2.1, g: 0.04, drag: 0.958 });
        }
      } else {
        const n = 56;
        for (let i = 0; i < n; i++) {
          const a = rand(0, Math.PI * 2), s = rand(1.5, 5.5) * m;
          sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: rand(110, 150), color: pick(["#ffd56b", "#f7b538", "#ffe8a3"]), size: 1.8, g: 0.05, drag: 0.978 });
        }
      }
    };

    // El corazón grande: chispas que salen del centro, buscan su lugar en la curva, brillan y caen.
    const bigHeart = (t0: number) => {
      const cx = w / 2, cy = h * 0.36;
      const S = Math.min(w * 0.82, 400) / 34;
      const n = Math.round(Math.min(220, 120 + w / 6));
      for (let i = 0; i < n; i++) {
        const [hx, hy] = heartXY((i / n) * Math.PI * 2);
        const a = rand(0, Math.PI * 2), s = rand(2, 9) * m;
        sparks.push({
          x: cx, y: cy, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 99999,
          color: i % 7 === 0 ? "#ffffff" : i % 3 ? "#ff4d6d" : "#ffd56b", size: 2.6, g: 0, drag: 0.93,
          tx: cx + hx * S, ty: cy + (hy - 2.5) * S, seekAt: t0 + 0.25 + rand(0, 0.25), releaseAt: t0 + 3.6 + rand(0, 0.8), tw: rand(0, 6),
        });
      }
      // un relleno suave por dentro
      for (let i = 0; i < 60; i++) {
        const t = rand(0, Math.PI * 2), k = Math.sqrt(Math.random()) * 0.85;
        const [hx, hy] = heartXY(t);
        sparks.push({
          x: cx, y: cy, vx: rand(-3, 3), vy: rand(-3, 3), life: 0, max: 99999, color: "#ff8fab", size: 1.5, g: 0, drag: 0.93,
          tx: cx + hx * S * k, ty: cy + (hy - 2.5) * S * k, seekAt: t0 + 0.5 + rand(0, 0.4), releaseAt: t0 + 3.4 + rand(0, 0.8), tw: rand(0, 6),
        });
      }
    };

    // Guion: unos cohetes, el corazón grande, y luego cohetes de vez en cuando hasta que ella cierre.
    const plan: [number, () => void][] = reduced
      ? [[0.2, () => bigHeart(0.2)]]
      : [
          [0.15, () => launch(w * 0.3, h * 0.3, "ring")],
          [0.55, () => launch(w * 0.72, h * 0.22, "heart")],
          [0.95, () => launch(w * 0.5, h * 0.4, "palm")],
          [1.3, () => launch(undefined, undefined, "heart")],
          [1.6, () => launch()],
          [2.4, () => bigHeart(2.4)],
          [2.45, () => { burst({ x: w / 2, y: h * 0.36, vx: 0, vy: 0, color: "#ffd56b", kind: "ring" }); }],
        ];
    let nextIdle = 6.5;
    const start = performance.now();
    let last = start, raf = 0;

    const frame = (now: number) => {
      const t = (now - start) / 1000;
      const k = Math.min(2.5, (now - last) / 16.67);
      last = now;
      while (plan.length && plan[0][0] <= t) plan.shift()![1]();
      if (!reduced && t > nextIdle) { launch(); if (Math.random() < 0.4) launch(); nextIdle = t + rand(0.7, 1.4); }

      // borra un poco el cuadro anterior → estelas
      g.globalCompositeOperation = "destination-out";
      g.fillStyle = `rgba(0,0,0,${0.2 * k})`;
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "lighter";

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.x += r.vx * k; r.y += r.vy * k; r.vy += GR * k;
        sparks.push({ x: r.x + rand(-1, 1), y: r.y + 4, vx: rand(-0.3, 0.3), vy: rand(0.5, 1.4), life: 0, max: rand(14, 22), color: "#ffd9a0", size: 1.6, g: 0.02, drag: 0.96 });
        g.globalAlpha = 1; g.fillStyle = "#fff6dc";
        g.beginPath(); g.arc(r.x, r.y, 2.6, 0, Math.PI * 2); g.fill();
        if (r.vy >= -0.4) { burst(r); rockets.splice(i, 1); }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life += k;
        let a: number;
        if (p.tx !== undefined && p.seekAt !== undefined && p.releaseAt !== undefined && t < p.releaseAt) {
          if (t >= p.seekAt) {
            p.x += (p.tx - p.x) * Math.min(1, 0.09 * k);
            p.y += (p.ty! - p.y) * Math.min(1, 0.09 * k);
            p.vx = 0; p.vy = 0;
          } else {
            p.vx *= p.drag; p.vy *= p.drag; p.x += p.vx * k; p.y += p.vy * k;
          }
          a = 0.7 + 0.3 * Math.sin(t * 9 + (p.tw ?? 0));
        } else {
          if (p.tx !== undefined) {
            // se suelta del corazón y cae como chispa normal
            p.tx = undefined; p.max = p.life + rand(60, 110); p.g = 0.035; p.drag = 0.985;
            p.vx = rand(-0.6, 0.6); p.vy = rand(-0.8, 0.4);
          }
          p.vx *= Math.pow(p.drag, k); p.vy = p.vy * Math.pow(p.drag, k) + p.g * k;
          p.x += p.vx * k; p.y += p.vy * k;
          a = Math.max(0, 1 - p.life / p.max);
          if (a > 0.15 && Math.random() < 0.04) a *= 0.3; // titileo
        }
        if (p.life >= p.max || p.y > h + 40) { sparks.splice(i, 1); continue; }
        g.globalAlpha = a * (p.tx !== undefined ? 0.1 : 0.22);
        g.fillStyle = p.color;
        g.beginPath(); g.arc(p.x, p.y, p.size * (p.tx !== undefined ? 2 : 2.6), 0, Math.PI * 2); g.fill();
        g.globalAlpha = a;
        g.beginPath(); g.arc(p.x, p.y, p.size * (0.55 + 0.45 * a), 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, [mounted, reduced]);

  if (!mounted) return null;
  return createPortal(
    <motion.div
      className="finale"
      role="dialog"
      aria-label={title}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6 }}
      onClick={() => canClose && onClose()}
    >
      <canvas ref={ref} className="finale-cv" aria-hidden="true" />
      <div className="finale-text">
        <motion.div className="finale-title" initial={{ opacity: 0, scale: 0.7, filter: "blur(10px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} transition={{ delay: 3.0, duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }}>
          {title}
        </motion.div>
        {subtitle && (
          <motion.div className="finale-sub" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 3.9, duration: 0.9 }}>
            {subtitle}
          </motion.div>
        )}
        <motion.button className="finale-btn" initial={{ opacity: 0 }} animate={{ opacity: canClose ? 1 : 0 }} transition={{ duration: 0.6 }} onClick={(e) => { e.stopPropagation(); onClose(); }} tabIndex={canClose ? 0 : -1}>
          Seguir ✨
        </motion.button>
      </div>
    </motion.div>,
    document.body,
  );
}
