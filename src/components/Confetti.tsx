"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// Confeti a pantalla completa en un canvas encima de todo.
// Tres tandas: dos cañones desde las esquinas de abajo, un estallido en el centro y una lluvia suave
// desde arriba. Cada papelito tiene gravedad, resistencia del aire, balanceo y giro en 3D (se ve
// más fino cuando está de canto y más oscuro por detrás), y se desvanece al final.

const COLORS = ["#c8102e", "#e0b13f", "#ffe08a", "#1f7a4a", "#2fa36b", "#ffffff", "#f48fb1", "#9b5de5"];
type Shape = "rect" | "strip" | "dot" | "heart";

type P = {
  x: number; y: number; vx: number; vy: number;
  w: number; h: number; color: string; shape: Shape;
  rot: number; vrot: number; flip: number; vflip: number;
  sway: number; vsway: number; swayAmp: number;
  drag: number; life: number; maxLife: number; delay: number;
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

function particle(x: number, y: number, angle: number, speed: number, delay: number): P {
  const shape: Shape = pick<Shape>(["rect", "rect", "rect", "strip", "strip", "dot", "heart"]);
  const size = rand(7, 12);
  return {
    x, y,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    w: shape === "strip" ? size * 0.45 : size, h: shape === "strip" ? size * 2.2 : size * (shape === "rect" ? 0.6 : 1),
    color: pick(COLORS), shape,
    rot: rand(0, Math.PI * 2), vrot: rand(-0.2, 0.2),
    flip: rand(0, Math.PI * 2), vflip: rand(0.08, 0.22),
    sway: rand(0, Math.PI * 2), vsway: rand(0.03, 0.08), swayAmp: rand(0.4, 1.4),
    drag: rand(0.965, 0.985), life: 0, maxLife: rand(260, 340), delay,
  };
}

function heartPath(g: CanvasRenderingContext2D, s: number) {
  g.beginPath();
  g.moveTo(0, s * 0.35);
  g.bezierCurveTo(-s * 0.9, -s * 0.2, -s * 0.45, -s * 0.85, 0, -s * 0.35);
  g.bezierCurveTo(s * 0.45, -s * 0.85, s * 0.9, -s * 0.2, 0, s * 0.35);
  g.closePath();
}

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * k), gg = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k);
  return `rgb(${r},${gg},${b})`;
}

export function Confetti({ amount = 1 }: { amount?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const g = cv.getContext("2d");
    if (!g) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 0, H = 0;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const ps: P[] = [];
    const k = (reduce ? 0.25 : 1) * amount;
    const power = Math.max(13, Math.min(26, H / 34)); // en pantallas altas, más fuerza para llegar arriba
    // 1) cañones desde las esquinas de abajo, hacia el centro y arriba
    for (let i = 0; i < 70 * k; i++) {
      ps.push(particle(-10, H + 10, rand(-1.25, -0.85), rand(power * 0.7, power * 1.15), rand(0, 6)));
      ps.push(particle(W + 10, H + 10, rand(-2.29, -1.89), rand(power * 0.7, power * 1.15), rand(0, 6)));
    }
    // 2) estallido redondo en el centro
    for (let i = 0; i < 60 * k; i++) ps.push(particle(W / 2, H * 0.42, rand(0, Math.PI * 2), rand(4, 14), 16 + rand(0, 4)));
    // 3) lluvia suave desde arriba
    for (let i = 0; i < 45 * k; i++) ps.push(particle(rand(0, W), -20, rand(1.3, 1.85), rand(1, 3), 34 + rand(0, 60)));

    let raf = 0;
    let prev = performance.now();
    const step = (now: number) => {
      const dt = Math.min(2.5, (now - prev) / 16.67); // normalizado a 60 fps
      prev = now;
      g.clearRect(0, 0, W, H);
      let alive = 0;
      for (const p of ps) {
        if (p.delay > 0) { p.delay -= dt; alive++; continue; }
        p.life += dt;
        if (p.life > p.maxLife || p.y > H + 60) continue;
        alive++;
        const drag = Math.pow(p.drag, dt);
        p.vx *= drag;
        p.vy = p.vy * drag + 0.28 * dt;
        if (p.vy > 3.2 + p.swayAmp) p.vy = 3.2 + p.swayAmp; // velocidad de caída tipo papel
        p.sway += p.vsway * dt;
        p.x += (p.vx + Math.sin(p.sway) * p.swayAmp) * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        p.flip += p.vflip * dt;
        const fade = Math.min(1, (p.maxLife - p.life) / 50);
        const face = Math.cos(p.flip);
        g.save();
        g.globalAlpha = Math.max(0, fade);
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.scale(1, Math.max(0.08, Math.abs(face)));
        g.fillStyle = face < 0 ? shade(p.color, 0.72) : p.color;
        if (p.shape === "dot") { g.beginPath(); g.arc(0, 0, p.w / 2, 0, Math.PI * 2); g.fill(); }
        else if (p.shape === "heart") { heartPath(g, p.w); g.fill(); }
        else g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        g.restore();
      }
      if (alive) raf = requestAnimationFrame(step);
      else g.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, [mounted, amount]);

  if (!mounted) return null;
  return createPortal(<canvas ref={ref} className="confetti-full" aria-hidden="true" />, document.body);
}
