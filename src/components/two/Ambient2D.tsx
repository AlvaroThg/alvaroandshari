"use client";
import { useMemo } from "react";
import type { Ambient } from "@/lib/tree";

// Escenarios 2D (dentro del SVG de la escena). El fondo se dibuja muy grande para cubrir toda la pantalla.
const INK = "#2b1a12";
const BIG = { x: -2200, y: -2200, w: 5400, h: 5200 };

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function Pine2D({ x, y, s = 1, snow = true, ink }: { x: number; y: number; s?: number; snow?: boolean; ink: boolean }) {
  const st = ink ? { stroke: INK, strokeWidth: 2.4 / s, strokeLinejoin: "round" as const } : {};
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-6} y={-16} width={12} height={16} fill="#6b4226" {...st} />
      {[0, 1, 2].map((i) => {
        const w = 46 - i * 12, top = -16 - 34 - i * 26, bot = -16 - i * 26;
        return (
          <g key={i}>
            <path d={`M${-w},${bot} Q0,${bot + 8} ${w},${bot} L0,${top} Z`} fill={i % 2 ? "#2a6e45" : "#245f3c"} {...st} />
            {snow && <path d={`M${-w * 0.42},${top + 15} Q0,${top + 22} ${w * 0.42},${top + 15} L0,${top} Z`} fill="#ffffff" />}
          </g>
        );
      })}
    </g>
  );
}

export function Snowman2D({ x, y, s = 1, ink }: { x: number; y: number; s?: number; ink: boolean }) {
  const st = ink ? { stroke: INK, strokeWidth: 2.4 / s } : {};
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={2} rx={42} ry={8} fill="rgba(60,35,20,.14)" />
      <circle cx={0} cy={-30} r={32} fill="#fff" {...st} />
      <circle cx={0} cy={-80} r={24} fill="#fff" {...st} />
      <circle cx={0} cy={-118} r={18} fill="#fff" {...st} />
      <path d="M0,-117 L20,-113 L0,-111Z" fill="#f08a24" {...st} />
      <circle cx={-6} cy={-123} r={2.4} fill="#222" />
      <circle cx={6} cy={-123} r={2.4} fill="#222" />
      {[-88, -76, -64].map((cy) => <circle key={cy} cx={0} cy={cy} r={2.6} fill="#222" />)}
      <path d="M-20,-100 Q0,-92 20,-100 L20,-94 Q0,-86 -20,-94Z" fill="#c8102e" {...st} />
      <path d="M10,-96 L18,-70 L8,-70 L4,-94Z" fill="#c8102e" {...st} />
      <rect x={-20} y={-136} width={40} height={6} rx={2} fill="#1f1f1f" {...st} />
      <rect x={-12} y={-158} width={24} height={24} rx={2} fill="#1f1f1f" {...st} />
      <rect x={-12} y={-142} width={24} height={5} fill="#c8102e" />
      <path d="M-24,-80 L-52,-100 M24,-80 L50,-104" stroke="#6b4226" strokeWidth={4} strokeLinecap="round" />
    </g>
  );
}

function Studio({ narrow, ink, ground, cx }: { narrow: boolean; ink: boolean; ground: number; cx: number }) {
  return (
    <>
      <rect x={BIG.x} y={BIG.y} width={BIG.w} height={BIG.h} fill="#ffffff" />
      <ellipse cx={cx} cy={ground + 6} rx={480} ry={90} fill="#f3f6fa" />
      {!narrow && (
        <>
          <Pine2D x={90} y={ground - 40} s={1.1} ink={ink} />
          <Snowman2D x={190} y={ground - 6} s={0.95} ink={ink} />
          <Pine2D x={905} y={ground - 50} s={1.25} ink={ink} />
          <Snowman2D x={820} y={ground - 30} s={0.8} ink={ink} />
        </>
      )}
      {narrow && (
        <>
          <Pine2D x={300} y={-80} s={0.9} ink={ink} />
          <Pine2D x={700} y={-90} s={0.8} ink={ink} />
        </>
      )}
    </>
  );
}

function Fire2D() {
  return (
    <g className="fire2d">
      <path d="M-34,0 C-40,-30 -20,-40 -22,-70 C-8,-50 0,-40 -4,-20 C4,-40 14,-56 12,-86 C30,-60 40,-36 34,0Z" fill="#ff7a1a" />
      <path d="M-20,0 C-24,-22 -8,-30 -8,-50 C2,-36 8,-28 6,-12 C14,-26 20,-34 18,-54 C28,-34 30,-18 22,0Z" fill="#ffb02e" />
      <path d="M-8,0 C-10,-12 0,-18 0,-30 C6,-20 12,-12 8,0Z" fill="#ffe27a" />
    </g>
  );
}

