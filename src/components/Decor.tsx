// Ilustraciones 2D propias (SVG). En la Tanda 2 el árbol pasa a 3D y se arma con lo que ella elija.

export function Mistletoe({ className }: { className?: string }) {
  const leaf = "M0 0 C10 -6 30 -8 46 -2 C34 6 14 8 0 0Z";
  return (
    <svg className={className} viewBox="0 0 200 230" aria-hidden="true">
      <line x1="100" y1="0" x2="100" y2="92" stroke="var(--gold)" strokeWidth="2" />
      <g transform="translate(100 98)">
        {/* hojas */}
        {[
          [168, 0, "var(--green)"], [12, 0, "var(--green)"], [145, 4, "var(--green-2)"], [35, 4, "var(--green-2)"],
          [122, 10, "var(--green)"], [58, 10, "var(--green)"], [100, 14, "var(--green-2)"], [80, 14, "var(--green-2)"],
        ].map(([rot, dy, fill], i) => (
          <path key={i} d={leaf} transform={`translate(0 ${14 + Number(dy)}) rotate(${rot}) scale(1.4)`} fill={String(fill)} />
        ))}
        {/* bayas blancas */}
        {[[-12, 22], [0, 30], [12, 22], [-6, 12], [7, 13]].map(([x, y], i) => (
          <g key={`b${i}`}>
            <circle cx={x} cy={y} r="6.5" fill="#fffdf7" stroke="#e6dccb" strokeWidth="1" />
            <circle cx={x - 2} cy={y - 2} r="1.8" fill="#fff" />
          </g>
        ))}
        {/* lazo */}
        <path d="M0 0 C-22 -22 -40 -10 -30 4 C-24 12 -10 6 0 0Z" fill="var(--red)" />
        <path d="M0 0 C22 -22 40 -10 30 4 C24 12 10 6 0 0Z" fill="var(--red-2)" />
        <path d="M-2 2 L-16 34 L-8 30 L-4 38 Z" fill="var(--red)" />
        <path d="M2 2 L16 34 L8 30 L4 38 Z" fill="var(--red-2)" />
        <circle r="6" fill="var(--red-2)" />
      </g>
    </svg>
  );
}

const HOLLY_LEAF =
  "M0 0 C6 -6 10 -4 14 -10 C16 -4 22 -4 26 -8 C26 -2 32 0 36 -2 C34 4 38 8 44 8 C38 12 34 14 30 12 C30 18 26 20 22 18 C20 22 14 24 10 20 C8 24 2 24 0 20 C2 14 -2 6 0 0Z";

export function Holly({ className, flip = false }: { className?: string; flip?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 140 110" aria-hidden="true" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <g transform="translate(70 56)">
        <path d={HOLLY_LEAF} transform="rotate(-160) scale(1.25)" fill="var(--green)" />
        <path d="M0 0 L-50 -16" stroke="var(--green-3)" strokeWidth="1.4" opacity=".55" />
        <path d={HOLLY_LEAF} transform="rotate(-20) scale(1.25)" fill="var(--green-2)" />
        <path d="M0 0 L50 -16" stroke="var(--green-3)" strokeWidth="1.4" opacity=".55" />
        <path d={HOLLY_LEAF} transform="rotate(95) scale(1.05)" fill="var(--green-2)" />
        {[[-8, 4], [8, 4], [0, -8]].map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="9" fill={i === 2 ? "var(--red-2)" : "var(--red)"} />
            <circle cx={x - 3} cy={y - 3} r="2.6" fill="#fff" opacity=".75" />
          </g>
        ))}
      </g>
    </svg>
  );
}

