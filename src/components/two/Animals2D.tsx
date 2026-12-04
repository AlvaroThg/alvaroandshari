"use client";
// Animales, personas y vehículos en 2D (SVG), mismo estilo dibujo que el árbol. Origen = punto de apoyo en el suelo.
const INK = "#2b1a12";
type P = { x: number; y: number; s?: number; flip?: boolean; ink: boolean };
const st = (ink: boolean, w = 2) => (ink ? { stroke: INK, strokeWidth: w, strokeLinejoin: "round" as const } : {});
const wrap = (x: number, y: number, s = 1, flip = false) => `translate(${x} ${y}) scale(${flip ? -s : s} ${s})`;

export type Coat2D = "tortie" | "orange" | "black" | "siamese";
const CAT = {
  tortie: { body: "#2a1f1a", eye: "#d9c22a" },
  orange: { body: "#e8892c", eye: "#c9a227" },
  black: { body: "#1e1e24", eye: "#e8c51e" },
  siamese: { body: "#efe2cc", eye: "#3d8fe0" },
};

export function Cat2D({ x, y, s = 1, flip, ink, coat, pose = "sit" }: P & { coat: Coat2D; pose?: "sit" | "lie" }) {
  const c = CAT[coat];
  const pt = coat === "siamese" ? "#4b3424" : c.body;
  const k = st(ink);
  const patches = coat === "tortie" ? ["#b5651d", "#d98e3a", "#7a4520"] : null;
  if (pose === "lie")
    return (
      <g transform={wrap(x, y, s, flip)}>
        <ellipse cx={0} cy={2} rx={44} ry={5} fill="rgba(40,25,15,.18)" />
        <path className="tail2d" d="M-34,-8 C-52,-6 -60,4 -48,8" fill="none" stroke={pt} strokeWidth={7} strokeLinecap="round" />
        <ellipse cx={-4} cy={-13} rx={34} ry={14} fill={c.body} {...k} />
        {patches && <><ellipse cx={-14} cy={-18} rx={10} ry={5} fill={patches[0]} /><ellipse cx={6} cy={-8} rx={8} ry={4} fill={patches[1]} /><ellipse cx={-26} cy={-10} rx={6} ry={4} fill={patches[2]} /></>}
        {coat === "orange" && <path d="M-20,-25 L-18,-4 M-6,-27 L-5,-2 M8,-26 L8,-3" stroke="#c06a1c" strokeWidth={3} />}
        <rect x={18} y={-6} width={20} height={6} rx={3} fill={pt} {...k} />
        <circle cx={30} cy={-26} r={13} fill={c.body} {...k} />
        {coat === "siamese" && <ellipse cx={33} cy={-22} rx={8} ry={6} fill={pt} />}
        {coat === "tortie" && <path d="M30,-38 L32,-26" stroke="#d98e3a" strokeWidth={3} />}
        <path d="M21,-35 L22,-48 L30,-38Z M33,-38 L40,-48 L41,-35Z" fill={pt} {...k} />
        <circle cx={27} cy={-28} r={2.6} fill={c.eye} /><circle cx={35} cy={-28} r={2.6} fill={c.eye} />
        <path d="M27,-29.5 V-26.5 M35,-29.5 V-26.5" stroke="#111" strokeWidth={1.2} />
        <circle cx={31} cy={-23} r={1.4} fill="#e98a9a" />
      </g>
    );
  return (
    <g transform={wrap(x, y, s, flip)}>
      <ellipse cx={0} cy={2} rx={26} ry={5} fill="rgba(40,25,15,.18)" />
      <path className="tail2d" d="M14,-6 C34,-4 36,-26 26,-34" fill="none" stroke={pt} strokeWidth={7} strokeLinecap="round" />
      <ellipse cx={0} cy={-22} rx={20} ry={24} fill={c.body} {...k} />
      {patches && <><ellipse cx={-6} cy={-30} rx={8} ry={6} fill={patches[0]} /><ellipse cx={8} cy={-14} rx={7} ry={5} fill={patches[1]} /><ellipse cx={-10} cy={-12} rx={5} ry={4} fill={patches[2]} /></>}
      {coat === "orange" && <path d="M-14,-34 Q0,-30 14,-34 M-17,-22 Q0,-18 17,-22 M-16,-10 Q0,-6 16,-10" fill="none" stroke="#c06a1c" strokeWidth={3} />}
      <rect x={-12} y={-12} width={8} height={12} rx={4} fill={pt} {...k} /><rect x={4} y={-12} width={8} height={12} rx={4} fill={pt} {...k} />
      <circle cx={0} cy={-52} r={15} fill={c.body} {...k} />
      {coat === "siamese" && <ellipse cx={0} cy={-48} rx={9} ry={8} fill={pt} />}
      {coat === "tortie" && <path d="M0,-66 L0,-54" stroke="#d98e3a" strokeWidth={3.5} />}
      <path d="M-13,-60 L-11,-74 L-3,-65Z M3,-65 L11,-74 L13,-60Z" fill={pt} {...k} />
      <circle cx={-5.5} cy={-54} r={3} fill={c.eye} /><circle cx={5.5} cy={-54} r={3} fill={c.eye} />
      <path d="M-5.5,-56 V-52 M5.5,-56 V-52" stroke="#111" strokeWidth={1.3} />
      <circle cx={0} cy={-48} r={1.6} fill="#e98a9a" />
    </g>
  );
}

