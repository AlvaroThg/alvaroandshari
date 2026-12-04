"use client";
import { useMemo } from "react";
import type { Ambient } from "@/lib/tree";
import { Bird2D, Car2D, Cat2D, Deer2D, Dog2D, Fox2D, Parrot2D, Person2D, Rabbit2D, Train2D, Turtle2D } from "./Animals2D";

// Escenarios 2D (dentro del SVG de la escena). El fondo se dibuja muy grande para cubrir toda la pantalla;
// en pantallas anchas se ve también lo que está a los lados (x < 0 y x > 1000).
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
const ks = (ink: boolean, w = 2.4) => (ink ? { stroke: INK, strokeWidth: w, strokeLinejoin: "round" as const } : {});

type Props = { narrow: boolean; ink: boolean; ground: number; cx: number; front: number };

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
      <circle cx={-6} cy={-123} r={2.4} fill="#222" /><circle cx={6} cy={-123} r={2.4} fill="#222" />
      {[-88, -76, -64].map((cy) => <circle key={cy} cx={0} cy={cy} r={2.6} fill="#222" />)}
      <path d="M-20,-100 Q0,-92 20,-100 L20,-94 Q0,-86 -20,-94Z" fill="#c8102e" {...st} />
      <path d="M10,-96 L18,-70 L8,-70 L4,-94Z" fill="#c8102e" {...st} />
      <rect x={-20} y={-138} width={40} height={6} rx={2} fill="#1f1f1f" {...st} />
      <rect x={-12} y={-160} width={24} height={24} rx={2} fill="#1f1f1f" {...st} />
      <rect x={-12} y={-144} width={24} height={5} fill="#c8102e" />
      <path d="M-24,-80 L-52,-100 M24,-80 L50,-104" stroke="#6b4226" strokeWidth={4} strokeLinecap="round" />
    </g>
  );
}

// ---------- estudio ----------
function Studio({ narrow, ink, ground, cx }: Props) {
  return (
    <>
      <rect x={BIG.x} y={BIG.y} width={BIG.w} height={BIG.h} fill="#ffffff" />
      <ellipse cx={cx} cy={ground + 30} rx={520} ry={130} fill="#f3f6fa" />
      {!narrow ? (
        <>
          <Pine2D x={60} y={ground - 40} s={1.1} ink={ink} />
          <Snowman2D x={150} y={ground - 6} s={0.95} ink={ink} />
          <Pine2D x={940} y={ground - 50} s={1.25} ink={ink} />
          <Snowman2D x={860} y={ground - 30} s={0.8} ink={ink} />
          <Pine2D x={-180} y={ground + 20} s={1.4} ink={ink} />
          <Pine2D x={1180} y={ground + 10} s={1.5} ink={ink} />
        </>
      ) : (
        <>
          <Pine2D x={300} y={-100} s={0.9} ink={ink} />
          <Pine2D x={700} y={-110} s={0.8} ink={ink} />
        </>
      )}
    </>
  );
}

// ---------- salón ----------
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
  const st = ks(ink, 2.2);
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-14,0 L14,0 L14,42 C30,46 34,58 28,66 C20,76 0,74 -6,68 C-14,60 -14,52 -14,46Z" fill={color} {...st} />
      <rect x={-17} y={-4} width={34} height={13} rx={4} fill="#fff" {...st} />
    </g>
  );
}

function Window2D({ x, y, w, h, ink }: { x: number; y: number; w: number; h: number; ink: boolean }) {
  return (
    <g>
      <rect x={x - 10} y={y - 10} width={w + 20} height={h + 20} rx={4} fill="#f4ead8" {...ks(ink)} />
      <rect x={x} y={y} width={w} height={h} fill="#1b2a55" />
      <circle cx={x + w * 0.72} cy={y + h * 0.25} r={16} fill="#fff6d6" />
      {Array.from({ length: 18 }, (_, i) => (
        <circle key={i} cx={x + ((i * 53) % w)} cy={y + ((i * 37) % h)} r={2.2} fill="#fff" className="tw2d" style={{ animationDelay: `${(i % 6) * 0.4}s` }} />
      ))}
      <path d={`M${x + w / 2} ${y}V${y + h}M${x} ${y + h / 2}H${x + w}`} stroke="#f4ead8" strokeWidth={8} />
      <rect x={x - 18} y={y + h + 6} width={w + 36} height={14} rx={4} fill="#fff" {...ks(ink)} />
    </g>
  );
}

