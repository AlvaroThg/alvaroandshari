// La carta del día 25 en PDF: un collage con sus fotos alrededor, y al centro «Feliz Navidad» y la carta.
// Se dibuja en el navegador (A4 a 10 px/mm ≈ 254 ppp) y se guarda como un PDF de imágenes, sin librerías.
// Va en el navegador y no en el servidor porque así los emojis de la carta salen igual que en la pantalla.

export type LetterPdfInput = {
  photos: string[]; // URLs en orden de día
  body: string;
  signature: string;
  footer: string;
  scriptFont: string;
  serifFont: string;
};
export type LetterPdf = { blob: Blob; preview: string; pages: number; missing: number };

const W = 210, H = 297, PX = 10; // mm y píxeles por mm
const EDGE = 6, GAP = 3; // margen de la hoja y separación entre fotos
const MIN_CARD_W = 106, MIN_CARD_H = 172; // la carta siempre conserva al menos este espacio
// Grosor máximo de las tiras de fotos: aun con tiras en los cuatro lados, la carta conserva su espacio mínimo.
const MAX_ROW = (H - 2 * EDGE - 2 * GAP - MIN_CARD_H) / 2, MAX_COL = (W - 2 * EDGE - 2 * GAP - MIN_CARD_W) / 2;
const RED = "#c8102e", GOLD = "#e0b752", CREAM = "#fffdf7", INK = "#2a1b18", GREEN = "#1f6b45";

type Box = { x: number; y: number; w: number; h: number };
type G = CanvasRenderingContext2D;

// ---------- Reparto de las fotos alrededor de la carta ----------
// Cada tira (arriba, derecha, abajo, izquierda) conserva la proporción real de cada foto: no se recorta ninguna.
function strip(aspects: number[], length: number, cap: number, vertical: boolean) {
  if (!aspects.length) return { thick: 0, sizes: [] as number[], space: 0 };
  const rel = aspects.map((a) => (vertical ? 1 / a : a));
  const total = rel.reduce((s, v) => s + v, 0);
  const thick = Math.min(cap, (length - GAP * (aspects.length - 1)) / total);
  const sizes = rel.map((v) => v * thick);
  // lo que sobra se reparte en partes iguales entre las fotos
  const space = (length - sizes.reduce((s, v) => s + v, 0)) / (aspects.length + 1);
  return { thick, sizes, space };
}

export function arrange(aspects: number[]): { boxes: Box[]; card: Box } {
  const n = aspects.length, iw = W - 2 * EDGE, ih = H - 2 * EDGE;
  let best: { score: number; boxes: Box[]; card: Box } | null = null;
  for (let t = 0; t <= n; t++) for (let b = Math.max(0, t - 1); b <= Math.min(n - t, t + 1); b++) {
    const rest = n - t - b;
    for (const r of new Set([Math.floor(rest / 2), Math.ceil(rest / 2)])) {
      const l = rest - r;
      // en el sentido del reloj: arriba →, derecha ↓, abajo ←, izquierda ↑
      const T = aspects.slice(0, t), R = aspects.slice(t, t + r), Bo = aspects.slice(t + r, t + r + b), L = aspects.slice(t + r + b);
      const top = strip(T, iw, MAX_ROW, false), bot = strip(Bo, iw, MAX_ROW, false);
      const y0 = EDGE + (t ? top.thick + GAP : 0), y1 = H - EDGE - (b ? bot.thick + GAP : 0), ch = y1 - y0;
      const right = strip(R, ch, MAX_COL, true), left = strip(L, ch, MAX_COL, true);
      const x0 = EDGE + (l ? left.thick + GAP : 0), x1 = W - EDGE - (r ? right.thick + GAP : 0), cw = x1 - x0;
      if (cw < MIN_CARD_W - 0.01 || ch < MIN_CARD_H - 0.01) continue;
      const boxes: Box[] = [];
      let p = EDGE + top.space;
      T.forEach((_, i) => { boxes.push({ x: p, y: EDGE, w: top.sizes[i], h: top.thick }); p += top.sizes[i] + top.space; });
      p = y0 + right.space;
      R.forEach((_, i) => { boxes.push({ x: W - EDGE - right.thick, y: p, w: right.thick, h: right.sizes[i] }); p += right.sizes[i] + right.space; });
      p = W - EDGE - bot.space;
      Bo.forEach((_, i) => { p -= bot.sizes[i]; boxes.push({ x: p, y: H - EDGE - bot.thick, w: bot.sizes[i], h: bot.thick }); p -= bot.space; });
      p = y1 - left.space;
      L.forEach((_, i) => { p -= left.sizes[i]; boxes.push({ x: EDGE, y: p, w: left.thick, h: left.sizes[i] }); p -= left.space; });
      // preferimos fotos grandes y de tamaño parecido, y tiras sin huecos
      const areas = boxes.map((q) => q.w * q.h);
      const mean = areas.reduce((s, v) => s + v, 0) / (n || 1), min = Math.min(...areas, Infinity);
      const holes = [top, bot, right, left].reduce((s, q) => s + Math.max(0, q.space - GAP) * q.sizes.length, 0);
      const score = n ? mean + min * 2 - holes * 12 : 0;
      if (!best || score > best.score) best = { score, boxes, card: { x: x0, y: y0, w: cw, h: ch } };
    }
  }
  return best ?? { boxes: [], card: { x: EDGE, y: EDGE, w: iw, h: ih } };
}

