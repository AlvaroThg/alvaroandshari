// Mano que gira la foto. Es una imagen PNG con fondo transparente.
// gx, gy: punto de agarre dentro de la imagen (0..1), que se coloca sobre el borde derecho de la foto.
// h: alto de la imagen respecto al alto de la tarjeta. aspect: ancho / alto de la imagen.
export type HandConfig = { src: string; gx: number; gy: number; h: number; aspect: number };

export const HAND_PRESETS: Record<string, HandConfig & { label: string }> = {
  "mano-1": { label: "Mano 1 (dedos curvados)", src: "/hands/mano-1.png", gx: 0.12, gy: 0.3, h: 1.05, aspect: 288 / 617 },
  "mano-2": { label: "Mano 2 (pellizco)", src: "/hands/mano-2.png", gx: 0.07, gy: 0.17, h: 0.78, aspect: 238 / 328 },
};

export const DEFAULT_HAND: HandConfig = HAND_PRESETS["mano-1"];

export function parseHand(v: unknown): HandConfig | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const num = (x: unknown, a: number, b: number) => (typeof x === "number" && Number.isFinite(x) && x >= a && x <= b ? x : null);
  const gx = num(o.gx, 0, 1), gy = num(o.gy, 0, 1), h = num(o.h, 0.3, 2.5), aspect = num(o.aspect, 0.1, 5);
  if (typeof o.src !== "string" || gx === null || gy === null || h === null || aspect === null) return null;
  if (!o.src.startsWith("/hands/") && !o.src.startsWith("/api/hand/image")) return null;
  return { src: o.src, gx, gy, h, aspect };
}