function LivingRoom({ narrow, ink, ground, front }: Props) {
  const st = ks(ink);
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
      <ellipse cx={500} cy={ground + 40} rx={500} ry={120} fill="#9e1b2c" stroke="#f4ead8" strokeWidth={10} />

      {!narrow && (
        <>
          {/* chimenea con calcetines */}
          <g transform={`translate(150 ${ground - 60})`}>
            <rect x={-130} y={-240} width={260} height={240} fill="#a4472f" {...st} />
            {Array.from({ length: 7 }, (_, r) => <path key={r} d={`M-130 ${-240 + r * 34}H130`} stroke="#7c3220" strokeWidth={3} />)}
            <rect x={-72} y={-120} width={144} height={120} rx={8} fill="#1a0f0b" />
            <g transform="translate(0 -6)"><Fire2D /></g>
            <rect x={-150} y={-262} width={300} height={24} rx={4} fill="#f4ead8" {...st} />
            <path d="M-140 -266 Q0 -246 140 -266" fill="none" stroke="#2a7d45" strokeWidth={12} strokeLinecap="round" />
            {[-100, -50, 0, 50, 100].map((x, i) => <circle key={x} cx={x} cy={-258 + Math.abs(x) * -0.06} r={6} fill={i % 2 ? "#e0b13f" : "#c8102e"} />)}
            <Stocking2D x={-80} y={-238} color="#c8102e" ink={ink} />
            <Stocking2D x={0} y={-238} color="#1f7a4a" ink={ink} />
            <Stocking2D x={80} y={-238} color="#c8102e" ink={ink} />
          </g>
          {/* tele encendida sobre un mueble */}
          <g transform={`translate(890 ${ground - 60})`}>
            <rect x={-95} y={-80} width={190} height={80} rx={4} fill="#7a4a2a" {...st} />
            <rect x={-80} y={-200} width={160} height={110} rx={6} fill="#1d1d22" {...st} />
            <rect x={-70} y={-190} width={140} height={90} className="tvglow2d" fill="#ffb070" />
            <path d="M-50,-110 L-20,-150 L10,-120 L30,-140 L60,-110Z" fill="#1f7a4a" opacity="0.6" />
            <path d="M-60 -80 L-60 -86 M60 -80 L60 -86" stroke={INK} strokeWidth={3} />
          </g>
          <Window2D x={800} y={-170} w={180} h={200} ink={ink} />
          {/* cocina (a la izquierda, visible en pantallas anchas) */}
          <g transform={`translate(-250 ${ground - 60})`}>
            <rect x={-170} y={-300} width={340} height={80} rx={4} fill="#1f6b45" {...st} />
            <rect x={-170} y={-110} width={340} height={110} fill="#f1e4cc" {...st} />
            <rect x={-178} y={-118} width={356} height={10} rx={3} fill="#ffffff" {...st} />
            <rect x={30} y={-96} width={110} height={80} rx={4} fill="#2b2b3a" {...st} />
            <rect x={42} y={-82} width={86} height={44} rx={3} className="ovenglow2d" fill="#ff9a3c" />
            {[-140, -110, -80].map((x, i) => <rect key={x} x={x} y={-148} width={22} height={30} rx={5} fill={["#e0b13f", "#c8102e", "#9bd3e8"][i]} {...ks(ink, 1.6)} />)}
            <g transform="translate(-40 -118)">
              <rect x={-24} y={-36} width={48} height={36} fill="#b0703a" {...ks(ink, 1.8)} />
              <path d="M-30,-34 L0,-60 L30,-34Z" fill="#ffffff" {...ks(ink, 1.8)} />
              <rect x={-6} y={-18} width={12} height={18} fill="#c8102e" />
            </g>
            {[0, 1, 2].map((i) => <circle key={i} cx={-130 + i * 22} cy={-122} r={8} fill="#b0703a" {...ks(ink, 1.4)} />)}
          </g>
          {/* sofá con el gato naranja dormido (a la derecha, visible en pantallas anchas) */}
          <g transform={`translate(1210 ${ground - 20})`}>
            <rect x={-170} y={-130} width={340} height={70} rx={20} fill="#8e1b2a" {...st} />
            <rect x={-180} y={-80} width={360} height={80} rx={14} fill="#a52a3a" {...st} />
            <rect x={-200} y={-110} width={40} height={110} rx={16} fill="#8e1b2a" {...st} />
            <rect x={160} y={-110} width={40} height={110} rx={16} fill="#8e1b2a" {...st} />
            <rect x={80} y={-120} width={50} height={46} rx={8} fill="#1f7a4a" transform="rotate(12 105 -97)" {...st} />
            <Cat2D x={-40} y={-80} s={1.3} coat="orange" pose="lie" ink={ink} />
          </g>
          <Window2D x={1110} y={-180} w={180} h={200} ink={ink} />
          {/* juguetes */}
          <g transform={`translate(-60 ${ground + 70})`}>
            <circle cx={0} cy={-30} r={24} fill="#9a6a3e" {...st} /><circle cx={0} cy={-70} r={19} fill="#9a6a3e" {...st} />
            <circle cx={-15} cy={-85} r={7} fill="#9a6a3e" {...st} /><circle cx={15} cy={-85} r={7} fill="#9a6a3e" {...st} />
            <ellipse cx={0} cy={-64} rx={8} ry={6} fill="#d9b48a" /><circle cx={0} cy={-66} r={2.4} fill="#222" />
            <circle cx={-6} cy={-74} r={2} fill="#222" /><circle cx={6} cy={-74} r={2} fill="#222" />
            <path d="M-12,-50 Q0,-44 12,-50" fill="none" stroke="#c8102e" strokeWidth={5} />
          </g>
          <g transform={`translate(1030 ${ground + 60})`}>
            <rect x={-10} y={-34} width={8} height={34} fill="#1d1d22" /><rect x={2} y={-34} width={8} height={34} fill="#1d1d22" />
            <rect x={-16} y={-80} width={32} height={48} rx={4} fill="#c8102e" {...st} />
            <rect x={-12} y={-102} width={24} height={22} rx={3} fill="#f1c9a5" {...st} />
            <rect x={-14} y={-130} width={28} height={30} rx={3} fill="#1d1d22" {...st} />
            <rect x={-3} y={-76} width={6} height={40} fill="#e0b13f" />
          </g>
          {/* mascotas */}
          <Cat2D x={40} y={ground + 30} s={0.95} coat="tortie" pose="lie" ink={ink} />
          <Cat2D x={975} y={ground + 50} s={1.05} coat="black" ink={ink} flip />
          <Dog2D x={60} y={ground + 150} s={1.15} coat="whitebrown" ink={ink} />
          {/* trenecito recorriendo el frente */}
          <rect x={BIG.x} y={front + 12} width={BIG.w} height={6} fill="#6b4226" />
          <g className="train2d"><Train2D x={0} y={front + 12} s={0.9} ink={ink} /></g>
        </>
      )}
      {narrow && (
        <>
          <Cat2D x={290} y={front} s={0.95} coat="tortie" pose="lie" ink={ink} />
          <Cat2D x={415} y={front - 4} s={1.05} coat="black" ink={ink} />
          <Dog2D x={540} y={front} s={1.15} coat="whitebrown" ink={ink} flip />
          <Cat2D x={690} y={front - 2} s={1.3} coat="orange" pose="lie" ink={ink} flip />
        </>
      )}
    </>
  );
}