// ---------- Dibujo ----------
const load = (src: string) => new Promise<HTMLImageElement | null>((ok) => {
  const im = new Image();
  im.decoding = "async";
  im.onload = () => ok(im.naturalWidth ? im : null);
  im.onerror = () => ok(null);
  im.src = src;
});

function seeded(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

function round(g: G, b: Box, r: number) {
  g.beginPath();
  g.moveTo(b.x + r, b.y);
  g.arcTo(b.x + b.w, b.y, b.x + b.w, b.y + b.h, r);
  g.arcTo(b.x + b.w, b.y + b.h, b.x, b.y + b.h, r);
  g.arcTo(b.x, b.y + b.h, b.x, b.y, r);
  g.arcTo(b.x, b.y, b.x + b.w, b.y, r);
  g.closePath();
}

function flake(g: G, x: number, y: number, r: number, turn: number) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.lineWidth = r * 0.09;
  g.lineCap = "round";
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    g.rotate(Math.PI / 3);
    g.moveTo(0, 0); g.lineTo(0, -r);
    g.moveTo(0, -r * 0.62); g.lineTo(r * 0.24, -r * 0.86);
    g.moveTo(0, -r * 0.62); g.lineTo(-r * 0.24, -r * 0.86);
  }
  g.stroke();
  g.restore();
}

function background(g: G) {
  const gr = g.createRadialGradient(W / 2, H * 0.42, 20, W / 2, H * 0.5, H * 0.72);
  gr.addColorStop(0, "#c2142f");
  gr.addColorStop(1, "#6d0719");
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  const rnd = seeded(2512);
  g.strokeStyle = GOLD;
  g.fillStyle = "#ffe8a3";
  for (let i = 0; i < 46; i++) {
    g.globalAlpha = 0.14 + rnd() * 0.24;
    flake(g, rnd() * W, rnd() * H, 2.5 + rnd() * 6, rnd() * 3);
  }
  for (let i = 0; i < 190; i++) {
    g.globalAlpha = 0.2 + rnd() * 0.5;
    g.beginPath(); g.arc(rnd() * W, rnd() * H, 0.18 + rnd() * 0.42, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
}

// Ramita de acebo: dos hojas con puntas y tres frutitos.
function holly(g: G, x: number, y: number, s: number, turn: number) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(s, s);
  for (const side of [-1, 1]) {
    g.save();
    g.rotate(side * 0.72);
    g.beginPath();
    g.moveTo(0, 0);
    for (const m of [1, -1]) {
      const pts = m === 1 ? [[3, -3.4], [3.3, -7.2], [2.2, -11]] : [[-2.2, -11], [-3.3, -7.2], [-3, -3.4]];
      if (m === -1) g.quadraticCurveTo(0.4, -11.6, 0, -14.4), g.quadraticCurveTo(-0.4, -11.6, pts[0][0], pts[0][1]);
      for (const [px, py] of m === 1 ? pts : pts.slice(1)) g.quadraticCurveTo(m * 1.3, py + (m === 1 ? 1.4 : -1.4), px, py);
    }
    g.quadraticCurveTo(-1.3, -1.4, 0, 0);
    g.closePath();
    g.fillStyle = side < 0 ? GREEN : "#2b8557";
    g.fill();
    g.strokeStyle = "rgba(255,255,255,.45)";
    g.lineWidth = 0.35;
    g.beginPath(); g.moveTo(0, -1); g.lineTo(0, -12); g.stroke();
    g.restore();
  }
  for (const [bx, by] of [[0, 0.6], [-1.9, -1.2], [1.9, -1.2]]) {
    g.beginPath(); g.arc(bx, by, 1.55, 0, 7);
    g.fillStyle = RED; g.fill();
    g.beginPath(); g.arc(bx - 0.45, by - 0.5, 0.42, 0, 7);
    g.fillStyle = "rgba(255,255,255,.8)"; g.fill();
  }
  g.restore();
}

function shadow(g: G, on: boolean) {
  g.shadowColor = on ? "rgba(40,0,8,.5)" : "transparent";
  g.shadowBlur = on ? 2.4 * PX : 0;
  g.shadowOffsetY = on ? 0.9 * PX : 0;
}

function photo(g: G, im: HTMLImageElement, b: Box, turn: number) {
  const m = 1.3; // marco blanco
  g.save();
  g.translate(b.x + b.w / 2, b.y + b.h / 2);
  g.rotate(turn);
  shadow(g, true);
  g.fillStyle = "#fff";
  g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
  shadow(g, false);
  g.imageSmoothingQuality = "high";
  // El marco cambia un poquito la proporción: se ajusta recortando lo mínimo, centrado.
  const w = b.w - 2 * m, h = b.h - 2 * m, k = Math.max(w / im.naturalWidth, h / im.naturalHeight);
  const sw = w / k, sh = h / k;
  g.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, -w / 2, -h / 2, w, h);
  g.restore();
}