export function Dog2D({ x, y, s = 1, flip, ink, coat }: P & { coat: "whitebrown" | "rottie" }) {
  const r = coat === "rottie";
  const base = r ? "#1d1916" : "#f7f3ec", acc = r ? "#cf9f70" : "#a0683a";
  const k = st(ink);
  return (
    <g transform={wrap(x, y, s, flip)}>
      <ellipse cx={0} cy={2} rx={30} ry={5} fill="rgba(40,25,15,.18)" />
      <g className="wag2d" style={{ transformOrigin: "16px -18px" }}><path d="M16,-18 C28,-24 30,-36 26,-42" fill="none" stroke={base} strokeWidth={6} strokeLinecap="round" /></g>
      <ellipse cx={0} cy={-24} rx={r ? 18 : 21} ry={26} fill={base} {...k} />
      {r ? <ellipse cx={0} cy={-26} rx={10} ry={14} fill={acc} /> : <ellipse cx={4} cy={-40} rx={15} ry={8} fill={acc} />}
      {[-9, 9].map((dx) => (
        <g key={dx}>
          <rect x={dx - 4.5} y={-16} width={9} height={16} rx={4} fill={base} {...k} />
          {r && <rect x={dx - 4.5} y={-8} width={9} height={8} rx={3} fill={acc} />}
        </g>
      ))}
      <circle cx={0} cy={-58} r={16} fill={base} {...k} />
      <ellipse cx={0} cy={-50} rx={9} ry={7} fill={r ? acc : base} {...k} />
      {r && <ellipse cx={0} cy={-47} rx={5} ry={2.4} fill="#9a8f80" />}
      <ellipse cx={0} cy={-54} rx={3.2} ry={2.4} fill="#111" />
      <ellipse cx={-15} cy={-58} rx={5} ry={11} fill={r ? base : acc} transform="rotate(15 -15 -58)" {...k} />
      <ellipse cx={15} cy={-58} rx={5} ry={11} fill={r ? base : acc} transform="rotate(-15 15 -58)" {...k} />
      <circle cx={-6} cy={-62} r={2.4} fill="#1a1210" /><circle cx={6} cy={-62} r={2.4} fill="#1a1210" />
      {r && <><circle cx={-6} cy={-67} r={1.8} fill={acc} /><circle cx={6} cy={-67} r={1.8} fill={acc} /></>}
    </g>
  );
}