// ---------- bosque nevado ----------
function Forest({ narrow, ink, ground, front }: Props) {
  const pines = useMemo(() => {
    const r = rng(9);
    return Array.from({ length: 22 }, () => ({ x: -520 + r() * 2040, y: ground - 150 + r() * 26, s: 0.55 + r() * 0.5 }));
  }, [ground]);
  const riverTop = ground - 140, riverBot = ground - 100;
  return (
    <>
      <defs>
        <linearGradient id="daysky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a9cdee" /><stop offset="1" stopColor="#eaf3fb" /></linearGradient>
        <radialGradient id="sunglow"><stop offset="0" stopColor="#fff7d6" stopOpacity="0.9" /><stop offset="1" stopColor="#fff7d6" stopOpacity="0" /></radialGradient>
      </defs>
      <rect x={BIG.x} y={BIG.y} width={BIG.w} height={ground - 140 - BIG.y} fill="url(#daysky)" />
      <circle cx={narrow ? 300 : 120} cy={-150} r={120} fill="url(#sunglow)" />
      <circle cx={narrow ? 300 : 120} cy={-150} r={36} fill="#fff3c4" />
      {/* montañas */}
      {[-560, -260, 60, 380, 700, 1020, 1320].map((x, i) => {
        const h = 330 + (i % 3) * 60, w = 300;
        return (
          <g key={x}>
            <path d={`M${x - w},${ground - 140} L${x},${ground - 140 - h} L${x + w},${ground - 140}Z`} fill={i % 2 ? "#8fa6c4" : "#7f97b8"} />
            <path d={`M${x - w * 0.32},${ground - 140 - h * 0.68} L${x},${ground - 140 - h} L${x + w * 0.32},${ground - 140 - h * 0.68} L${x + w * 0.12},${ground - 140 - h * 0.62} L${x - w * 0.1},${ground - 140 - h * 0.7}Z`} fill="#ffffff" />
          </g>
        );
      })}
      <path d={`M${BIG.x} ${ground - 120} Q 150 ${ground - 230} 420 ${ground - 150} T 1000 ${ground - 170} T 1700 ${ground - 140} V ${ground} H ${BIG.x} Z`} fill="#e3ebf7" />
      {pines.filter((p) => p.y < ground - 130).map((p, i) => <Pine2D key={i} x={p.x} y={p.y} s={p.s} ink={ink} />)}
      {/* río con hielo flotando */}
      <path d={`M${BIG.x} ${riverTop - 8} Q 200 ${riverTop - 26} 500 ${riverTop - 8} T 1100 ${riverTop - 10} T 1800 ${riverTop - 8} V ${riverBot + 8} Q 1100 ${riverBot + 22} 500 ${riverBot + 8} T ${BIG.x} ${riverBot + 8} Z`} fill="#dcefff" />
      <path d={`M${BIG.x} ${riverTop} Q 200 ${riverTop - 18} 500 ${riverTop} T 1100 ${riverTop - 2} T 1800 ${riverTop} V ${riverBot} Q 1100 ${riverBot + 14} 500 ${riverBot} T ${BIG.x} ${riverBot} Z`} fill="#5aa9d6" />
      {[0, 1, 2, 3, 4].map((i) => <ellipse key={i} className="ice2d" style={{ animationDelay: `${-i * 4}s` }} cx={0} cy={riverTop + 12 + (i % 2) * 12} rx={14} ry={4} fill="#ffffff" />)}
      {/* puente de madera */}
      <g transform={`translate(${narrow ? 300 : 110} ${riverBot})`}>
        <rect x={-46} y={-56} width={92} height={56} fill="#8a5a35" {...ks(ink)} />
        <path d="M-46,-56 Q0,-80 46,-56" fill="none" stroke="#6b4226" strokeWidth={6} />
        {[-40, -20, 0, 20, 40].map((x) => <rect key={x} x={x - 2.5} y={-74} width={5} height={20} fill="#6b4226" />)}
        <rect x={-46} y={-60} width={92} height={6} fill="#ffffff" />
      </g>
      <rect x={BIG.x} y={ground - 100} width={BIG.w} height={BIG.h} fill="#f6f9fd" />
      <ellipse cx={500} cy={ground + 30} rx={520} ry={130} fill="#eef4fb" />
      {/* cabaña de troncos con humo */}
      {!narrow && (
        <g transform={`translate(930 ${ground - 110})`}>
          {[0, 1, 2].map((i) => <circle key={i} className="smoke2d" style={{ animationDelay: `${i * 1.3}s` }} cx={44} cy={-150} r={14} fill="#e8eef5" />)}
          <rect x={-90} y={-100} width={180} height={100} fill="#8a5a35" {...ks(ink)} />
          {[1, 2, 3, 4].map((r) => <path key={r} d={`M-90 ${-100 + r * 20}H90`} stroke="#6b4226" strokeWidth={4} />)}
          <path d="M-108,-96 L0,-170 L108,-96Z" fill="#ffffff" {...ks(ink)} />
          <rect x={30} y={-170} width={26} height={44} fill="#7c3220" {...ks(ink)} />
          <rect x={20} y={-72} width={44} height={36} fill="#ffcf6a" {...ks(ink)} />
          <rect x={-60} y={-64} width={32} height={64} fill="#4a2a17" {...ks(ink)} />
          <circle cx={-44} cy={-80} r={9} fill="none" stroke="#2a7d45" strokeWidth={5} />
        </g>
      )}
      {/* fauna */}
      {!narrow ? (
        <>
          <Deer2D x={-60} y={ground - 40} s={1.05} ink={ink} />
          <Deer2D x={-250} y={ground - 20} s={0.9} ink={ink} flip />
          <Fox2D x={-360} y={ground + 60} s={1.1} ink={ink} />
          <Rabbit2D x={1100} y={ground + 20} s={1.2} ink={ink} flip />
          <Rabbit2D x={1180} y={ground + 70} s={1} ink={ink} />
          <Pine2D x={-480} y={ground + 40} s={1.4} ink={ink} />
          <Pine2D x={1320} y={ground + 30} s={1.5} ink={ink} />
          {/* primer plano: tortugas marinas, tortuga de tierra y los dos siameses */}
          <Turtle2D x={60} y={front - 30} s={1.15} kind="sea" ink={ink} />
          <Turtle2D x={170} y={front} s={1.05} kind="sea" ink={ink} />
          <Turtle2D x={-80} y={front - 4} s={1.15} kind="land" ink={ink} />
          <Cat2D x={880} y={front - 26} s={1.1} coat="siamese" ink={ink} flip />
          <Cat2D x={990} y={front} s={1.05} coat="siamese" pose="lie" ink={ink} flip />
        </>
      ) : (
        <>
          <Deer2D x={720} y={ground - 105} s={0.6} ink={ink} flip />
          <Turtle2D x={285} y={front} s={1.05} kind="sea" ink={ink} />
          <Turtle2D x={380} y={front + 26} s={0.95} kind="sea" ink={ink} />
          <Turtle2D x={480} y={front} s={1.05} kind="land" ink={ink} flip />
          <Cat2D x={600} y={front} s={1.05} coat="siamese" ink={ink} />
          <Cat2D x={710} y={front + 26} s={1} coat="siamese" pose="lie" ink={ink} flip />
        </>
      )}
      {[0, 1, 2, 3].map((i) => <Bird2D key={i} x={-300} y={-160 + i * 34} s={1.2 - i * 0.1} delay={-i * 3.2} />)}
    </>
  );
}