function card(g: G, b: Box) {
  g.save();
  shadow(g, true);
  g.fillStyle = CREAM;
  round(g, b, 3);
  g.fill();
  shadow(g, false);
  g.strokeStyle = GOLD;
  g.lineWidth = 0.7;
  round(g, { x: b.x + 2.2, y: b.y + 2.2, w: b.w - 4.4, h: b.h - 4.4 }, 2);
  g.stroke();
  g.lineWidth = 0.25;
  round(g, { x: b.x + 3.5, y: b.y + 3.5, w: b.w - 7, h: b.h - 7 }, 1.4);
  g.stroke();
  g.restore();
  holly(g, b.x + 8.5, b.y + 9, 0.8, 2.35);
  holly(g, b.x + b.w - 8.5, b.y + 9, 0.8, -2.35);
  holly(g, b.x + 8.5, b.y + b.h - 9, 0.8, 0.79);
  holly(g, b.x + b.w - 8.5, b.y + b.h - 9, 0.8, -0.79);
}

function divider(g: G, cx: number, y: number, half: number) {
  g.strokeStyle = GOLD;
  g.lineWidth = 0.4;
  g.beginPath();
  g.moveTo(cx - half, y); g.lineTo(cx - 4, y);
  g.moveTo(cx + 4, y); g.lineTo(cx + half, y);
  g.stroke();
  g.fillStyle = RED;
  g.beginPath();
  g.moveTo(cx, y + 1.9);
  g.bezierCurveTo(cx - 3.6, y - 0.6, cx - 1.8, y - 3, cx, y - 1.1);
  g.bezierCurveTo(cx + 1.8, y - 3, cx + 3.6, y - 0.6, cx, y + 1.9);
  g.fill();
}

// ---------- Texto ----------
type Line = { text: string; gap: boolean; hard?: boolean }; // gap: línea en blanco entre párrafos; hard: termina en un salto de línea escrito a propósito

function wrap(g: G, body: string, width: number): Line[] {
  const out: Line[] = [];
  body.replace(/\r/g, "").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).forEach((p, i) => {
    if (i) out.push({ text: "", gap: true });
    for (const raw of p.split("\n")) {
      let line = "";
      for (const word of raw.trim().split(/\s+/)) {
        const next = line ? `${line} ${word}` : word;
        if (g.measureText(next).width <= width) { line = next; continue; }
        if (line) out.push({ text: line, gap: false });
        line = word;
        // una «palabra» más ancha que el renglón (p. ej. muchos emojis seguidos) se parte
        while (g.measureText(line).width > width) {
          const chars = Array.from(line);
          let k = chars.length - 1;
          while (k > 1 && g.measureText(chars.slice(0, k).join("")).width > width) k--;
          out.push({ text: chars.slice(0, k).join(""), gap: false });
          line = chars.slice(k).join("");
          if (chars.length <= 1) break;
        }
      }
      out.push({ text: line, gap: false, hard: true });
    }
  });
  return out;
}