export function Turtle2D({ x, y, s = 1, flip, ink, kind }: P & { kind: "sea" | "land" }) {
  const sea = kind === "sea";
  const shell = sea ? "#2f8f7c" : "#7a6a3a", line = sea ? "#1d6457" : "#4f4424", skin = sea ? "#9cc493" : "#8e8a5c";
  const k = st(ink);
  return (
    <g transform={wrap(x, y, s, flip)}>
      <ellipse cx={0} cy={2} rx={40} ry={5} fill="rgba(40,25,15,.18)" />
      <g className="bob2d">
        {sea ? (
          <>
            <path d="M-6,-4 C-14,10 -36,14 -44,8 C-34,4 -20,-2 -10,-8Z" fill={skin} {...k} />
            <path d="M18,-6 C30,4 42,4 46,0 C40,-6 28,-10 20,-10Z" fill={skin} {...k} />
          </>
        ) : (
          <><rect x={-24} y={-8} width={9} height={10} rx={4} fill={skin} {...k} /><rect x={16} y={-8} width={9} height={10} rx={4} fill={skin} {...k} /></>
        )}
        <ellipse cx={36} cy={sea ? -10 : -12} rx={10} ry={8} fill={skin} {...k} />
        <circle cx={40} cy={sea ? -12 : -14} r={1.8} fill="#111" />
        <path d={sea ? "M-34,-6 Q0,-30 32,-6 Z" : "M-30,-6 Q0,-46 30,-6 Z"} fill={shell} {...k} />
        <path d={sea ? "M-18,-8 L-10,-18 L4,-20 L16,-14 L20,-7 M-10,-18 L-4,-8 M4,-20 L6,-8" : "M-18,-8 L-12,-26 L6,-30 L18,-20 L20,-8 M-12,-26 L-4,-8 M6,-30 L6,-8"} fill="none" stroke={line} strokeWidth={2} />
      </g>
    </g>
  );
}

export function Parrot2D({ x, y, s = 1, flip, ink }: P) {
  const k = st(ink, 1.6);
  return (
    <g transform={wrap(x, y, s, flip)}>
      <path d="M-2,0 L-10,26 L-2,24Z" fill="#3c8f3a" {...k} />
      <ellipse cx={0} cy={-14} rx={10} ry={15} fill="#4fae4a" {...k} />
      <ellipse cx={3} cy={-15} rx={6} ry={10} fill="#e3e7df" />
      <path d="M-8,-20 Q-14,-6 -6,4" fill="#3c8f3a" {...k} />
      <g className="nod2d" style={{ transformOrigin: "2px -28px" }}>
        <circle cx={2} cy={-32} r={8} fill="#e3e7df" {...k} />
        <path d="M-5,-36 Q2,-42 8,-36" fill="#4fae4a" />
        <path d="M9,-33 Q15,-31 10,-27Z" fill="#f2b896" {...k} />
        <circle cx={5} cy={-34} r={1.5} fill="#111" />
      </g>
      <path d="M-3,1 V4 M3,1 V4" stroke="#7a7a7a" strokeWidth={1.5} />
    </g>
  );
}

export function Deer2D({ x, y, s = 1, flip, ink }: P) {
  const k = st(ink);
  return (
    <g transform={wrap(x, y, s, flip)}>
      <ellipse cx={0} cy={2} rx={40} ry={5} fill="rgba(40,25,15,.16)" />
      {[-24, -14, 16, 26].map((dx) => <rect key={dx} x={dx - 3} y={-44} width={6} height={44} rx={3} fill="#8a5c34" {...st(ink, 1.4)} />)}
      <ellipse cx={0} cy={-52} rx={36} ry={17} fill="#9a6a3e" {...k} />
      <ellipse cx={-34} cy={-56} rx={6} ry={5} fill="#f4ead8" />
      <g className="graze2d" style={{ transformOrigin: "28px -60px" }}>
        <path d="M26,-62 L40,-92 L52,-88 L40,-56Z" fill="#9a6a3e" {...k} />
        <ellipse cx={52} cy={-94} rx={13} ry={9} fill="#9a6a3e" {...k} />
        <circle cx={63} cy={-92} r={2.6} fill="#222" />
        <path d="M46,-102 L42,-122 M42,-112 L34,-120 M54,-102 L60,-122 M58,-112 L66,-118" stroke="#c9b28a" strokeWidth={3} strokeLinecap="round" />
      </g>
    </g>
  );
}