export function Tree({ className, lights = true }: { className?: string; lights?: boolean }) {
  const ornaments: [number, number, string][] = [
    [100, 92, "var(--red)"], [78, 118, "var(--gold)"], [122, 124, "var(--red)"], [92, 150, "#fff"],
    [60, 168, "var(--red)"], [132, 162, "var(--gold)"], [104, 186, "var(--red)"], [46, 206, "var(--gold)"],
    [150, 204, "#fff"], [80, 214, "var(--red)"], [126, 222, "var(--red)"],
  ];
  return (
    <svg className={className} viewBox="0 0 200 270" aria-hidden="true">
      <ellipse cx="100" cy="258" rx="70" ry="8" fill="var(--shadow)" />
      <rect x="88" y="226" width="24" height="30" rx="3" fill="#7a4a2a" />
      <rect x="88" y="226" width="9" height="30" fill="#8f5a35" />
      <path d="M100 40 C92 62 74 80 58 96 C72 96 80 94 84 92 C72 112 52 128 36 140 C56 142 68 138 74 134 C60 158 38 176 22 190 C44 194 62 190 72 184 C62 204 40 220 24 230 L176 230 C160 220 138 204 128 184 C138 190 156 194 178 190 C162 176 140 158 126 134 C132 138 144 142 164 140 C148 128 128 112 116 92 C120 94 128 96 142 96 C126 80 108 62 100 40Z" fill="var(--green)" />
      <path d="M100 40 C108 62 126 80 142 96 C128 96 120 94 116 92 C128 112 148 128 164 140 C144 142 132 138 126 134 C140 158 162 176 178 190 C156 194 138 190 128 184 C138 204 160 220 176 230 L100 230Z" fill="var(--green-2)" />
      {/* guirnalda */}
      <path d="M70 108 Q100 126 128 104 M54 152 Q100 176 146 148 M40 200 Q100 228 160 196" fill="none" stroke="var(--gold)" strokeWidth="2" strokeDasharray="1 5" strokeLinecap="round" />
      {ornaments.map(([x, y, c], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="6.5" fill={c} stroke={c === "#fff" ? "#e4dccd" : "none"} />
          <circle cx={x - 2} cy={y - 2} r="1.8" fill="#fff" opacity=".8" />
          {lights && <circle cx={x} cy={y} r="10" fill="var(--gold)" className="twinkle" style={{ animationDelay: `${(i * 0.37) % 2.4}s` }} />}
        </g>
      ))}
      {/* estrella */}
      <g transform="translate(100 34)">
        <path d="M0 -20 L5.9 -8.1 19 -6.2 9.5 3.1 11.8 16.2 0 10 -11.8 16.2 -9.5 3.1 -19 -6.2 -5.9 -8.1Z" fill="var(--gold)" />
        <path d="M0 -20 L5.9 -8.1 19 -6.2 9.5 3.1 11.8 16.2 0 10Z" fill="var(--gold-2)" />
      </g>
    </svg>
  );
}

// Mano de mujer (vista desde el dorso) que sujeta el borde derecho de la foto.
// El pulgar queda delante de la foto; los dedos se esconden detrás del borde (x = 84 en el viewBox).
export const HAND_VIEWBOX = { w: 320, h: 220, gripX: 84 };

