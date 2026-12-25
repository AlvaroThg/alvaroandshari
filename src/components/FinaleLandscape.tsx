"use client";
import { useEffect, useId, useMemo, useState, type Ref } from "react";

// Suelo del gran final: dos filas de colinas con pinos y, en el centro, dos personas viendo los fuegos.
// Las colinas son funciones de x (en píxeles de la pantalla), así que cada pino se planta exactamente a la
// altura que tiene la colina en ese punto, sea cual sea el ancho de la pantalla.

type Land = { w: number; s: number; h: number };

// s: escala del paisaje. 1 en un celular; crece en pantallas grandes y se achica si hay poco alto.
export function useLand(): Land {
  const read = () => {
    const w = window.innerWidth, vh = window.innerHeight;
    const s = Math.max(0.55, Math.min(1.6, w / 390, vh / 620));
    return { w, s, h: Math.round(200 * s) };
  };
  const [land, setLand] = useState<Land>(read);
  useEffect(() => {
    const on = () => setLand(read());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return land;
}

// Alto (desde abajo) hasta donde llegan las cabezas: lo que se escriba sobre el paisaje va más arriba.
export const landTop = (l: Land) => (KNOLL + COUPLE * 100) * l.s;

const KNOLL = 66; // altura de la loma donde están parados
const COUPLE = 0.74; // tamaño: 100 unidades del dibujo × 0,74 × s píxeles

function seeded(seed: number) {
  let v = seed;
  return () => { v = (v * 16807) % 2147483647; return (v - 1) / 2147483646; };
}

function build({ w, s, h }: Land) {
  const mid = w / 2;
  const near = (x: number, r: number, p: number) => Math.exp(-Math.pow(Math.abs(x - mid) / (r * s), p));
  // Altura de cada colina. Al centro, la de atrás baja y la de adelante hace una loma plana.
  const back = (x: number) => s * (84 + 13 * Math.sin(x / (92 * s) + 0.8) + 7 * Math.sin(x / (39 * s) + 2) - 34 * near(x, 105, 2));
  const front = (x: number) => s * (36 + 9 * Math.sin(x / (104 * s) + 2.4) * (1 - near(x, 95, 2)) + (KNOLL - 36) * near(x, 78, 4));

  const ridge = (f: (x: number) => number) => {
    let d = "";
    for (let x = -20; x <= w + 20 + 6; x += 6) d += `${d ? "L" : "M"}${x} ${(h - f(x)).toFixed(1)}`;
    return d;
  };
  const ground = (d: string) => `${d}V${h + 30}H-20Z`;

  // Un pino con tronco. `x` es el centro; la base se hunde un poco en el punto más bajo que toca el tronco.
  const pine = (f: (x: number) => number, x: number, k: number) => {
    const t = 1.7 * k, y = h - Math.min(f(x - t), f(x), f(x + t)) + 2.5 * k;
    const p = (dx: number, dy: number) => `${(x + dx * k).toFixed(1)} ${(y - dy * k).toFixed(1)}`;
    return `M${p(0, 40)}L${p(6.4, 28)}L${p(3.4, 28)}L${p(9.4, 18)}L${p(5.6, 18)}L${p(12, 7)}L${p(1.7, 7)}L${p(1.7, -1)}L${p(-1.7, -1)}L${p(-1.7, 7)}L${p(-12, 7)}L${p(-5.6, 18)}L${p(-9.4, 18)}L${p(-3.4, 28)}L${p(-6.4, 28)}Z`;
  };
  const row = (f: (x: number) => number, seed: number, gap: [number, number], size: [number, number], clear: number) => {
    const rnd = seeded(seed), out: string[] = [];
    for (let x = -10 * s; x < w + 20 * s; x += s * (gap[0] + rnd() * (gap[1] - gap[0]))) {
      const k = s * (size[0] + rnd() * (size[1] - size[0]));
      if (Math.abs(x - mid) > clear * s) out.push(pine(f, x, k)); // el centro queda libre para que se vean ellos
    }
    return out.join("");
  };

  const rb = ridge(back), rf = ridge(front);
  return {
    far: row(back, 41, [15, 58], [0.45, 0.8], 58), backRidge: rb, backHill: ground(rb),
    close: row(front, 97, [34, 112], [0.85, 1.35], 74), frontRidge: rf, frontHill: ground(rf),
    couple: `translate(${(mid + 3 * s).toFixed(1)} ${(h - front(mid) + 0.5).toFixed(1)}) scale(${(COUPLE * s).toFixed(3)})`,
  };
}

// La pareja, de espaldas y abrazada: él a la izquierda, ella con la cabeza en su hombro. 100 unidades de alto, pies en y = 0.
const FIGURES = [
  "M-17.6 -92C-18.2 -98.2 -15.4 -100.6 -11.8 -100.5C-8.2 -100.6 -5.8 -98 -6.3 -92C-5.4 -92.2 -5.3 -90 -6.6 -89.3C-7 -87 -8.2 -85.6 -9 -85L-8.8 -81L-15.2 -81L-15 -85C-15.8 -85.6 -17 -87 -17.4 -89.3C-18.7 -90 -18.5 -92.2 -17.6 -92Z",
  "M-15.4 -84C-15.4 -82.4 -16.6 -81.6 -18.4 -80.8C-21.4 -79.6 -24 -79 -25.2 -75.4C-26.4 -71.4 -26.8 -66 -27.4 -61C-28 -56 -28.8 -51 -28 -47.2C-27.5 -45.1 -25.2 -45.1 -24.7 -47C-23.9 -50 -23.3 -56 -22.5 -61.5L-22.6 -44L-21.6 -22L-21 -3.6C-22.2 -2.2 -22.8 -0.6 -22.4 1L-14.6 1L-13.8 -20L-12.1 -41L-10.4 -20L-9.4 1L-1.8 1C-1.4 -0.6 -2.2 -2.2 -3.4 -3.6L-2.6 -22L-1.4 -44L-1 -60L2.6 -73.6C1.6 -78.6 -3 -79.6 -5.8 -80.8C-7.6 -81.6 -8.6 -82.4 -8.6 -84Z",
  "M-1.2 -80.6C-2.4 -86.6 0.4 -90 4.6 -90.4C9 -90.7 11.8 -87.6 12.2 -83C12.5 -78.4 15.6 -75 16 -69.6C16.3 -65 14.8 -61.6 12.8 -59.4C12.2 -61 11.2 -59.4 9.8 -57.8C8.8 -59.6 7.4 -58.6 6 -58.2C3.6 -60 2 -63 1.8 -68C1.4 -72.4 -0.4 -76.4 -1.2 -80.6Z",
  "M4 -74.4C1.4 -72 0.8 -68 1.2 -62L2.2 -54.6C1 -47 -0.6 -39 -1.8 -31.4C4 -29.8 13.6 -29.8 19.6 -31.4C18.4 -39 16.8 -47 15.6 -54.6L15.9 -61C16.7 -56 17.6 -51.6 18.4 -47.2C18.8 -45.1 21.1 -45.3 21.3 -47.4C21.6 -52 20.8 -58 19.8 -64C19 -69.2 17.6 -73 13.4 -74.6Z",
  "M3 -32L4 -14L3.3 -3.2C2.4 -2 2.2 -0.4 2.4 1L8.3 1L8.9 -31Z",
  "M9.3 -31L9.9 1L15.8 1C16 -0.4 15.8 -2 14.9 -3.2L14.2 -14L15.2 -32Z",
  "M14.6 -65.4C16.6 -66 18.4 -65 18.7 -63.4C18.9 -61.8 17.2 -60.8 15.2 -61Z",
];
// La bufanda ondea entre estas tres formas (mismos puntos, para que una se convierta en la otra).
const SCARF = [
  "M12 -75.4C16 -77.6 19 -73.6 23 -75.6C26 -77 28.4 -76.6 30.6 -78C30.2 -75.6 31 -74 29.6 -72.6C26.6 -71.4 24.6 -73 21.8 -71.6C18.4 -70 15.6 -71.6 12.6 -71.4Z",
  "M12 -75.4C15.6 -74.6 19 -77.8 23 -77.2C26 -76.6 28 -74.4 31 -74.8C30.8 -72.4 31.2 -71 29.8 -69.8C26.8 -69.8 24.8 -72.6 21.8 -73C18.4 -73.2 15.6 -70.4 12.6 -71.4Z",
  "M12 -75.4C16 -76.4 18.6 -75 22.6 -74.2C25.6 -73.6 28 -75.4 30.4 -74.6C29.8 -72.4 30.4 -70.6 28.8 -69.4C26 -69.6 24.2 -69.4 21.4 -70C18.2 -70.8 15.6 -71.2 12.6 -71.4Z",
];

export function FinaleLandscape({ land, lit, still }: { land: Land; lit: Ref<SVGSVGElement>; still: boolean }) {
  const id = useId();
  const g = useMemo(() => build(land), [land]);
  const box = { width: land.w, height: land.h, viewBox: `0 0 ${land.w} ${land.h}` };
  const figures = FIGURES.map((d) => <path key={d} d={d} />);
  return (
    <>
      <svg className="gf-land" {...box} aria-hidden="true">
        <path d={g.far} fill="#150d28" />
        <path d={g.backHill} fill="#1a1230" />
        <path d={g.close} fill="#090612" />
        <path d={g.frontHill} fill="#0d0819" />
        <g transform={g.couple}>
          <path d={SCARF[0]} fill="#a5183f">
            {!still && <animate attributeName="d" dur="2.6s" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.35;0.7;1" keySplines=".4 0 .6 1;.4 0 .6 1;.4 0 .6 1" values={[...SCARF, SCARF[0]].join(";")} />}
          </path>
          <g fill="#05030b">{figures}</g>
        </g>
      </svg>
      {/* La luz de los fuegos sobre los bordes: capa aparte cuya opacidad sube con cada estallido */}
      <svg className="gf-land gf-lit" ref={lit} {...box} aria-hidden="true">
        <defs>
          <mask id={id} maskUnits="userSpaceOnUse" x="-40" y="-110" width="90" height="120">
            <g fill="#fff">{figures}</g>
            <g fill="#000" transform="translate(0 1)">{figures}</g>
          </mask>
          {/* la colina de atrás no brilla donde la tapan los pinos y la colina de adelante */}
          <mask id={`${id}b`} maskUnits="userSpaceOnUse" x="-20" y="-60" width={land.w + 40} height={land.h + 90}>
            <rect x="-20" y="-60" width={land.w + 40} height={land.h + 90} fill="#fff" />
            <path d={g.close + g.frontHill} fill="#000" />
          </mask>
        </defs>
        <g mask={`url(#${id}b)`}><path d={g.backRidge} fill="none" stroke="#ff9fb0" strokeOpacity=".35" strokeWidth="1.2" /></g>
        <path d={g.frontRidge} fill="none" stroke="#ffc9a0" strokeOpacity=".6" strokeWidth="1.3" />
        <g transform={g.couple}><rect x="-40" y="-110" width="90" height="120" fill="#ffd9ae" mask={`url(#${id})`} /></g>
      </svg>
    </>
  );
}