const LEAD = 1.34, GAP_LINE = 0.62; // interlineado y alto de la línea en blanco
const heightOf = (lines: Line[], size: number) => lines.reduce((s, l) => s + size * (l.gap ? GAP_LINE : LEAD), 0);

// Dibuja centrando a mano para no depender de letterSpacing ni de otras cosas que Safari no tiene.
function text(g: G, t: string, x: number, y: number, align: CanvasTextAlign = "left") {
  g.textAlign = align;
  g.fillText(t, x, y);
}

function page(): { cv: HTMLCanvasElement; g: G } {
  const cv = document.createElement("canvas");
  cv.width = W * PX;
  cv.height = H * PX;
  const g = cv.getContext("2d");
  if (!g) throw new Error("Este navegador no pudo dibujar la carta");
  g.scale(PX, PX);
  g.textBaseline = "alphabetic";
  return { cv, g };
}

const toJpeg = (cv: HTMLCanvasElement, q: number) => new Promise<Blob>((ok, no) =>
  cv.toBlob((b) => (b ? ok(b) : no(new Error("No se pudo guardar la página"))), "image/jpeg", q));

export async function buildLetterPdf(o: LetterPdfInput): Promise<LetterPdf> {
  await Promise.all([document.fonts.load(`400 100px ${o.scriptFont}`), document.fonts.load(`500 40px ${o.serifFont}`), document.fonts.load(`600 40px ${o.serifFont}`)]);
  const loaded = await Promise.all(o.photos.map(load));
  const images = loaded.filter((i): i is HTMLImageElement => !!i);
  const script = (s: number) => `400 ${s}px ${o.scriptFont}`;
  const serif = (s: number, weight = 500) => `${weight} ${s}px ${o.serifFont}`;

  const done: Blob[] = [];
  const finish = async (cv: HTMLCanvasElement) => {
    done.push(await toJpeg(cv, 0.9));
    cv.width = cv.height = 0; // iPhone tarda en soltar la memoria de los lienzos grandes
  };

  // ---- Página 1: el collage con la carta al centro ----
  let { cv, g } = page();
  background(g);
  const { boxes, card: C } = arrange(images.map((im) => im.naturalWidth / im.naturalHeight));
  const rnd = seeded(77);
  images.forEach((im, i) => photo(g, im, boxes[i], (rnd() - 0.5) * 0.05));
  card(g, C);

  const cx = C.x + C.w / 2, padX = 13, textW = C.w - 2 * padX;
  const body = o.body.trim();
  g.font = script(10);
  const perPx = g.measureText("Feliz Navidad").width / 10;
  let title = Math.min((C.w - 38) / perPx, 34);

  if (!body) {
    // Sin carta escrita: el «Feliz Navidad» manda, en dos renglones enormes.
    title = Math.min((C.w - 26) / (perPx * 0.62), 58);
    g.fillStyle = RED;
    g.font = script(title);
    const mid = C.y + C.h / 2;
    text(g, "Feliz", cx, mid - title * 0.18, "center");
    text(g, "Navidad", cx, mid + title * 0.74, "center");
    divider(g, cx, mid + title * 1.12, C.w * 0.28);
    if (o.signature) { g.font = script(13); text(g, o.signature, cx, mid + title * 1.12 + 16, "center"); }
  } else {
    const signH = o.signature ? 17 : 0, footH = 11;
    const head = 11 + title * 0.98 + 9; // aire de arriba + título + adorno
    const room = C.h - head - signH - footH - 7;
    // La letra más grande con la que cabe todo (entre 3,7 mm ≈ 10,5 pt y 6,4 mm ≈ 18 pt).
    let size = 6.4, lines: Line[] = [];
    for (; ; size -= 0.1) {
      g.font = serif(size);
      lines = wrap(g, body, textW);
      if (heightOf(lines, size) <= room || size <= 3.7) break;
    }
    const total = heightOf(lines, size);
    const extra = Math.max(0, room - total); // si sobra espacio, todo el bloque queda centrado
    let y = C.y + 11 + extra * 0.42 + title * 0.8;
    g.fillStyle = RED;
    g.font = script(title);
    text(g, "Feliz Navidad", cx, y, "center");
    y += title * 0.18 + 6;
    divider(g, cx, y, C.w * 0.3);
    y += 4;
    const short = lines.filter((l) => !l.gap).length <= 6;
    const drawLines = (g2: G, from: Line[], x: number, width: number, y0: number, limit: number) => {
      g2.font = serif(size);
      g2.fillStyle = INK;
      let yy = y0, i = 0;
      for (; i < from.length; i++) {
        const l = from[i], lh = size * (l.gap ? GAP_LINE : LEAD);
        if (yy + lh > limit + 0.01) break;
        yy += lh;
        if (!l.gap) text(g2, l.text, short ? x + width / 2 : x, yy - size * 0.3, short ? "center" : "left");
      }
      return { y: yy, left: from.slice(from[i]?.gap ? i + 1 : i) };
    };
    const sign = (g2: G, right: number, yy: number) => {
      if (!o.signature) return;
      g2.fillStyle = RED;
      let s = 13.5;
      g2.font = script(s);
      while (g2.measureText(o.signature).width > textW && s > 6) { s -= 0.5; g2.font = script(s); }
      text(g2, o.signature, short ? cx : right, yy + 13, short ? "center" : "right");
    };
    const foot = (g2: G, b: Box) => {
      g2.fillStyle = "#8a7a6c";
      g2.font = serif(3.5, 600);
      text(g2, o.footer, b.x + b.w / 2, b.y + b.h - 7.5, "center");
    };
    const fits = total <= room;
    let r = drawLines(g, lines, C.x + padX, textW, y, fits ? Infinity : C.y + C.h - footH - 4);
    if (fits) sign(g, C.x + C.w - padX, r.y);
    foot(g, C);

    // ---- Si la carta es muy larga, sigue en hojas con el mismo estilo ----
    let left = r.left;
    if (!fits) {
      const full: Box = { x: 14, y: 14, w: W - 28, h: H - 28 }, fw = full.w - 40;
      // se vuelve a cortar el texto que falta al nuevo ancho, respetando los párrafos
      g.font = serif(size);
      const rest = left.reduce((s, l) => (l.gap ? s + "\n" : s + l.text + (l.hard ? "\n" : " ")), "");
      left = wrap(g, rest, fw);
      while (left.length) {
        await finish(cv);
        ({ cv, g } = page());
        background(g);
        card(g, full);
        const before = left.length;
        r = drawLines(g, left, full.x + 20, fw, full.y + 24, full.y + full.h - 20 - signH); // siempre queda sitio para la firma
        left = r.left;
        if (!left.length) sign(g, full.x + full.w - 20, r.y);
        foot(g, full);
        if (left.length === before) break; // nunca debería pasar; evita un bucle sin fin
      }
    }
  }
  await finish(cv);

  return { blob: await pdfFromJpegs(done, "Feliz Navidad"), preview: URL.createObjectURL(done[0]), pages: done.length, missing: o.photos.length - images.length };
}