export function Fox2D({ x, y, s = 1, flip, ink }: P) {
  const k = st(ink);
  return (
    <g transform={wrap(x, y, s, flip)}>
      <ellipse cx={0} cy={2} rx={30} ry={5} fill="rgba(40,25,15,.16)" />
      <g className="tail2d"><path d="M10,-6 C40,-4 46,-26 30,-30 C34,-18 24,-14 10,-14Z" fill="#e06a1f" {...k} /><circle cx={34} cy={-28} r={5} fill="#fbfaf7" /></g>
      <ellipse cx={0} cy={-22} rx={16} ry={22} fill="#e06a1f" {...k} />
      <ellipse cx={-3} cy={-22} rx={8} ry={14} fill="#fbfaf7" />
      <rect x={-10} y={-10} width={7} height={10} rx={3} fill="#2a1a12" /><rect x={3} y={-10} width={7} height={10} rx={3} fill="#2a1a12" />
      <path d="M-14,-50 L0,-42 L14,-50 L10,-62 L4,-54 L-4,-54 L-10,-62Z" fill="#e06a1f" {...k} />
      <path d="M-6,-48 L0,-40 L6,-48" fill="#fbfaf7" />
      <circle cx={0} cy={-41} r={1.8} fill="#2a1a12" />
      <circle cx={-5} cy={-50} r={1.6} fill="#2a1a12" /><circle cx={5} cy={-50} r={1.6} fill="#2a1a12" />
    </g>
  );
}

export function Rabbit2D({ x, y, s = 1, flip, ink }: P) {
  const k = st(ink, 1.6);
  return (
    <g transform={wrap(x, y, s, flip)}>
      <ellipse cx={0} cy={2} rx={16} ry={3} fill="rgba(40,25,15,.14)" />
      <g className="hop2d">
        <ellipse cx={0} cy={-12} rx={14} ry={11} fill="#fbfaf7" {...k} />
        <circle cx={-13} cy={-14} r={4} fill="#fbfaf7" {...k} />
        <circle cx={10} cy={-22} r={8} fill="#fbfaf7" {...k} />
        <ellipse cx={8} cy={-36} rx={3} ry={9} fill="#fbfaf7" {...k} /><ellipse cx={14} cy={-35} rx={3} ry={9} fill="#fbfaf7" {...k} />
        <circle cx={13} cy={-23} r={1.4} fill="#222" />
      </g>
    </g>
  );
}

export function Bird2D({ x, y, s = 1, color = "#c8102e", delay = 0 }: { x: number; y: number; s?: number; color?: string; delay?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="fly2d" style={{ animationDelay: `${delay}s` }}>
        <g transform={`scale(${s})`}>
          <ellipse cx={0} cy={0} rx={7} ry={4} fill={color} />
          <path className="flap2d" d="M-2,-1 Q-8,-12 -14,-6 M2,-1 Q8,-12 14,-6" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" style={{ animationDelay: `${delay}s` }} />
        </g>
      </g>
    </g>
  );
}