// ---------- ciudad nevada de noche ----------
function City({ narrow, ink, ground, front }: Props) {
  const stars = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: 90 }, () => ({ x: -600 + r() * 2200, y: -900 + r() * 600, r: 1 + r() * 1.6, d: r() * 3 }));
  }, []);
  const towers = useMemo(() => {
    const r = rng(15);
    return Array.from({ length: 18 }, (_, i) => ({ x: -560 + i * 120 + r() * 30, w: 90 + r() * 50, h: 260 + r() * 260 }));
  }, []);
  const shopColors = ["#b85c4a", "#6b8fb5", "#d9b26b", "#7a9a6b", "#a5677f", "#c98a4b", "#5f7f9a"];
  const street = ground - 110;
  return (
    <>
      <defs>
        <linearGradient id="nightsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#081028" /><stop offset="1" stopColor="#3a4f8a" /></linearGradient>
        <pattern id="winds" patternUnits="userSpaceOnUse" width="26" height="30">
          <rect width="26" height="30" fill="#34324c" />
          <rect x="6" y="7" width="12" height="14" fill="#ffd27a" />
        </pattern>
        <radialGradient id="lampglow"><stop offset="0" stopColor="#ffe3a0" stopOpacity="0.8" /><stop offset="1" stopColor="#ffe3a0" stopOpacity="0" /></radialGradient>
      </defs>
      <rect x={BIG.x} y={BIG.y} width={BIG.w} height={street - BIG.y} fill="url(#nightsky)" />
      {stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff8e1" className="tw2d" style={{ animationDelay: `${s.d}s` }} />)}
      <circle cx={narrow ? 690 : 860} cy={-190} r={36} fill="#fff5d1" />
      {/* rascacielos con ventanas */}
      {towers.map((t, i) => (
        <g key={i}>
          <rect x={t.x} y={street - 150 - t.h} width={t.w} height={t.h} fill={i % 2 ? "#3a3858" : "#433f63"} />
          <rect x={t.x + 8} y={street - 142 - t.h} width={t.w - 16} height={t.h - 20} fill="url(#winds)" opacity={0.85} />
        </g>
      ))}
      {/* tiendas con escaparates */}
      {Array.from({ length: 14 }, (_, i) => {
        const x = -620 + i * 170;
        return (
          <g key={i}>
            <rect x={x} y={street - 170} width={160} height={170} fill={shopColors[i % shopColors.length]} {...ks(ink)} />
            <rect x={x + 18} y={street - 100} width={124} height={80} fill="#ffd894" {...ks(ink, 1.8)} />
            <path d={`M${x + 8} ${street - 118} L${x + 152} ${street - 118} L${x + 160} ${street - 96} L${x} ${street - 96}Z`} fill={i % 2 ? "#c8102e" : "#1f7a4a"} {...ks(ink, 1.8)} />
            <circle cx={x + 80} cy={street - 140} r={11} fill="none" stroke="#2a7d45" strokeWidth={6} />
            <rect x={x - 2} y={street - 176} width={164} height={10} rx={3} fill="#ffffff" />
          </g>
        );
      })}
      {/* calle con el auto y aceras con gente */}
      <rect x={BIG.x} y={street} width={BIG.w} height={46} fill="#3a3f4b" />
      {Array.from({ length: 30 }, (_, i) => <rect key={i} x={-1400 + i * 120} y={street + 21} width={60} height={4} fill="#f4f4f4" />)}
      <rect x={BIG.x} y={street + 46} width={BIG.w} height={14} fill="#c9cfda" />
      <g className="drive2d"><Car2D x={0} y={street + 38} s={0.9} ink={ink} /></g>
      <g className="walk2dA"><Person2D x={0} y={street - 2} s={0.85} coat="#2f4f8f" hat="#c8102e" bags={2} ink={ink} /></g>
      <g className="walk2dB"><Person2D x={0} y={street + 58} s={0.95} coat="#7b1630" hat="#fbf8f2" bags={1} ink={ink} flip /></g>
      <g className="walk2dC"><Person2D x={0} y={street - 2} s={0.8} coat="#e0b13f" hat="#1f7a4a" skin="#a26a45" bags={2} ink={ink} /></g>
      {[-260, 120, 880, 1260].map((x) => (
        <g key={x} transform={`translate(${x} ${street + 60})`}>
          <circle cx={0} cy={-150} r={44} fill="url(#lampglow)" />
          <rect x={-4} y={-150} width={8} height={150} fill="#1f3a2c" />
          <circle cx={0} cy={-152} r={9} fill="#fff1c2" />
        </g>
      ))}
      <rect x={BIG.x} y={street + 60} width={BIG.w} height={BIG.h} fill="#eef3fb" />
      <ellipse cx={500} cy={ground + 30} rx={520} ry={130} fill="#e6edf8" />
      {!narrow ? (
        <>
          {/* pista de patinaje (izquierda) */}
          <g transform={`translate(-230 ${ground + 70})`}>
            <ellipse cx={0} cy={0} rx={170} ry={52} fill="#cfe9f7" stroke="#ffffff" strokeWidth={10} />
            <g className="skate2dA"><Person2D x={0} y={6} s={0.8} coat="#c8102e" hat="#fbf8f2" ink={ink} walk={false} /></g>
            <g className="skate2dB"><Person2D x={0} y={-4} s={0.75} coat="#2ec4b6" hat="#7b1630" ink={ink} walk={false} /></g>
          </g>
          {/* banco con los dos loritos y la perrita */}
          <g transform={`translate(930 ${front - 20})`}>
            <rect x={-90} y={-46} width={180} height={12} rx={4} fill="#8a5a35" {...ks(ink)} />
            <rect x={-90} y={-82} width={180} height={26} rx={4} fill="#8a5a35" {...ks(ink)} />
            <rect x={-80} y={-34} width={8} height={34} fill="#2b2b3a" /><rect x={72} y={-34} width={8} height={34} fill="#2b2b3a" />
            <rect x={-88} y={-50} width={176} height={5} fill="#ffffff" />
            <Parrot2D x={-30} y={-82} s={1.3} ink={ink} />
            <Parrot2D x={20} y={-82} s={1.25} ink={ink} flip />
          </g>
          <Dog2D x={820} y={front + 6} s={1.1} coat="rottie" ink={ink} />
        </>
      ) : (
        <>
          <g transform={`translate(640 ${front})`}>
            <rect x={-80} y={-44} width={160} height={11} rx={4} fill="#8a5a35" {...ks(ink)} />
            <rect x={-80} y={-76} width={160} height={24} rx={4} fill="#8a5a35" {...ks(ink)} />
            <rect x={-72} y={-33} width={7} height={33} fill="#2b2b3a" /><rect x={65} y={-33} width={7} height={33} fill="#2b2b3a" />
            <Parrot2D x={-26} y={-76} s={1.2} ink={ink} />
            <Parrot2D x={20} y={-76} s={1.15} ink={ink} flip />
          </g>
          <Dog2D x={430} y={front + 4} s={1.05} coat="rottie" ink={ink} />
        </>
      )}
    </>
  );
}

export default function Ambient2D({ kind, ...p }: Props & { kind: Ambient }) {
  if (kind === "salon") return <LivingRoom {...p} />;
  if (kind === "bosque") return <Forest {...p} />;
  if (kind === "ciudad") return <City {...p} />;
  return <Studio {...p} />;
}
