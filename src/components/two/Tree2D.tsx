"use client";
import { useId, useMemo } from "react";
import { LIGHTS, PALETTES, RIBBONS, type Extra, type TreeConfig } from "@/lib/tree";

// Árbol de Navidad en 2D (ilustración SVG), mismo estilo dibujo que el 3D.
// Distribución SIMÉTRICA: cada piso tiene huecos repartidos a igual distancia y reflejados
// respecto al centro; bolas y adornos se alternan en esos huecos.

// top: margen superior para la punta; skirt: altura de la falda (donde toca el suelo)
export const TREE2D = { w: 400, h: 540, top: 48, skirt: 508 };
const INK = "#2b1a12";
const CX = 200;

type Tier = { yTop: number; yBot: number; hw: number; hwTop: number; n: number; d: number };

// 5 pisos anchos y con poco solape (de abajo arriba).
const TIERS: Tier[] = [
  { yBot: 470, h: 132, hw: 192, n: 6 },
  { yBot: 384, h: 124, hw: 158, n: 5 },
  { yBot: 300, h: 116, hw: 124, n: 4 },
  { yBot: 220, h: 108, hw: 90, n: 3 },
  { yBot: 146, h: 120, hw: 58, n: 2 },
].map((t, i, arr) => ({
  yBot: t.yBot,
  yTop: t.yBot - t.h,
  hw: t.hw,
  hwTop: i === arr.length - 1 ? 0 : t.hw * 0.34,
  n: t.n,
  d: 8 + t.hw * 0.05,
}));
const TOP = TIERS.length - 1;

const scallops = (t: Tier) =>
  Array.from({ length: t.n }, (_, k) => {
    const x0 = CX - t.hw + (2 * t.hw * k) / t.n;
    const x1 = CX - t.hw + (2 * t.hw * (k + 1)) / t.n;
    return { x0, x1, mx: (x0 + x1) / 2, k };
  });

// Lóbulo redondo (curva cúbica) entre x0 y x1.
const LOBE = 1.7;
const lobe = (x0: number, x1: number, y: number, d: number) => `C${x0},${y + LOBE * d} ${x1},${y + LOBE * d} ${x1},${y}`;
const lobeRev = (x0: number, x1: number, y: number, d: number) => `C${x1},${y + LOBE * d} ${x0},${y + LOBE * d} ${x0},${y}`;
const onLobe = (x0: number, x1: number, y: number, d: number, t: number) => {
  const u = 1 - t, yy = y + LOBE * d;
  return { x: u * u * u * x0 + 3 * u * u * t * x0 + 3 * u * t * t * x1 + t * t * t * x1, y: u * u * u * y + 3 * u * u * t * yy + 3 * u * t * t * yy + t * t * t * y };
};
const edgePath = (t: Tier, dy = 0) => scallops(t).map((s, k) => `${k ? "" : `M${s.x0},${t.yBot + dy} `}${lobe(s.x0, s.x1, t.yBot + dy, t.d)}`).join(" ");

function tierPath(t: Tier) {
  const L = CX - t.hw, R = CX + t.hw, mid = t.yTop + (t.yBot - t.yTop) * 0.55;
  let p = t.hwTop > 0 ? `M${CX - t.hwTop},${t.yTop + 6} Q${CX},${t.yTop - 6} ${CX + t.hwTop},${t.yTop + 6}` : `M${CX},${t.yTop}`;
  p += ` Q${R - t.hw * 0.08},${mid} ${R},${t.yBot}`;
  for (const s of [...scallops(t)].reverse()) p += ` ${lobeRev(s.x0, s.x1, t.yBot, t.d)}`;
  p += ` Q${L + t.hw * 0.08},${mid} ${t.hwTop > 0 ? CX - t.hwTop : CX},${t.hwTop > 0 ? t.yTop + 6 : t.yTop} Z`;
  return p;
}

// Media anchura del piso a una fracción k de su altura (0 = cima, 1 = borde).
const halfAt = (t: Tier, k: number) => t.hwTop + (t.hw - t.hwTop) * k;

function starPoints(cx: number, cy: number, n: number, ro: number, ri: number, stretchDown = 1) {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    let r = i % 2 ? ri : ro;
    if (!(i % 2) && Math.abs(Math.sin(a) - 1) < 0.01) r *= stretchDown;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return pts.join(" ");
}

