import sharp from "sharp";

// Quita un fondo claro y uniforme (blanco o gris) de una foto de mano y la deja en PNG con transparencia.
// Solo borra el fondo conectado con los bordes de la imagen, así no agujerea uñas o brillos de la piel.
export async function removeLightBackground(input: Buffer, opts: { flip?: boolean; maxSide?: number } = {}) {
  let img = sharp(input).rotate();
  if (opts.flip) img = img.flop();
  const { data, info } = await img.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const at = (x: number, y: number) => (y * W + x) * 3;

  // color de fondo: promedio de las esquinas
  const samples: number[][] = [];
  for (const [x, y] of [[2, 2], [W - 3, 2], [2, H - 3], [W - 3, H - 3], [Math.floor(W / 2), 2]]) {
    const i = at(x, y);
    samples.push([data[i], data[i + 1], data[i + 2]]);
  }
  const bg = [0, 1, 2].map((c) => samples.reduce((s, p) => s + p[c], 0) / samples.length);
  const dist = (i: number) => Math.max(Math.abs(data[i] - bg[0]), Math.abs(data[i + 1] - bg[1]), Math.abs(data[i + 2] - bg[2]));

  const LOW = 20, HIGH = 46;
  const isBg = new Uint8Array(W * H);
  const queue: number[] = [];
  const push = (x: number, y: number) => {
    const p = y * W + x;
    if (isBg[p] || dist(p * 3) >= LOW) return;
    isBg[p] = 1;
    queue.push(p);
  };
  for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
  for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
  while (queue.length) {
    const p = queue.pop()!;
    const x = p % W, y = (p / W) | 0;
    if (x > 0) push(x - 1, y);
    if (x < W - 1) push(x + 1, y);
    if (y > 0) push(x, y - 1);
    if (y < H - 1) push(x, y + 1);
  }

  const out = Buffer.alloc(W * H * 4);
  for (let p = 0; p < W * H; p++) {
    const i = p * 3, o = p * 4;
    out[o] = data[i];
    out[o + 1] = data[i + 1];
    out[o + 2] = data[i + 2];
    // fondo conectado al borde, o huecos cerrados (entre dedos) casi idénticos al fondo
    if (isBg[p] || dist(i) < 9) { out[o + 3] = 0; continue; }
    // borde suave: píxeles junto al fondo con color parecido al fondo
    const x = p % W, y = (p / W) | 0;
    const nearBg = (x > 0 && isBg[p - 1]) || (x < W - 1 && isBg[p + 1]) || (y > 0 && isBg[p - W]) || (y < H - 1 && isBg[p + W]);
    const d = dist(i);
    out[o + 3] = nearBg && d < HIGH ? Math.round(((d - LOW) / (HIGH - LOW)) * 255) : 255;
  }

  return sharp(out, { raw: { width: W, height: H, channels: 4 } })
    .trim({ threshold: 1 })
    .resize({ width: opts.maxSide ?? 1000, height: opts.maxSide ?? 1000, fit: "inside", withoutEnlargement: true })
    .png({ compressionLevel: 9 })
    .toBuffer({ resolveWithObject: true });
}
