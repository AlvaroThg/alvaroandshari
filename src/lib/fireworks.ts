import type { FinaleAudio } from "./finaleAudio";

// Motor del gran final (día 25). Todo avanza con UN solo reloj que corre dentro de requestAnimationFrame:
// si ella bloquea la pantalla o cambia de app, el show se pausa y sigue donde estaba.
//  - lienzo de fondo: estrellas, nieve y la luz que cada estallido echa en el cielo (se limpia en cada cuadro)
//  - lienzo de fuegos: se borra solo un poco cada cuadro (destination-out) → estelas; se dibuja en «lighter»

export type Cue = "intro1" | "intro2" | "spiral" | "count3" | "count2" | "count1" | "show" | "names" | "end";
export type FinaleEngine = { skip: () => void; tap: (x: number, y: number) => void; destroy: () => void };

type Kind =
  | "peony" | "chrys" | "willow" | "ring" | "rings" | "heart" | "glitter" | "crossette" | "crackle" | "palm" | "mini";
type Mode = "plain" | "glitter" | "split" | "pop" | "tail";
type Spark = {
  x: number; y: number; px: number; py: number; vx: number; vy: number;
  life: number; max: number; c: number; size: number; g: number; drag: number; mode: Mode;
};
type Rocket = { x0: number; y0: number; tx: number; ty: number; life: number; T: number; kind: Kind; R: number; c: number; c2: number; big: number; px: number; py: number };
type Light = { x: number; y: number; c: number; r: number; life: number; max: number };
// Punto que se queda quieto en su sitio: con ellos se escriben el corazón y los nombres.
type Dot = { tx: number; ty: number; x: number; y: number; vx: number; vy: number; at: number; c: number; size: number; tw: number; on: boolean };

const CAP = 2400;
const COLORS = ["#ffffff", "#fff0c9", "#ffcf5c", "#f7a531", "#ff2e4d", "#ff7aa8", "#ff3fb4", "#3dffa0", "#4fe3ff", "#a878ff", "#cfe4ff"];
const WHITE = 0, WARM = 1, GOLD = 2, AMBER = 3, RED = 4, PINK = 5, SILVER = 10;
const BRIGHT = [GOLD, RED, PINK, 6, 7, 8, 9];
const ALPHAS = [0.2, 0.45, 0.72, 1];
const WIDTHS = [1.1, 1.9, 3];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const TAU = Math.PI * 2;
// Curva del corazón: x ∈ [-16, 16], y ∈ [-12, 17] (la punta abajo). En t = 0 está el hueco de arriba.
const heartXY = (t: number): [number, number] => [16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))];

function glowSprite(hex: string) {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 64;
  const g = cv.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, hex);
  gr.addColorStop(0.25, hex + "90");
  gr.addColorStop(1, hex + "00");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return cv;
}