export function Bow2D({ x, y, s = 1, color = "#c8102e", ink }: { x: number; y: number; s?: number; color?: string; ink: boolean }) {
  const st = ink ? { stroke: INK, strokeWidth: 1.6 / s } : {};
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 0 C-4 10 -10 16 -12 20 L-5 18 L-3 24 C-1 16 0 8 0 0Z" fill={color} {...st} />
      <path d="M0 0 C4 10 10 16 12 20 L5 18 L3 24 C1 16 0 8 0 0Z" fill={color} {...st} />
      <ellipse cx="-9" cy="-4" rx="10" ry="6" transform="rotate(-18 -9 -4)" fill={color} {...st} />
      <ellipse cx="9" cy="-4" rx="10" ry="6" transform="rotate(18 9 -4)" fill={color} {...st} />
      <ellipse cx="-9" cy="-4" rx="4" ry="2.2" transform="rotate(-18 -9 -4)" fill="rgba(0,0,0,.25)" />
      <ellipse cx="9" cy="-4" rx="4" ry="2.2" transform="rotate(18 9 -4)" fill="rgba(0,0,0,.25)" />
      <circle r="4.5" fill={color} {...st} />
    </g>
  );
}

type Slot = { x: number; y: number; dist: number; tier: number; kind: "ball" | Extra; r: number; hang: boolean };

