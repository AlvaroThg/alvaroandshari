"use client";
import { Bow2D } from "./Tree2D";
import type { GiftSpec } from "@/lib/gifts";

// Regalo en 2D (ilustración con un poco de perspectiva: frente, tapa y lateral).
// El origen (0,0) es el centro de la base; dibuja hacia arriba.

const INK = "#2b1a12";
export const GIFT_PX = 120; // píxeles por unidad de tamaño del regalo

function PaperPattern({ id, spec }: { id: string; spec: GiftSpec }) {
  const { paper, bg, fg } = spec;
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width="24" height="24" patternTransform={paper === "rayas" ? "rotate(45)" : undefined}>
      <rect width="24" height="24" fill={bg} />
      {paper === "rayas" && <rect width="9" height="24" fill={fg} />}
      {paper === "lunares" && (
        <>
          <circle cx="6" cy="6" r="3.2" fill={fg} />
          <circle cx="18" cy="18" r="3.2" fill={fg} />
        </>
      )}
      {paper === "cuadros" && (
        <>
          <rect width="24" height="8" fill={fg} opacity="0.5" />
          <rect width="8" height="24" fill={fg} opacity="0.5" />
          <path d="M4 0V24M0 4H24" stroke={fg} strokeWidth="1.2" />
        </>
      )}
      {paper === "estrellas" && <polygon points="12,4 14.1,9.6 20,9.8 15.3,13.4 17,19 12,15.7 7,19 8.7,13.4 4,9.8 9.9,9.6" fill={fg} />}
      {paper === "liso" && <circle cx="17" cy="7" r="1.2" fill={fg} opacity="0.6" />}
    </pattern>
  );
}

export default function Gift2D({
  spec,
  opened = false,
  photoUrl,
  ink = true,
  uid,
}: {
  spec: GiftSpec;
  opened?: boolean;
  photoUrl?: string | null;
  ink?: boolean;
  uid: string;
}) {
  const W = spec.w * GIFT_PX, H = spec.h * GIFT_PX, D = spec.d * GIFT_PX * 0.32;
  const ox = D * 0.75; // desplazamiento de la perspectiva hacia la derecha
  const pid = `pp-${uid}-${spec.day}`;
  const st = ink ? { stroke: INK, strokeWidth: 2.4, strokeLinejoin: "round" as const } : {};
  const rib = Math.max(8, Math.min(W, spec.d * GIFT_PX) * 0.17);
  const round = spec.shape === "redonda";
  const lid = Math.min(12, H * 0.22);
  const top = opened ? -H + lid * 0.6 : -H;

  const Box = round ? (
    <>
      <path d={`M${-W / 2},${top + D / 2} V0 A${W / 2},${D / 2} 0 0 0 ${W / 2},0 V${top + D / 2}`} fill={`url(#${pid})`} {...st} />
      <path d={`M${-W / 2},${top + D / 2} V0 A${W / 2},${D / 2} 0 0 0 ${W / 2},0 V${top + D / 2}`} fill="rgba(0,0,0,.12)" />
      <ellipse cx={0} cy={top + D / 2} rx={W / 2} ry={D / 2} fill={opened ? "#5a2e1c" : `url(#${pid})`} {...st} />
      {!opened && <ellipse cx={0} cy={top + D / 2} rx={W / 2} ry={D / 2} fill="rgba(255,255,255,.22)" />}
    </>
  ) : (
    <>
      {/* lateral */}
      <polygon points={`${W / 2},${top} ${W / 2 + ox},${top - D} ${W / 2 + ox},${-D} ${W / 2},0`} fill={`url(#${pid})`} {...st} />
      <polygon points={`${W / 2},${top} ${W / 2 + ox},${top - D} ${W / 2 + ox},${-D} ${W / 2},0`} fill="rgba(0,0,0,.22)" />
      {/* frente */}
      <rect x={-W / 2} y={top} width={W} height={-top} fill={`url(#${pid})`} {...st} />
      {/* tapa (vista de arriba) */}
      <polygon
        points={`${-W / 2},${top} ${W / 2},${top} ${W / 2 + ox},${top - D} ${-W / 2 + ox},${top - D}`}
        fill={opened ? "#5a2e1c" : `url(#${pid})`}
        {...st}
      />
      {!opened && <polygon points={`${-W / 2},${top} ${W / 2},${top} ${W / 2 + ox},${top - D} ${-W / 2 + ox},${top - D}`} fill="rgba(255,255,255,.25)" />}
    </>
  );

  return (
    <g>
      <defs>
        <PaperPattern id={pid} spec={spec} />
      </defs>
      <ellipse cx={ox / 2} cy={2} rx={W / 2 + ox / 2 + 6} ry={7} fill="rgba(60,35,20,.16)" />
      {Box}
      {!opened && (
        <>
          {/* tira de la tapa */}
          {!round && <rect x={-W / 2 - 3} y={-H} width={W + 6} height={lid} fill={`url(#${pid})`} {...st} />}
          {!round && <rect x={-W / 2 - 3} y={-H} width={W + 6} height={lid} fill="rgba(255,255,255,.12)" />}
          {/* cintas */}
          {round ? (
            <rect x={-W / 2} y={-H * 0.55} width={W} height={rib} fill={spec.ribbon} {...st} />
          ) : (
            <>
              <rect x={-rib / 2} y={-H} width={rib} height={H} fill={spec.ribbon} {...st} />
              <rect x={-W / 2} y={-H * 0.52} width={W} height={rib} fill={spec.ribbon} {...st} />
              <polygon points={`${-rib / 2},${-H} ${rib / 2},${-H} ${rib / 2 + ox},${-H - D} ${-rib / 2 + ox},${-H - D}`} fill={spec.ribbon} {...st} />
            </>
          )}
          <Bow2D x={round ? 0 : ox / 2} y={(round ? -H : -H - D / 2) - 4} s={Math.max(0.8, Math.min(W, 90) / 46)} color={spec.ribbon} ink={ink} />
        </>
      )}
      {opened && (
        <>
          {/* polaroid asomando */}
          <g transform={`translate(${ox / 2} ${top - D / 2}) rotate(-6)`}>
            <rect x={-Math.min(W, 60) * 0.42} y={-Math.min(W, 60) * 0.95} width={Math.min(W, 60) * 0.84} height={Math.min(W, 60) * 0.98} rx={2} fill="#fbfaf7" {...st} />
            {photoUrl ? (
              <image href={photoUrl} x={-Math.min(W, 60) * 0.36} y={-Math.min(W, 60) * 0.89} width={Math.min(W, 60) * 0.72} height={Math.min(W, 60) * 0.72} preserveAspectRatio="xMidYMid slice" />
            ) : (
              <rect x={-Math.min(W, 60) * 0.36} y={-Math.min(W, 60) * 0.89} width={Math.min(W, 60) * 0.72} height={Math.min(W, 60) * 0.72} fill="#e8d6c0" />
            )}
          </g>
          {/* tapa apoyada a un lado */}
          <g transform={`translate(${W / 2 + ox + 4} 0) rotate(-14)`}>
            <rect x={-6} y={-H * 0.95} width={lid + 4} height={H * 0.95} rx={2} fill={`url(#${pid})`} {...st} />
          </g>
        </>
      )}
    </g>
  );
}