export function createFinaleEngine(o: {
  bg: HTMLCanvasElement;
  fx: HTMLCanvasElement;
  shaker: HTMLElement;
  flash: HTMLElement;
  lit: SVGSVGElement; // capa con la luz de los fuegos sobre el paisaje
  audio: FinaleAudio | null;
  scriptFont: string;
  hasSpiral: boolean;
  reduced: boolean;
  spiralSeconds: number;
  onCue: (c: Cue) => void;
  onSpiral: (seconds: number) => void;
}): FinaleEngine {
  const { audio, reduced } = o;
  const B = o.bg.getContext("2d")!;
  const F = o.fx.getContext("2d")!;
  const sprites = COLORS.map(glowSprite);

  let w = 0, h = 0, dpr = Math.min(2, window.devicePixelRatio || 1);
  let stars: { x: number; y: number; s: number; p: number; v: number }[] = [];
  let snow: { x: number; y: number; z: number; p: number }[] = [];
  const dots: Dot[] = [];

  function resize() {
    const ow = w, oh = h;
    w = window.innerWidth;
    h = window.innerHeight;
    const b = Math.min(1.5, dpr);
    o.bg.width = Math.round(w * b); o.bg.height = Math.round(h * b);
    B.setTransform(b, 0, 0, b, 0, 0);
    o.fx.width = Math.round(w * dpr); o.fx.height = Math.round(h * dpr);
    F.setTransform(dpr, 0, 0, dpr, 0, 0);
    F.lineCap = "round";
    if (ow !== w || !stars.length) {
      const n = Math.round(Math.min(170, (w * h) / 3800));
      stars = Array.from({ length: n }, () => ({ x: rand(0, w), y: rand(0, h * 0.86), s: rand(0.6, 1.9), p: rand(0, TAU), v: rand(0.6, 2.4) }));
      snow = Array.from({ length: reduced ? 24 : 58 }, () => ({ x: rand(0, w), y: rand(0, h), z: Math.random(), p: rand(0, TAU) }));
    }
    // si gira el teléfono con los nombres escritos, se recolocan alrededor del nuevo centro
    if (ow) for (const d of dots) { d.tx += (w - ow) / 2; d.ty += (h - oh) * 0.42; }
  }
  resize();
  window.addEventListener("resize", resize);

  // ---------- guion ----------
  const cues: [number, Cue][] = [];
  let namesAt: number;
  let spiralAt = Infinity, showAt = Infinity;
  if (reduced) {
    cues.push([0.2, "intro2"]);
    namesAt = 2.4;
  } else {
    cues.push([0.4, "intro1"], [2.5, "intro2"]);
    let t = 4.7;
    if (o.hasSpiral) { spiralAt = t; cues.push([t, "spiral"]); t += o.spiralSeconds + 0.5; }
    cues.push([t, "count3"], [t + 1, "count2"], [t + 2, "count1"]);
    showAt = t + 3;
    cues.push([showAt, "show"]);
    namesAt = showAt + 11.2;
  }
  const WRITE = reduced ? 1.2 : 2.6; // lo que tardan en escribirse el corazón y los nombres
  const endAt = namesAt + WRITE + 5.6;
  cues.push([namesAt, "names"], [endAt, "end"]);

  let clock = 0, last = performance.now(), raf = 0, cueI = 0;
  let quality = 1, slow = 0;
  let glowNow = 0.15, shownGlow = -1;
  let fade = 0, shake = 0, flash = 0, shownFlash = 0, released = false, nextIdle = 0;
  const sparks: Spark[] = [];
  const rockets: Rocket[] = [];
  const lights: Light[] = [];
  const buckets: number[][] = Array.from({ length: COLORS.length * ALPHAS.length * WIDTHS.length }, () => []);
  const unit = () => Math.min(w, h * 0.7); // tamaño de referencia de la pantalla
  const pan = (x: number) => (x / w - 0.5) * 1.4;

  // ---------- estallidos ----------
  function add(x: number, y: number, vx: number, vy: number, max: number, c: number, size: number, g: number, drag: number, mode: Mode = "plain") {
    if (sparks.length + dots.length >= CAP) return;
    sparks.push({ x, y, px: x, py: y, vx, vy, life: 0, max, c, size, g, drag, mode });
  }
  // Esfera en 3D proyectada: los bordes quedan más densos, como un fuego de verdad.
  function sphere(x: number, y: number, n: number, R: number, drag: number, life: [number, number], g: number, size: number, c: () => number, mode: Mode = "plain") {
    const m = Math.max(8, Math.round(n * quality));
    for (let i = 0; i < m; i++) {
      const z = rand(-1, 1), a = rand(0, TAU), r = Math.sqrt(1 - z * z), v = R * (1 - drag) * rand(0.9, 1.06);
      add(x, y, Math.cos(a) * r * v, Math.sin(a) * r * v, rand(life[0], life[1]), c(), size, g, drag, mode);
    }
  }
  function circle(x: number, y: number, n: number, R: number, squash: number, turn: number, c: () => number) {
    const drag = 0.955, m = Math.round(n * quality), ct = Math.cos(turn), st = Math.sin(turn);
    for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU, u = Math.cos(a), v = Math.sin(a) * squash, s = R * (1 - drag) * rand(0.97, 1.03);
      add(x, y, (u * ct - v * st) * s, (u * st + v * ct) * s, rand(58, 78), c(), 2.2, 0.03, drag);
    }
  }

  function burst(kind: Kind, x: number, y: number, R: number, c: number, c2: number, big: number) {
    lights.push({ x, y, c, r: R * 3.4, life: 0, max: 26 + 16 * big });
    lights.push({ x, y, c: WHITE, r: R * 0.9, life: 0, max: 9 });
    switch (kind) {
      case "peony":
        sphere(x, y, 96, R, 0.95, [52, 78], 0.045, 2.4, () => c);
        sphere(x, y, 34, R * 0.45, 0.94, [40, 60], 0.03, 2.2, () => c2);
        break;
      case "chrys":
        sphere(x, y, 74, R * 1.1, 0.962, [80, 112], 0.04, 2, () => (Math.random() < 0.2 ? WARM : c), "tail");
        sphere(x, y, 26, R * 0.35, 0.94, [34, 50], 0.03, 2.4, () => WHITE);
        break;
      case "willow":
        sphere(x, y, 62, R * 1.25, 0.972, [130, 180], 0.052, 1.8, () => pick([GOLD, GOLD, AMBER, WARM]), "tail");
        break;
      case "ring":
        circle(x, y, 74, R, rand(0.35, 0.95), rand(-0.6, 0.6), () => c);
        sphere(x, y, 22, R * 0.4, 0.94, [40, 58], 0.03, 2.2, () => c2);
        break;
      case "rings":
        circle(x, y, 72, R * 1.12, 0.62, -0.35, () => c);
        circle(x, y, 48, R * 0.66, 0.62, -0.35, () => c2);
        sphere(x, y, 18, R * 0.24, 0.94, [44, 62], 0.03, 2.4, () => WARM);
        break;
      case "heart": {
        const n = Math.round(84 * quality), drag = 0.955, tilt = rand(-0.18, 0.18), ct = Math.cos(tilt), st = Math.sin(tilt);
        for (let i = 0; i < n; i++) {
          const [hx, hy] = heartXY((i / n) * TAU);
          const v = (R / 15) * (1 - drag) * rand(0.97, 1.03), u = hx, q = hy - 1;
          add(x, y, (u * ct - q * st) * v, (u * st + q * ct) * v, rand(72, 96), i % 6 === 0 ? WHITE : c, 2.4, 0.022, drag);
        }
        break;
      }
      case "glitter":
        sphere(x, y, 104, R * 1.1, 0.958, [90, 135], 0.035, 2, () => pick([SILVER, WHITE, c]), "glitter");
        audio?.crackle(pan(x));
        break;
      case "crossette":
        sphere(x, y, 15, R * 1.15, 0.965, [27, 31], 0.03, 3, () => c, "split");
        break;
      case "crackle":
        sphere(x, y, 58, R, 0.95, [44, 74], 0.04, 1.9, () => (Math.random() < 0.5 ? GOLD : c), "pop");
        setTimeout(() => audio?.crackle(pan(x)), 620);
        break;
      case "palm": {
        const arms = 10, drag = 0.966;
        for (let a = 0; a < arms; a++) {
          const an = (a / arms) * TAU + rand(-0.12, 0.12), len = R * rand(1, 1.35);
          for (let j = 0; j < 6; j++) {
            const v = len * (1 - drag) * (0.62 + j * 0.076);
            add(x, y, Math.cos(an) * v, Math.sin(an) * v - 0.5, rand(80, 110), j > 3 ? WARM : GOLD, 3 - j * 0.25, 0.06, drag, "tail");
          }
        }
        break;
      }
      case "mini":
        sphere(x, y, 20, R * 0.42, 0.93, [26, 44], 0.05, 2, () => c);
        break;
    }
    if (kind !== "mini" || Math.random() < 0.5) audio?.boom(kind === "mini" ? 0.1 : 0.25 + 0.75 * big, pan(x));
    if (!reduced && big > 0.4) {
      shake = Math.max(shake, 3 + big * 7);
      flash = Math.max(flash, 0.1 + big * 0.22);
      if (big > 0.6) navigator.vibrate?.(35);
    }
  }

  function launch(tx: number, ty: number, kind: Kind, extra: Partial<Pick<Rocket, "R" | "c" | "c2" | "big" | "T" | "x0">> & { quiet?: boolean } = {}) {
    if (rockets.length > 26) return;
    const c = extra.c ?? pick(BRIGHT);
    let c2 = extra.c2 ?? pick(BRIGHT);
    if (c2 === c) c2 = WARM;
    const x0 = extra.x0 ?? tx + (w / 2 - tx) * 0.35 + rand(-16, 16), T = extra.T ?? rand(48, 60);
    rockets.push({ x0, y0: h + 8, tx, ty, life: 0, T, kind, R: extra.R ?? unit() * rand(0.27, 0.36), c, c2, big: extra.big ?? 0.35, px: x0, py: h + 8 });
    if (!extra.quiet) audio?.whistle(T / 62, pan(x0));
  }

  // Coreografía de la ráfaga (segundos desde que empieza el show).
  const ALL: Kind[] = ["peony", "chrys", "ring", "rings", "heart", "glitter", "crossette", "crackle", "palm", "willow"];
  const script: [number, () => void][] = reduced ? [] : (() => {
    const s: [number, () => void][] = [
      [0, () => launch(w * 0.5, h * 0.3, "chrys", { R: unit() * 0.5, c: GOLD, big: 1, T: 58 })],
      [1.35, () => { launch(w * 0.24, h * 0.24, "peony", { c: RED, c2: GOLD }); launch(w * 0.78, h * 0.32, "peony", { c: 7, c2: WHITE, quiet: true }); }],
      [2.1, () => launch(w * 0.55, h * 0.2, "rings", { c: 8, c2: PINK, big: 0.5 })],
      [2.7, () => launch(w * 0.25, h * 0.4, "ring", { c: 9, quiet: true })],
      [3.2, () => { launch(w * 0.3, h * 0.22, "heart", { c: RED, R: unit() * 0.33 }); launch(w * 0.72, h * 0.34, "heart", { c: PINK, R: unit() * 0.33, quiet: true }); }],
      [4.1, () => launch(w * 0.5, h * 0.2, "willow", { R: unit() * 0.46, big: 0.8 })],
      [4.9, () => { launch(w * 0.24, h * 0.34, "crossette", { c: 8 }); launch(w * 0.76, h * 0.26, "crossette", { c: GOLD, quiet: true }); }],
      [5.6, () => launch(w * 0.5, h * 0.36, "glitter", { c: PINK, R: unit() * 0.42, big: 0.5 })],
      [6.2, () => { launch(w * 0.22, h * 0.22, "palm", { quiet: true }); launch(w * 0.8, h * 0.2, "palm"); }],
      [6.9, () => { launch(w * 0.35, h * 0.4, "crackle", { c: 6 }); launch(w * 0.68, h * 0.3, "crackle", { c: 7, quiet: true }); }],
    ];
    // Abanico de cometas, de izquierda a derecha y de vuelta.
    for (let i = 0; i < 18; i++) {
      const j = i < 9 ? i : 17 - i, a = (j / 8 - 0.5) * 1.9;
      s.push([7.4 + i * 0.055, () => launch(w / 2 + Math.sin(a) * w * 0.46, h * 0.36 + (1 - Math.cos(a)) * h * 0.34, "mini", { x0: w / 2, T: 40, c: i < 9 ? GOLD : pick([RED, 7]), big: 0, quiet: i % 6 !== 0 })]);
    }
    // Andanada final.
    for (let i = 0; i < 13; i++) {
      s.push([8.5 + i * 0.11, () => launch(rand(w * 0.12, w * 0.88), rand(h * 0.14, h * 0.5), pick(ALL), { T: rand(38, 50), quiet: i % 4 !== 0, big: i % 4 === 0 ? 0.65 : 0.3 })]);
    }
    s.push([10.0, () => {
      burst("chrys", w * 0.5, h * 0.36, unit() * 0.62, GOLD, WHITE, 1);
      burst("heart", w * 0.5, h * 0.36, unit() * 0.5, RED, WHITE, 1);
      flash = 0.6; shake = 13;
      navigator.vibrate?.([60, 40, 120]);
    }]);
    return s.sort((a, b) => a[0] - b[0]);
  })();
  let scriptI = 0;

  // ---------- corazón y nombres ----------
  function buildNames() {
    dots.length = 0;
    const cx = w / 2, cy = h * 0.42, speed = WRITE / 2.6;
    const width = Math.min(w * 0.93, h * 0.62, 640), S = width / 32;
    // contorno con puntos a la misma distancia entre sí
    const outline = (k: number, n: number, c: (i: number) => number, size: number, delay: number) => {
      const M = 720, pts: [number, number][] = [], len = [0];
      for (let i = 0; i <= M; i++) {
        const [x, y] = heartXY((i / M) * TAU);
        pts.push([x, y]);
        if (i) len.push(len[i - 1] + Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1]));
      }
      for (let i = 0, j = 0; i < n; i++) {
        const L = (i / n) * len[M];
        while (len[j + 1] < L) j++;
        const u = Math.abs(((i / n) * 2) % 2 > 1 ? 2 - (i / n) * 2 : (i / n) * 2); // 0 arriba → 1 en la punta, por los dos lados
        dot(cx + pts[j][0] * S * k, cy + (pts[j][1] - 2) * S * k, (delay + u * 1.25) * speed, c(i), size);
      }
    };
    const dot = (tx: number, ty: number, at: number, c: number, size: number) =>
      dots.push({ tx: tx + rand(-0.5, 0.5), ty: ty + rand(-0.5, 0.5), x: tx, y: ty, vx: 0, vy: 0, at, c, size, tw: rand(0, TAU), on: false });
    const dense = Math.min(1.35, Math.max(0.8, width / 360));
    outline(1, Math.round(250 * dense), (i) => (i % 9 === 0 ? WHITE : RED), 2.5, 0);
    outline(0.93, Math.round(150 * dense), () => PINK, 1.5, 0.15);

    // Los nombres: se dibujan en un lienzo oculto y se toma un punto por cada pedacito de letra.
    const lines = width < 480 ? ["Alvaro", "& Shari"] : ["Alvaro & Shari"];
    const cv = document.createElement("canvas");
    cv.width = Math.ceil(width); cv.height = Math.ceil(width);
    const g = cv.getContext("2d", { willReadFrequently: true })!;
    const font = (px: number) => `400 ${px}px ${o.scriptFont}`;
    g.font = font(100);
    const widest = Math.max(...lines.map((l) => g.measureText(l).width));
    const px = Math.min((100 * width * (lines.length > 1 ? 0.53 : 0.74)) / widest, width * 0.3);
    g.font = font(px);
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    g.lineJoin = "round";
    g.lineWidth = Math.max(0.8, px / 80);
    const lead = px * 0.94, y0 = cv.height / 2 - ((lines.length - 1) * lead) / 2 + px * 0.24;
    const lineTop: number[] = [];
    lines.forEach((l, i) => {
      g.fillText(l, cv.width / 2, y0 + i * lead);
      g.strokeText(l, cv.width / 2, y0 + i * lead);
      lineTop.push(y0 + i * lead - px * 0.72);
    });
    const data = g.getImageData(0, 0, cv.width, cv.height).data;
    const sample = (step: number) => {
      const found: [number, number][] = [];
      for (let y = 0, r = 0; y < cv.height; y += step, r++)
        for (let x = (r % 2) * (step / 2); x < cv.width; x += step)
          if (data[(Math.floor(y) * cv.width + Math.floor(x)) * 4 + 3] > 110) found.push([x, y]);
      return found;
    };
    let step = 2, found = sample(step);
    while (found.length > 1250) { step += 0.2; found = sample(step); }
    const minX = Math.min(...found.map((p) => p[0])), maxX = Math.max(...found.map((p) => p[0]));
    const half = 1.15 / lines.length;
    for (const [x, y] of found) {
      const line = lines.length > 1 && y > lineTop[1] ? 1 : 0;
      const u = (x - minX) / (maxX - minX || 1);
      dot(cx - cv.width / 2 + x, cy - S * (lines.length > 1 ? 0.2 : 0.9) - cv.height / 2 + y, (1.3 + line * half + u * half) * speed, Math.random() < 0.14 ? GOLD : WARM, 1.6);
    }
  }

  function startNames() {
    rockets.length = 0;
    released = false;
    for (const s of sparks) s.max = Math.min(s.max, s.life + 34);
    buildNames();
    audio?.shimmer();
  }

  function releaseNames() {
    released = true;
    const all = dots.splice(0, dots.length);
    for (const d of all) add(d.x, d.y, rand(-0.5, 0.5), rand(-0.9, 0.25), rand(70, 170), d.c, Math.min(2.2, d.size), rand(0.012, 0.03), 0.985, "glitter");
    audio?.crackle(-0.3);
    audio?.crackle(0.3);
  }

  function cue(c: Cue) {
    // La música no se corta nunca: baja en la cuenta regresiva para que se oigan las campanitas y vuelve,
    // más llena, con los fuegos.
    if (c === "intro1" || (c === "intro2" && reduced)) audio?.startMusic();
    if (c === "count3") { audio?.musicLevel("low"); audio?.bell(0); }
    if (c === "count2") audio?.bell(1);
    if (c === "count1") audio?.bell(2);
    if (c === "show") { audio?.bell(3); audio?.musicLevel("full"); }
    if (c === "names") { audio?.startMusic(); audio?.musicLevel("full"); startNames(); }
    if (c === "end") nextIdle = clock + 0.6;
    o.onCue(c);
  }

  // ---------- cada cuadro ----------
  function drawSky(k: number) {
    B.clearRect(0, 0, w, h);
    B.fillStyle = "#fff";
    for (const s of stars) {
      B.globalAlpha = 0.35 + 0.45 * Math.sin(clock * s.v + s.p) ** 2;
      B.fillRect(s.x, s.y, s.s, s.s);
    }
    B.globalCompositeOperation = "lighter";
    for (let i = lights.length - 1; i >= 0; i--) {
      const l = lights[i];
      l.life += k;
      if (l.life >= l.max) { lights[i] = lights[lights.length - 1]; lights.pop(); continue; }
      B.globalAlpha = (l.c === WHITE ? 0.8 : 0.3) * (1 - l.life / l.max) ** 1.5;
      B.drawImage(sprites[l.c], l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
    }
    // los mismos estallidos iluminan los bordes de las colinas y de la pareja
    let glow = dots.length ? 0.45 : 0.15;
    for (const l of lights) if (l.c !== WHITE) glow += 0.75 * (1 - l.life / l.max);
    glowNow += (Math.min(1, glow) - glowNow) * Math.min(1, 0.3 * k);
    if (Math.abs(glowNow - shownGlow) > 0.015) { shownGlow = glowNow; o.lit.style.opacity = glowNow.toFixed(2); }
    B.globalCompositeOperation = "source-over";
    B.fillStyle = "#fff";
    for (const f of snow) {
      f.y += (0.35 + f.z * 0.95) * k;
      f.x += Math.sin(clock * 0.8 + f.p) * 0.3 * k;
      if (f.y > h + 6) { f.y = -6; f.x = rand(0, w); }
      const r = 0.8 + f.z * 1.9;
      B.globalAlpha = 0.25 + f.z * 0.5;
      B.beginPath(); B.arc(f.x, f.y, r, 0, TAU); B.fill();
    }
    B.globalAlpha = 1;
  }

  function put(x0: number, y0: number, x1: number, y1: number, c: number, a: number, size: number) {
    const lv = a > 0.8 ? 3 : a > 0.55 ? 2 : a > 0.28 ? 1 : 0;
    const wd = size > 2.3 ? 2 : size > 1.4 ? 1 : 0;
    buckets[(c * 4 + lv) * 3 + wd].push(x0, y0, x1, y1);
  }

  function step(k: number) {
    // Borra un poco el cuadro anterior → estelas (menos estela con los nombres, para que se lean nítidos).
    // Se borra a ~60 veces por segundo aunque la pantalla vaya a 120: con pasos más chicos, el redondeo a
    // 8 bits deja un rastro tenue que nunca termina de irse.
    fade += k;
    if (fade >= 0.95) {
      F.globalCompositeOperation = "destination-out";
      F.globalAlpha = 1;
      F.fillStyle = `rgba(0,0,0,${1 - Math.pow(dots.length ? 0.68 : 0.84, Math.min(6, fade))})`;
      F.fillRect(0, 0, w, h);
      fade = 0;
    }
    F.globalCompositeOperation = "lighter";

    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.life += k;
      const u = Math.min(1, r.life / r.T);
      const x = r.x0 + (r.tx - r.x0) * u + Math.sin(r.life * 0.35) * 1.2, y = r.y0 + (r.ty - r.y0) * (2 * u - u * u);
      put(r.px, r.py, x, y, WARM, 1, 3);
      F.globalAlpha = 0.7;
      F.drawImage(sprites[AMBER], x - 11, y - 11, 22, 22);
      if (Math.random() < 0.8 * k) add(x, y, rand(-0.35, 0.35), rand(0.3, 1.3), rand(12, 26), pick([AMBER, GOLD]), 1.3, 0.02, 0.96);
      r.px = x; r.py = y;
      if (u >= 1) {
        rockets[i] = rockets[rockets.length - 1];
        rockets.pop();
        burst(r.kind, x, y, r.R, r.c, r.c2, r.big);
      }
    }

    const glow = quality > 0.7;
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life += k;
      if (p.life >= p.max || p.y > h + 30) {
        if (p.mode === "split" && p.life >= p.max) {
          // crossette: cada estrella se parte en cuatro
          const a0 = rand(0, TAU);
          for (let q = 0; q < 4; q++) for (let j = 0; j < 4; j++) {
            const v = (1.4 + j * 0.55) * (unit() / 390);
            add(p.x, p.y, Math.cos(a0 + (q * TAU) / 4) * v, Math.sin(a0 + (q * TAU) / 4) * v, rand(30, 46), j === 3 ? WHITE : p.c, 2.2, 0.035, 0.95);
          }
          if (Math.random() < 0.25) audio?.crackle(pan(p.x));
        } else if (p.mode === "pop" && p.life >= p.max) {
          F.globalAlpha = 0.95;
          F.drawImage(sprites[WHITE], p.x - 12, p.y - 12, 24, 24);
          for (let q = 0; q < 4; q++) { const a = rand(0, TAU), v = rand(0.8, 2.4); add(p.x, p.y, Math.cos(a) * v, Math.sin(a) * v, rand(8, 16), WARM, 1.3, 0.02, 0.9); }
        }
        sparks[i] = sparks[sparks.length - 1];
        sparks.pop();
        continue;
      }
      const dr = Math.pow(p.drag, k);
      p.vx *= dr;
      p.vy = p.vy * dr + p.g * k;
      p.px = p.x; p.py = p.y;
      p.x += p.vx * k;
      p.y += p.vy * k;
      const u = p.life / p.max;
      let a = u < 0.55 ? 1 : 1 - (u - 0.55) / 0.45;
      if (p.mode === "glitter" && u > 0.2) a = Math.random() < 0.32 ? Math.min(1, a + 0.3) : a * 0.12;
      if (a < 0.04) continue;
      const c = p.life < 5 && p.size > 1.8 ? WHITE : p.c;
      put(p.px, p.py, p.x + 0.01, p.y, c, a, p.size);
      if (glow && p.size > 1.8 && u < 0.4) {
        const r = p.size * 3.6;
        F.globalAlpha = 0.22 * a;
        F.drawImage(sprites[p.c], p.x - r, p.y - r, r * 2, r * 2);
      }
      if (p.mode === "tail" && u < 0.7 && sparks.length < CAP * 0.8 && Math.random() < 0.3 * quality * k)
        add(p.x, p.y, rand(-0.15, 0.15), rand(0, 0.25), rand(18, 40), p.c === WARM ? GOLD : p.c, 1.1, 0.012, 0.97);
    }

    if (dots.length) {
      const t = clock - namesAt, cx = w / 2, cy = h * 0.42;
      // latido doble del corazón una vez escrito
      const beat = t > WRITE ? Math.max(0, Math.sin(t * 5.2)) ** 6 * 0.022 + Math.max(0, Math.sin(t * 5.2 - 1.1)) ** 6 * 0.014 : 0;
      const sc = reduced ? 1 : 1 + beat;
      F.globalAlpha = Math.min(1, t / 1.5) * (0.1 + beat * 4);
      const gr = Math.min(w, h) * 0.62;
      F.drawImage(sprites[RED], cx - gr, cy - gr, gr * 2, gr * 2);
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        if (t < d.at) continue;
        const gx = cx + (d.tx - cx) * sc, gy = cy + (d.ty - cy) * sc;
        if (!d.on) {
          // la chispa salta desde donde está «escribiendo» la bengala
          d.on = true;
          const a = rand(0, TAU), r = reduced ? 0 : rand(10, 46);
          d.x = gx + Math.cos(a) * r; d.y = gy + Math.sin(a) * r;
          if (!reduced && Math.random() < 0.4) add(gx, gy, rand(-2.2, 2.2), rand(-2.4, 1.6), rand(14, 34), pick([GOLD, WARM, WHITE]), 1.5, 0.05, 0.95);
          if (i % 3 === 0) { F.globalAlpha = 0.8; F.drawImage(sprites[WARM], gx - 13, gy - 13, 26, 26); }
        }
        const q = Math.min(2, k);
        d.vx = (d.vx + (gx - d.x) * 0.09 * q) * Math.pow(0.74, q);
        d.vy = (d.vy + (gy - d.y) * 0.09 * q) * Math.pow(0.74, q);
        d.x += d.vx * q; d.y += d.vy * q;
        put(d.x, d.y, d.x + 0.01, d.y, d.c, 0.8 + 0.2 * Math.sin(clock * 7 + d.tw), d.size);
        if (glow && i % 4 === 0) {
          F.globalAlpha = d.c === WARM ? 0.16 : 0.26;
          F.drawImage(sprites[d.c], d.x - 6, d.y - 6, 12, 12);
        }
      }
    }

    // trazos agrupados por color, brillo y grosor: muchas menos llamadas al lienzo
    for (let i = 0; i < buckets.length; i++) {
      const b = buckets[i];
      if (!b.length) continue;
      const wd = i % 3, lv = Math.floor(i / 3) % 4, c = Math.floor(i / 12);
      F.globalAlpha = ALPHAS[lv];
      F.strokeStyle = COLORS[c];
      F.lineWidth = WIDTHS[wd];
      F.beginPath();
      for (let j = 0; j < b.length; j += 4) { F.moveTo(b[j], b[j + 1]); F.lineTo(b[j + 2], b[j + 3]); }
      F.stroke();
      b.length = 0;
    }
    F.globalAlpha = 1;
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const ms = Math.min(80, Math.max(0, now - last));
    last = now;
    const k = ms / 16.67;
    clock += ms / 1000;

    // si el teléfono no da abasto, menos chispas y menos resolución (una sola vez)
    slow = slow * 0.97 + (ms > 25 ? 0.03 : 0);
    if (quality === 1 && slow > 0.6 && clock > 2) { quality = 0.6; if (dpr > 1.25) { dpr = 1.25; resize(); } }

    while (cueI < cues.length && cues[cueI][0] <= clock) cue(cues[cueI++][1]);
    if (clock >= spiralAt && clock < spiralAt + o.spiralSeconds + 0.5) o.onSpiral(clock - spiralAt);
    if (clock < namesAt) while (scriptI < script.length && showAt + script[scriptI][0] <= clock) script[scriptI++][1]();
    if (!released && dots.length && clock >= endAt) releaseNames();
    if (!reduced && nextIdle && clock >= nextIdle) {
      launch(rand(w * 0.12, w * 0.88), rand(h * 0.1, h * 0.3), pick(ALL), { R: unit() * rand(0.2, 0.28), quiet: Math.random() < 0.6, big: 0.15 });
      nextIdle = clock + rand(1.5, 2.8);
    }

    drawSky(k);
    step(k);

    if (shake > 0.2) {
      o.shaker.style.transform = `translate3d(${rand(-shake, shake)}px, ${rand(-shake, shake)}px, 0)`;
      shake *= Math.pow(0.88, k);
    } else if (shake) { shake = 0; o.shaker.style.transform = ""; }
    if (flash > 0.01 || shownFlash) {
      shownFlash = flash > 0.01 ? flash : 0;
      o.flash.style.opacity = String(shownFlash);
      flash *= Math.pow(0.86, k);
    }
  }
  raf = requestAnimationFrame((n) => { last = n; frame(n); });

  const onHide = () => {
    if (document.hidden) audio?.pause();
    else { audio?.resume(); last = performance.now(); }
  };
  document.addEventListener("visibilitychange", onHide);

  return {
    skip() {
      if (clock >= namesAt) return;
      clock = namesAt;
      cueI = cues.findIndex((c) => c[1] === "names");
      flash = shownFlash = 0;
      o.flash.style.opacity = "0"; // por si justo estaba el destello de la espiral
    },
    // Un toque en el cielo: cohete hacia ese punto (desde que empiezan los fuegos).
    tap(x, y) {
      if (clock < Math.min(showAt, namesAt) || (dots.length && !released)) return;
      launch(x, Math.min(y, h * 0.86), pick(ALL), { T: 38, R: unit() * rand(0.26, 0.38), big: 0.45 });
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onHide);
    },
  };
}