// las fotos no van en los huecos: van en guirnaldas propias (hasta 25)
const ADORNOS: Extra[] = ["lazos", "bastones", "pinas"];
// cuántas fotos caben en la guirnalda de cada piso (de abajo arriba)
const PHOTO_CAPS = [8, 7, 6, 4];
function allocate(n: number, caps: number[]) {
  const total = caps.reduce((x, y) => x + y, 0), k = Math.min(n, total);
  const raw = caps.map((c) => (k * c) / total), out = raw.map(Math.floor);
  let left = k - out.reduce((x, y) => x + y, 0);
  raw.map((r, i) => [r - Math.floor(r), i] as const).sort((p, q) => q[0] - p[0]).forEach(([, i]) => { if (left > 0 && out[i] < caps[i]) { out[i]++; left--; } });
  return out;
}
const dayOf = (u: string) => Number(u.match(/\/api\/days\/(\d+)\//)?.[1] ?? 0);

export default function Tree2D({
  config,
  photos = [],
  ink = true,
  className,
  width,
  height,
  onPhoto,
}: {
  onPhoto?: (day: number) => void;
  config: TreeConfig;
  photos?: string[];
  ink?: boolean;
  className?: string;
  width?: number;
  height?: number;
}) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const has = (e: Extra) => config.extras.includes(e);
  const stroke = ink ? { stroke: INK, strokeWidth: 3, strokeLinejoin: "round" as const } : {};
  const thin = ink ? { stroke: INK, strokeWidth: 1.6 } : {};
  const colors = PALETTES[config.palette].colors;
  const lightColors = LIGHTS[config.lights].colors;
  const extrasOn = ADORNOS.filter((e) => config.extras.includes(e));
  const ribbon = RIBBONS[config.ribbon]?.color ?? "#e3b740";
  const bowColor = config.ribbon === "dorado" ? "#c8102e" : ribbon;
  const photoCounts = config.extras.includes("polaroids") ? [...allocate(photos.length, PHOTO_CAPS), 0] : [0, 0, 0, 0, 0];
  const photoStart = photoCounts.map((_, i) => photoCounts.slice(0, i).reduce((x, y) => x + y, 0));

  // Huecos simétricos: una fila por piso + bolas colgando de lóbulos alternos (en espejo).
  const slots = useMemo(() => {
    const out: Slot[] = [];
    TIERS.forEach((t, ti) => {
      if (ti === TOP) {
        const k = 0.62, y = t.yTop + (t.yBot - t.yTop) * k, hw = halfAt(t, k) * 0.55;
        out.push({ x: CX - hw, y, dist: 1, tier: ti, kind: "ball", r: 8, hang: false });
        out.push({ x: CX + hw, y, dist: 1, tier: ti, kind: "ball", r: 8, hang: false });
        return;
      }
      const m = t.n + (t.n % 2 === 0 ? 1 : 0); // impar: siempre hay un hueco en el centro
      const k = 0.8, y = t.yTop + (t.yBot - t.yTop) * k, hw = halfAt(t, k) * 0.8;
      for (let j = 0; j < m; j++) {
        const dist = Math.abs(j - (m - 1) / 2);
        const x = CX + (j - (m - 1) / 2) * ((2 * hw) / (m - 1));
        // alterna bola / adorno según la distancia al centro (simétrico)
        const extra = extrasOn.length > 0 && dist % 2 === 1;
        const kind: Slot["kind"] = extra ? extrasOn[(ti + Math.floor(dist / 2)) % extrasOn.length] : "ball";
        out.push({ x, y, dist, tier: ti, kind, r: 11 - ti * 0.8, hang: false });
      }
      // colgando bajo los lóbulos: los que quedan en posición par contando desde los extremos
      scallops(t).forEach((s) => {
        if (Math.min(s.k, t.n - 1 - s.k) % 2 !== 0) return;
        const r = 11.5 - ti * 0.8;
        out.push({ x: s.mx, y: t.yBot + LOBE * t.d * 0.55 + r + 3, dist: Math.abs(s.k - (t.n - 1) / 2), tier: ti, kind: "ball", r, hang: true });
      });
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [extrasOn.join(",")]);

  const ballColor = (s: Slot) => colors[Math.round(s.dist * 2 + s.tier) % colors.length];
  const shiny = (s: Slot) => (config.finish === "brillo" ? true : config.finish === "mate" ? false : Math.round(s.dist + s.tier) % 2 === 0);

  // Luces: dos por lóbulo, colores en espejo.
  const lights = useMemo(() => {
    const out: { x: number; y: number; ci: number; delay: number; tier: number }[] = [];
    TIERS.forEach((t, ti) => {
      if (ti === TOP) return;
      scallops(t).forEach((s) =>
        [0.28, 0.72].forEach((u) => {
          const p = onLobe(s.x0, s.x1, t.yBot, t.d, u);
          const dist = Math.round(Math.abs(p.x - CX) / 20);
          out.push({ x: p.x, y: p.y - 9, ci: dist % Math.max(1, lightColors.length), delay: ((dist * 0.37 + ti * 0.5) % 2.4), tier: ti });
        }),
      );
    });
    return out;
  }, [lightColors.length]);

  let photoIdx = 0;
  const topY = TIERS[TOP].yTop;
  const topperFill = config.topper === "corazon" ? "#d7263d" : config.topper === "cristal" ? "#bfe3ff" : config.topper === "belen" ? "#fff0b8" : "#ffcc33";

  const renderSlot = (s: Slot, i: number) => {
    if (s.kind === "ball") {
      const c = ballColor(s);
      return (
        <g key={`s${i}`}>
          {s.hang && <line x1={s.x} y1={s.y - s.r - 8} x2={s.x} y2={s.y - s.r} stroke="#c9a24a" strokeWidth={1.4} />}
          <rect x={s.x - s.r * 0.32} y={s.y - s.r - 3.5} width={s.r * 0.64} height={4} rx={1} fill="#d9b25a" {...thin} />
          <circle cx={s.x} cy={s.y} r={s.r} fill={c} {...(ink ? { stroke: INK, strokeWidth: 2 } : {})} />
          <path d={`M${s.x - s.r * 0.95},${s.y + s.r * 0.1} A${s.r},${s.r} 0 0 0 ${s.x + s.r * 0.95},${s.y + s.r * 0.1} A${s.r * 1.1},${s.r * 0.9} 0 0 1 ${s.x - s.r * 0.95},${s.y + s.r * 0.1}Z`} fill="rgba(0,0,0,.18)" />
          {shiny(s) && <ellipse cx={s.x - s.r * 0.35} cy={s.y - s.r * 0.38} rx={s.r * 0.22} ry={s.r * 0.3} fill="#fff" transform={`rotate(-25 ${s.x - s.r * 0.35} ${s.y - s.r * 0.38})`} />}
        </g>
      );
    }
    const flip = s.x < CX ? -1 : 1; // los adornos se reflejan en el lado izquierdo
    if (s.kind === "lazos") return <Bow2D key={`s${i}`} x={s.x} y={s.y - 4} s={0.85} ink={ink} color={bowColor} />;
    if (s.kind === "bastones")
      return (
        <g key={`s${i}`} transform={`translate(${s.x} ${s.y}) scale(${flip} 1)`}>
          {ink && <path d="M0 14 V-6 C0 -14 10 -14 10 -6" fill="none" stroke={INK} strokeWidth={7.5} strokeLinecap="round" />}
          <path d="M0 14 V-6 C0 -14 10 -14 10 -6" fill="none" stroke="#fffaf2" strokeWidth={5} strokeLinecap="round" />
          <path d="M0 14 V-6 C0 -14 10 -14 10 -6" fill="none" stroke="#c8102e" strokeWidth={5} strokeDasharray="3.5 3.5" />
        </g>
      );
    if (s.kind === "pinas")
      return (
        <g key={`s${i}`} transform={`translate(${s.x} ${s.y})`}>
          <ellipse rx={7} ry={10.5} fill="#8a5a32" {...thin} />
          <path d="M-6 -4 L6 -4 M-6.5 1 L6.5 1 M-5 6 L5 6" stroke="#5c3a1e" strokeWidth={1.2} />
          <path d="M-3 -10 L0 -15 L3 -10" fill="#2a7d45" />
        </g>
      );
    // polaroids
    const pi = photoIdx++;
    return (
      <g key={`s${i}`} transform={`translate(${s.x} ${s.y}) rotate(${flip * 6})`}>
        <rect x={-14} y={-17} width={28} height={33} rx={1.5} fill="#fbfaf7" {...thin} />
        <rect x={-12} y={-15} width={24} height={24} fill={photos[pi] ? `url(#ph${uid}${pi % Math.max(1, photos.length)})` : ["#e8c9a8", "#b9a4c9", "#a9c4b8", "#e2b0b0"][pi % 4]} />
      </g>
    );
  };

  return (
    <svg className={className} width={width} height={height} viewBox={`0 ${-TREE2D.top} ${TREE2D.w} ${TREE2D.h + TREE2D.top}`} role="img" aria-label="Árbol de Navidad">
      <defs>
        <linearGradient id={`shade${uid}`} x1="0" x2="1">
          <stop offset="0" stopColor="#3aa05b" />
          <stop offset="0.42" stopColor="#3aa05b" />
          <stop offset="0.42" stopColor="#2c8049" />
          <stop offset="1" stopColor="#2c8049" />
        </linearGradient>
        {lightColors.map((c, i) => (
          <radialGradient key={i} id={`glow${uid}${i}`}>
            <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
            <stop offset="0.3" stopColor={c} stopOpacity="0.75" />
            <stop offset="1" stopColor={c} stopOpacity="0" />
          </radialGradient>
        ))}
        <radialGradient id={`topglow${uid}`}>
          <stop offset="0" stopColor="#ffe9a8" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffe9a8" stopOpacity="0" />
        </radialGradient>
        {photos.slice(0, 25).map((u, i) => (
          <pattern key={i} id={`ph${uid}${i}`} patternUnits="objectBoundingBox" width="1" height="1">
            <image href={u} width="22" height="22" preserveAspectRatio="xMidYMid slice" />
          </pattern>
        ))}
      </defs>

      {/* base: falda roja con borde blanco, tronco */}
      <ellipse cx={CX} cy={508} rx={165} ry={21} fill="#c8102e" {...stroke} />
      <ellipse cx={CX} cy={508} rx={165} ry={21} fill="none" stroke="#fffaf2" strokeWidth={9} />
      {ink && <ellipse cx={CX} cy={508} rx={170} ry={25.5} fill="none" stroke={INK} strokeWidth={2} />}
      <rect x={184} y={462} width={32} height={42} rx={4} fill="#7a4a2a" {...stroke} />

      {TIERS.map((t, ti) => (
        <g key={ti}>
          <clipPath id={`clip${uid}${ti}`}>
            <path d={tierPath(t)} />
          </clipPath>
          <path d={tierPath(t)} fill={`url(#shade${uid})`} />
          <path d={edgePath(t, -7)} fill="none" stroke="rgba(10,50,25,.3)" strokeWidth={9} clipPath={`url(#clip${uid}${ti})`} />
          {has("nieve") && <path d={edgePath(t, -5)} fill="none" stroke="#ffffff" strokeWidth={10} clipPath={`url(#clip${uid}${ti})`} />}
          {ink && <path d={tierPath(t)} fill="none" {...stroke} />}
          {has("guirnalda") && ti < TOP && !(photoCounts[ti] > 0) && (() => {
            const k = 0.5, y = t.yTop + (t.yBot - t.yTop) * k, hw = halfAt(t, k) * 1.02;
            const d = `M${CX - hw},${y - 6} Q${CX},${y + 22} ${CX + hw},${y - 6}`;
            return (
              <>
                {ink && <path d={d} fill="none" stroke={INK} strokeWidth={8} strokeLinecap="round" />}
                <path d={d} fill="none" stroke={ribbon} strokeWidth={5} strokeLinecap="round" />
              </>
            );
          })()}
          {slots.filter((s) => s.tier === ti).map(renderSlot)}
          {photoCounts[ti] > 0 && (() => {
            const k = 0.42, y = t.yTop + (t.yBot - t.yTop) * k, hw = halfAt(t, k) * 0.98;
            const n = photoCounts[ti], sag = 14;
            const first = photoStart[ti];
            const yAt = (x: number) => y + sag * (1 - ((x - CX) / hw) ** 2);
            return (
              <g>
                <path d={`M${CX - hw},${y} Q${CX},${y + 2 * sag} ${CX + hw},${y}`} fill="none" stroke="#9c7a4e" strokeWidth={1.6} />
                {Array.from({ length: n }, (_, j) => {
                  const x = CX - hw + ((j + 0.5) / n) * 2 * hw;
                  const py = yAt(x);
                  const u = photos[first + j];
                  return (
                    <g
                      key={j}
                      className="photo2d"
                      transform={`translate(${x} ${py}) rotate(${(j % 2 ? 1 : -1) * 5})`}
                      onClick={(e) => { e.stopPropagation(); onPhoto?.(dayOf(u)); }}
                    >
                      <rect x={-2.5} y={-4} width={5} height={9} rx={1} fill="#c8955a" />
                      <rect x={-13} y={2} width={26} height={31} rx={1.5} fill="#fbfaf7" {...thin} />
                      <rect x={-11} y={4} width={22} height={22} fill={`url(#ph${uid}${first + j})`} />
                    </g>
                  );
                })}
              </g>
            );
          })()}
          {lightColors.length > 0 &&
            lights.filter((l) => l.tier === ti).map((l, i) => (
              <g key={`l${i}`}>
                <circle cx={l.x} cy={l.y} r={12} fill={`url(#glow${uid}${l.ci})`} className="tw2d" style={{ animationDelay: `${l.delay}s` }} />
                <ellipse cx={l.x} cy={l.y} rx={3.2} ry={4.6} fill={lightColors[l.ci]} {...(ink ? { stroke: INK, strokeWidth: 1 } : {})} />
              </g>
            ))}
        </g>
      ))}

      {/* punta */}
      <circle cx={CX} cy={topY - 16} r={58} fill={`url(#topglow${uid})`} className="tw2d-slow" />
      <g className="topper2d" style={{ transformOrigin: `${CX}px ${topY - 16}px` }}>
        {config.topper === "lazo" ? (
          <Bow2D x={CX} y={topY - 10} s={2.1} ink={ink} />
        ) : config.topper === "corazon" ? (
          <path
            transform={`translate(${CX} ${topY - 18}) scale(1.6)`}
            d="M0 12 C-2 9 -14 2 -14 -6 C-14 -12 -6 -15 0 -8 C6 -15 14 -12 14 -6 C14 2 2 9 0 12Z"
            fill={topperFill}
            {...(ink ? { stroke: INK, strokeWidth: 3 / 1.6 } : {})}
          />
        ) : (
          <polygon
            points={
              config.topper === "belen"
                ? starPoints(CX, topY - 22, 4, 24, 6, 1.9)
                : config.topper === "cristal"
                  ? starPoints(CX, topY - 18, 8, 26, 12)
                  : starPoints(CX, topY - 18, 5, 30, 13)
            }
            fill={topperFill}
            {...stroke}
          />
        )}
      </g>
    </svg>
  );
}
