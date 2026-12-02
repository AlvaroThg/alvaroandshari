// Los 25 regalos de la escena 3D: forma, tamaño, papel y posición.
// Se generan con una semilla fija para que cada regalo esté siempre en el mismo sitio.

export type Paper = "rayas" | "lunares" | "cuadros" | "estrellas" | "liso";
export type GiftShape = "caja" | "alta" | "plana" | "redonda";

export type GiftSpec = {
  day: number;
  shape: GiftShape;
  w: number; // ancho (x)
  h: number; // alto (y)
  d: number; // fondo (z)
  paper: Paper;
  bg: string;
  fg: string;
  ribbon: string;
  x: number;
  z: number;
  rot: number;
};

const RED = "#c8102e", GREEN = "#1f7a4a", WHITE = "#fbf8f2", GOLD = "#e0b13f", WINE = "#8e0f1f";
const COMBOS: [string, string, string][] = [
  [RED, WHITE, GOLD],
  [GREEN, WHITE, RED],
  [WHITE, RED, GREEN],
  [GOLD, WHITE, RED],
  [WINE, GOLD, WHITE],
  [WHITE, GREEN, RED],
  [GREEN, GOLD, WHITE],
  [RED, GOLD, GREEN],
];
const PAPERS: Paper[] = ["rayas", "lunares", "cuadros", "estrellas", "liso"];
const SHAPES: GiftShape[] = ["caja", "alta", "plana", "redonda", "caja", "plana"];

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

function buildGifts(): GiftSpec[] {
  const r = rng(2026);
  const placed: { x: number; z: number; rad: number }[] = [];
  const gifts: GiftSpec[] = [];
  // El orden de colocación se mezcla para que los números no queden seguidos.
  const order = Array.from({ length: 25 }, (_, i) => i + 1).sort(() => r() - 0.5);
  for (const day of order) {
    const big = day === 25;
    let shape = SHAPES[Math.floor(r() * SHAPES.length)];
    let w = 0.3 + r() * 0.3, h = 0.24 + r() * 0.26, d = 0.3 + r() * 0.26;
    if (shape === "alta") { w = 0.26 + r() * 0.12; d = w; h = 0.52 + r() * 0.22; }
    if (shape === "plana") { w = 0.48 + r() * 0.22; d = 0.38 + r() * 0.2; h = 0.14 + r() * 0.08; }
    if (shape === "redonda") { w = d = 0.3 + r() * 0.2; h = 0.24 + r() * 0.18; }
    if (big) { shape = "caja"; w = 0.78; h = 0.62; d = 0.7; }
    const [bg, fg, ribbon] = big ? [RED, GOLD, GOLD] : COMBOS[Math.floor(r() * COMBOS.length)];
    const paper = big ? "estrellas" : PAPERS[Math.floor(r() * PAPERS.length)];
    const rad = Math.max(w, d) * 0.72;

    // Buscar un sitio libre alrededor del árbol, siempre fuera de las ramas (r ≥ 1.7) para que se vean y se puedan tocar.
    let x = 0, z = 0, ok = false;
    for (let tries = 0; tries < 600 && !ok; tries++) {
      const dist = 1.7 + rad + r() * (1.15 + tries * 0.004); // si no cabe, el anillo crece poco a poco
      const a = r() * Math.PI * 2;
      x = Math.cos(a) * dist;
      z = Math.sin(a) * dist;
      ok = placed.every((p) => Math.hypot(p.x - x, p.z - z) > p.rad + rad + 0.04);
    }
    placed.push({ x, z, rad });
    gifts.push({ day, shape, w, h, d, paper, bg, fg, ribbon, x, z, rot: (r() - 0.5) * 1.2 });
  }
  return gifts.sort((a, b) => a.day - b.day);
}

export const GIFTS = buildGifts();