function Stocking2D({ x, y, color, ink }: { x: number; y: number; color: string; ink: boolean }) {
  const st = ink ? { stroke: INK, strokeWidth: 2.2 } : {};
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-14,0 L14,0 L14,42 C30,46 34,58 28,66 C20,76 0,74 -6,68 C-14,60 -14,52 -14,46Z" fill={color} {...st} />
      <rect x={-17} y={-4} width={34} height={13} rx={4} fill="#fff" {...st} />
    </g>
  );
}

function LivingRoom({ narrow, ink, ground, cx }: { narrow: boolean; ink: boolean; ground: number; cx: number }) {
  const st = ink ? { stroke: INK, strokeWidth: 2.4 } : {};
  const win = narrow ? { x: cx - 95, y: -230, w: 190, h: 170 } : { x: 770, y: 40, w: 190, h: 260 };
  return (
    <>
      <defs>
        <pattern id="wallpaper" patternUnits="userSpaceOnUse" width="56" height="56">
          <rect width="56" height="56" fill="#1f4d36" />
          <rect width="24" height="56" fill="#245a40" />
          <circle cx="40" cy="14" r="3" fill="#d4a640" />
          <circle cx="40" cy="42" r="2" fill="#d4a640" opacity="0.7" />
        </pattern>
        <pattern id="planks" patternUnits="userSpaceOnUse" width="240" height="36">
          <rect width="240" height="36" fill="#8a5a35" />
          <rect x="0" width="130" height="18" fill="#94623b" />
          <rect x="70" y="18" width="150" height="18" fill="#7d5030" />
          <path d="M0 18H240M130 0V18M70 18V36M220 18V36" stroke="#5c3a22" strokeWidth="2" />
        </pattern>
      </defs>
      <rect x={BIG.x} y={BIG.y} width={BIG.w} height={ground - 60 - BIG.y} fill="url(#wallpaper)" />
      <rect x={BIG.x} y={ground - 190} width={BIG.w} height={130} fill="#f1e4cc" />
      <path d={`M${BIG.x} ${ground - 190}H${BIG.x + BIG.w}`} stroke="#d9c7a6" strokeWidth={8} />
      <rect x={BIG.x} y={ground - 60} width={BIG.w} height={BIG.h} fill="url(#planks)" />
      <ellipse cx={cx} cy={ground + 12} rx={440} ry={88} fill="#9e1b2c" stroke="#f4ead8" strokeWidth={10} />
      {/* ventana con noche nevada (en móvil no cabe junto a la cabecera) */}
      {!narrow && <g>
        <rect x={win.x - 10} y={win.y - 10} width={win.w + 20} height={win.h + 20} rx={4} fill="#f4ead8" {...st} />
        <rect x={win.x} y={win.y} width={win.w} height={win.h} fill="#1b2a55" />
        <circle cx={win.x + win.w * 0.72} cy={win.y + win.h * 0.25} r={16} fill="#fff6d6" />
        {Array.from({ length: 18 }, (_, i) => (
          <circle key={i} cx={win.x + ((i * 53) % win.w)} cy={win.y + ((i * 37) % win.h)} r={2.2} fill="#fff" className="tw2d" style={{ animationDelay: `${(i % 6) * 0.4}s` }} />
        ))}
        <path d={`M${win.x + win.w / 2} ${win.y}V${win.y + win.h}M${win.x} ${win.y + win.h / 2}H${win.x + win.w}`} stroke="#f4ead8" strokeWidth={8} />
        <rect x={win.x - 18} y={win.y + win.h + 6} width={win.w + 36} height={14} rx={4} fill="#fff" {...st} />
      </g>}
      {/* chimenea con calcetines (solo en pantallas anchas) */}
      {!narrow && (
        <g transform={`translate(150 ${ground - 60})`}>
          <rect x={-130} y={-240} width={260} height={240} fill="#a4472f" {...st} />
          {Array.from({ length: 7 }, (_, r) => (
            <path key={r} d={`M-130 ${-240 + r * 34}H130`} stroke="#7c3220" strokeWidth={3} />
          ))}
          <rect x={-72} y={-120} width={144} height={120} rx={8} fill="#1a0f0b" />
          <g transform="translate(0 -6)"><Fire2D /></g>
          <rect x={-150} y={-262} width={300} height={24} rx={4} fill="#f4ead8" {...st} />
          <path d="M-140 -266 Q0 -246 140 -266" fill="none" stroke="#2a7d45" strokeWidth={12} strokeLinecap="round" />
          {[-100, -50, 0, 50, 100].map((x, i) => <circle key={x} cx={x} cy={-258 + Math.abs(x) * -0.06} r={6} fill={i % 2 ? "#e0b13f" : "#c8102e"} />)}
          <Stocking2D x={-80} y={-238} color="#c8102e" ink={ink} />
          <Stocking2D x={0} y={-238} color="#1f7a4a" ink={ink} />
          <Stocking2D x={80} y={-238} color="#c8102e" ink={ink} />
        </g>
      )}
    </>
  );
}