export function Person2D({ x, y, s = 1, flip, ink, coat = "#c8102e", hat = "#1f7a4a", skin = "#e9b892", bags = 0, walk = true }: P & { coat?: string; hat?: string; skin?: string; bags?: number; walk?: boolean }) {
  const k = st(ink, 1.6);
  return (
    <g transform={wrap(x, y, s, flip)}>
      <ellipse cx={0} cy={2} rx={14} ry={3} fill="rgba(40,25,15,.18)" />
      <g className={walk ? "legL2d" : ""} style={{ transformOrigin: "-4px -26px" }}><rect x={-7} y={-26} width={6} height={26} rx={3} fill="#2b2b3a" /></g>
      <g className={walk ? "legR2d" : ""} style={{ transformOrigin: "4px -26px" }}><rect x={1} y={-26} width={6} height={26} rx={3} fill="#2b2b3a" /></g>
      <path d="M-11,-24 L-8,-52 L8,-52 L11,-24Z" fill={coat} {...k} />
      <path d="M-8,-52 Q0,-46 8,-52" fill="none" stroke="#fbf8f2" strokeWidth={5} strokeLinecap="round" />
      <circle cx={0} cy={-60} r={8} fill={skin} {...k} />
      <path d="M-8,-61 Q0,-74 8,-61Z" fill={hat} />
      <circle cx={0} cy={-71} r={2.5} fill="#fbf8f2" />
      {bags > 0 && <><rect x={9} y={-34} width={11} height={13} rx={1.5} fill="#e0b13f" {...k} /><path d="M11,-34 Q14.5,-40 18,-34" fill="none" stroke={INK} strokeWidth={1.2} /></>}
      {bags > 1 && <><rect x={-20} y={-34} width={11} height={13} rx={1.5} fill="#c8102e" {...k} /><path d="M-18,-34 Q-14.5,-40 -11,-34" fill="none" stroke={INK} strokeWidth={1.2} /></>}
    </g>
  );
}

export function Car2D({ x, y, s = 1, ink }: { x: number; y: number; s?: number; ink: boolean }) {
  const k = st(ink);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx={0} cy={2} rx={56} ry={5} fill="rgba(0,0,0,.22)" />
      <path d="M-52,-10 L-50,-28 L-26,-30 L-14,-48 L22,-48 L36,-30 L52,-27 L54,-10Z" fill="#7b1630" {...k} />
      <path d="M-10,-44 L-20,-30 L-2,-30 L-2,-44Z M2,-44 L2,-30 L30,-30 L20,-44Z" fill="#1b2a55" />
      <circle cx={52} cy={-22} r={3.5} fill="#fff3c4" />
      <rect x={-54} y={-24} width={4} height={5} fill="#ff3b3b" />
      {[-30, 32].map((dx) => <g key={dx}><circle cx={dx} cy={-8} r={9} fill="#1a1a1a" {...k} /><circle cx={dx} cy={-8} r={3.5} fill="#9aa3ad" /></g>)}
    </g>
  );
}

export function Train2D({ x, y, s = 1, ink }: { x: number; y: number; s?: number; ink: boolean }) {
  const k = st(ink, 1.6);
  const cars = ["#1f7a4a", "#e0b13f", "#2f4f8f"];
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <rect x={-6} y={-30} width={46} height={22} rx={3} fill="#c8102e" {...k} />
      <rect x={14} y={-46} width={20} height={18} rx={2} fill="#1f7a4a" {...k} />
      <rect x={-2} y={-42} width={8} height={12} fill="#1d1d22" />
      <circle cx={42} cy={-22} r={3} fill="#fff3c4" />
      {cars.map((c, i) => (
        <g key={c} transform={`translate(${-44 - i * 40} 0)`}>
          <rect x={0} y={-26} width={34} height={18} rx={3} fill={c} {...k} />
          <rect x={10} y={-36} width={14} height={10} fill={i % 2 ? "#c8102e" : "#fbf8f2"} {...k} />
          {[7, 27].map((cx) => <circle key={cx} cx={cx} cy={-6} r={4.5} fill="#1d1d22" />)}
        </g>
      ))}
      {[4, 30].map((cx) => <circle key={cx} cx={cx} cy={-6} r={5.5} fill="#1d1d22" />)}
    </g>
  );
}