// ---------- PDF mínimo: una imagen JPEG a hoja completa por página ----------
async function pdfFromJpegs(pages: Blob[], title: string): Promise<Blob> {
  const enc = new TextEncoder();
  const parts: BlobPart[] = [];
  const offsets: number[] = [];
  let at = 0;
  const push = (p: string | Uint8Array<ArrayBuffer>) => {
    const b = typeof p === "string" ? enc.encode(p) : p;
    parts.push(b);
    at += b.length;
  };
  const obj = (n: number, s: string) => { offsets[n] = at; push(`${n} 0 obj\n${s}\nendobj\n`); };
  const pw = ((W * 72) / 25.4).toFixed(2), ph = ((H * 72) / 25.4).toFixed(2);
  const hex = "FEFF" + Array.from(title, (c) => c.charCodeAt(0).toString(16).padStart(4, "0")).join("").toUpperCase();

  push("%PDF-1.4\n");
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])); // marca de archivo binario
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(" ")}] >>`);
  obj(3, `<< /Title <${hex}> >>`);
  for (let i = 0; i < pages.length; i++) {
    const n = 4 + i * 3, jpg = new Uint8Array(await pages[i].arrayBuffer());
    const draw = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    obj(n + 1, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    offsets[n + 2] = at;
    push(`${n + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${W * PX} /Height ${H * PX} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
    push(jpg);
    push("\nendstream\nendobj\n");
  }
  const count = 4 + pages.length * 3, xref = at;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let n = 1; n < count; n++) push(`${String(offsets[n]).padStart(10, "0")} 00000 n \n`);
  push(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: "application/pdf" });
}