function Night({ narrow, ink, ground, cx }: { narrow: boolean; ink: boolean; ground: number; cx: number }) {
  const stars = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: 110 }, () => ({ x: -600 + r() * 2200, y: -900 + r() * (ground - 160 + 900), r: 1 + r() * 1.8, d: r() * 3 }));
  }, [ground]);
  const moon = narrow ? { x: cx + 170, y: -170 } : { x: 860, y: 70 };
  const st = ink ? { stroke: INK, strokeWidth: 2.4 } : {};
  return (
    <>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#081028" />
          <stop offset="1" stopColor="#3a4f8a" />
        </linearGradient>
        <radialGradient id="moonglow">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="0.7" />
          <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x={BIG.x} y={-1200} width={BIG.w} height={ground - 60 + 1200} fill="url(#sky)" />
      <rect x={BIG.x} y={BIG.y} width={BIG.w} height={-1200 - BIG.y} fill="#081028" />
      {stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff8e1" className="tw2d" style={{ animationDelay: `${s.d}s` }} />)}
      <circle cx={moon.x} cy={moon.y} r={110} fill="url(#moonglow)" />
      <circle cx={moon.x} cy={moon.y} r={36} fill="#fff5d1" />
      <circle cx={moon.x - 10} cy={moon.y - 6} r={6} fill="#efe4b8" />
      <circle cx={moon.x + 12} cy={moon.y + 10} r={4} fill="#efe4b8" />
      {/* colinas nevadas */}
      <path d={`M${BIG.x} ${ground - 120} Q 150 ${ground - 230} 420 ${ground - 150} T 1000 ${ground - 170} T 1700 ${ground - 140} V ${ground} H ${BIG.x} Z`} fill="#c9d6ec" />
      {[-80, 40, 330, 690, 980, 1100].map((x, i) => <Pine2D key={x} x={x} y={ground - 150 - (i % 2) * 20} s={0.55 + (i % 3) * 0.12} ink={ink} />)}
      <path d={`M${BIG.x} ${ground - 70} Q 250 ${ground - 130} 520 ${ground - 80} T 1100 ${ground - 90} T 1800 ${ground - 70} V ${ground} H ${BIG.x} Z`} fill="#e3ebf7" />
      {!narrow && (
        <g transform={`translate(120 ${ground - 82})`}>
          <rect x={-60} y={-70} width={120} height={70} fill="#7a4a2a" {...st} />
          <path d="M-76,-66 L0,-122 L76,-66Z" fill="#ffffff" {...st} />
          <rect x={14} y={-52} width={28} height={26} fill="#ffcf6a" {...st} />
          <circle cx={28} cy={-39} r={30} fill="#ffcf6a" opacity={0.18} />
          <rect x={-40} y={-44} width={24} height={44} fill="#4a2a17" {...st} />
        </g>
      )}
      <rect x={BIG.x} y={ground - 60} width={BIG.w} height={BIG.h} fill="#f2f6fc" />
      <ellipse cx={cx} cy={ground + 8} rx={470} ry={86} fill="#e8eef8" />
    </>
  );
}

export default function Ambient2D({ kind, narrow, ink, ground, cx }: { kind: Ambient; narrow: boolean; ink: boolean; ground: number; cx: number }) {
  if (kind === "salon") return <LivingRoom narrow={narrow} ink={ink} ground={ground} cx={cx} />;
  if (kind === "exterior") return <Night narrow={narrow} ink={ink} ground={ground} cx={cx} />;
  return <Studio narrow={narrow} ink={ink} ground={ground} cx={cx} />;
}