export function Hand({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 320 220" aria-hidden="true">
      <defs>
        <linearGradient id="skin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6d3b8" />
          <stop offset="1" stopColor="#e7b391" />
        </linearGradient>
        <linearGradient id="skinThumb" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f8dac2" />
          <stop offset="1" stopColor="#e9b896" />
        </linearGradient>
        <linearGradient id="nail" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e0384f" />
          <stop offset="1" stopColor="#a50d24" />
        </linearGradient>
      </defs>
      {/* sombra del pulgar sobre la foto */}
      <path d="M34 156 C50 162 90 160 126 166 L128 172 C96 170 56 172 36 166Z" fill="#000" opacity=".12" />
      {/* dorso de la mano */}
      <path d="M244 66 C214 58 168 56 124 62 C104 64 90 72 86 86 L86 156 C96 168 124 176 162 174 C200 172 226 168 246 160Z" fill="url(#skin)" />
      {/* dedos doblados por detrás del borde (nudillos) */}
      {[64, 88, 112, 136].map((y, i) => (
        <g key={i}>
          <path d={`M86 ${y + 4} C86 ${y - 2} 92 ${y - 4} 104 ${y - 3} L${136 - i * 2} ${y - 1} C${142 - i * 2} ${y + 2} ${142 - i * 2} ${y + 18} ${136 - i * 2} ${y + 21} L104 ${y + 22} C92 ${y + 22} 86 ${y + 18} 86 ${y + 12}Z`} fill="url(#skin)" />
          <path d={`M104 ${y + 22} L${136 - i * 2} ${y + 21}`} stroke="#c98d6b" strokeWidth="1.2" opacity=".55" />
          <ellipse cx={128 - i * 2} cy={y + 9} rx="3.2" ry="5" fill="#fff" opacity=".22" />
        </g>
      ))}
      {/* tendones y luz del dorso */}
      <path d="M150 80 C180 82 206 84 236 82" stroke="#d9a17f" strokeWidth="1.3" fill="none" opacity=".5" />
      <path d="M150 104 C182 104 210 106 238 108" stroke="#d9a17f" strokeWidth="1.3" fill="none" opacity=".45" />
      <path d="M160 74 C190 70 214 70 236 74" stroke="#fff" strokeWidth="5" fill="none" opacity=".18" strokeLinecap="round" />
      {/* pulgar delante de la foto */}
      <path d="M150 150 C126 140 96 134 64 134 C46 134 34 140 33 150 C33 160 46 164 64 163 C92 161 118 164 144 172Z" fill="url(#skinThumb)" />
      <path d="M64 136 C52 136 44 140 42 146" stroke="#fff" strokeWidth="3" opacity=".35" fill="none" strokeLinecap="round" />
      <path d="M96 150 C104 152 112 152 118 150" stroke="#c98d6b" strokeWidth="1.1" fill="none" opacity=".6" />
      {/* uña roja */}
      <path d="M36 142 C40 137 52 137 58 140 C60 146 58 154 54 157 C46 158 38 156 35 151 C34 148 34 145 36 142Z" fill="url(#nail)" />
      <path d="M40 143 C44 140 50 140 53 142" stroke="#fff" strokeWidth="1.6" opacity=".6" fill="none" strokeLinecap="round" />
      {/* puño de suéter navideño */}
      <path d="M232 52 C222 84 222 148 234 182 L320 196 L320 40Z" fill="var(--red)" />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M${244 + i * 9} ${50 - i * 1} C${240 + i * 9} ${90} ${240 + i * 9} ${140} ${246 + i * 9} ${184 + i}`} stroke="#000" strokeWidth="1" opacity=".12" fill="none" />
      ))}
      <path d="M262 56 C254 88 254 146 264 182" stroke="#fff" strokeWidth="11" fill="none" opacity=".95" />
      {[80, 104, 128, 152].map((y) => (
        <path key={y} d={`M259 ${y} l4 -5 l4 5 l-4 5z`} fill="var(--red)" />
      ))}
    </svg>
  );
}

export type Motif = "star" | "snow" | "ornament" | "holly" | "gift" | "bell" | "tree" | "candy" | "heart";

export function MotifIcon({ m, className }: { m: Motif; className?: string }) {
  const c = "currentColor";
  switch (m) {
    case "star":
      return (
        <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
          <path d="M20 2 L24 15 38 16 27 24 31 38 20 30 9 38 13 24 2 16 16 15Z" fill={c} />
        </svg>
      );
    case "snow":
      return (
        <svg className={className} viewBox="0 0 40 40" aria-hidden="true" stroke={c} strokeWidth="2.4" strokeLinecap="round" fill="none">
          {[0, 60, 120].map((r) => (
            <g key={r} transform={`rotate(${r} 20 20)`}>
              <path d="M20 3 V37 M14 8 L20 13 26 8 M14 32 L20 27 26 32" />
            </g>
          ))}
        </svg>
      );
    case "ornament":
      return (
        <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
          <rect x="16" y="3" width="8" height="6" rx="1.5" fill={c} opacity=".8" />
          <circle cx="20" cy="24" r="14" fill={c} />
          <path d="M8 20 Q20 26 32 20" stroke="var(--tile-bg)" strokeWidth="2" fill="none" opacity=".6" />
        </svg>
      );
    case "holly":
      return (
        <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
          <path d="M20 22 C12 14 4 18 2 10 C8 10 8 4 14 6 C14 0 20 4 20 0 C22 8 26 14 20 22Z" fill={c} opacity=".9" />
          <path d="M20 22 C28 14 36 18 38 10 C32 10 32 4 26 6 C26 0 20 4 20 0" fill={c} opacity=".7" />
          <circle cx="16" cy="26" r="5" fill={c} /><circle cx="24" cy="26" r="5" fill={c} /><circle cx="20" cy="33" r="5" fill={c} />
        </svg>
      );
    case "gift":
      return (
        <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
          <rect x="5" y="16" width="30" height="21" rx="2" fill={c} />
          <rect x="3" y="11" width="34" height="7" rx="2" fill={c} opacity=".85" />
          <rect x="18" y="11" width="4" height="26" fill="var(--tile-bg)" opacity=".7" />
          <path d="M20 11 C14 2 6 6 12 11Z M20 11 C26 2 34 6 28 11Z" fill={c} />
        </svg>
      );
    case "bell":
      return (
        <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
          <path d="M20 4 C11 4 9 13 9 20 C9 26 6 29 4 31 H36 C34 29 31 26 31 20 C31 13 29 4 20 4Z" fill={c} />
          <circle cx="20" cy="34" r="4" fill={c} />
        </svg>
      );
    case "tree":
      return (
        <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
          <path d="M20 2 L30 14 H25 L33 24 H27 L36 34 H4 L13 24 H7 L15 14 H10Z" fill={c} />
          <rect x="17" y="34" width="6" height="5" fill={c} opacity=".8" />
        </svg>
      );
    case "heart":
      return (
        <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
          <path d="M20 36 C6 26 2 18 2 12 C2 6 7 2 12 2 C16 2 19 5 20 8 C21 5 24 2 28 2 C33 2 38 6 38 12 C38 18 34 26 20 36Z" fill={c} />
        </svg>
      );
    case "candy":
      return (
        <svg className={className} viewBox="0 0 40 40" aria-hidden="true" fill="none" strokeLinecap="round">
          <path d="M14 38 V14 C14 6 26 6 26 14" stroke={c} strokeWidth="7" />
          <path d="M14 38 V14 C14 6 26 6 26 14" stroke="var(--tile-bg)" strokeWidth="7" strokeDasharray="3 5" opacity=".6" />
        </svg>
      );
  }
}
