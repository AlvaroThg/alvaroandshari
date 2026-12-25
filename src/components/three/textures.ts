import * as THREE from "three";

// Texturas dibujadas por código (sin descargar nada): brillo de luces y rayas de caramelo.

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cache = new Map<string, THREE.Texture>();

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

export function glowTexture(): THREE.Texture {
  const hit = cache.get("glow");
  if (hit) return hit;
  const [c, g] = canvas(128, 128);
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.18, "rgba(255,255,255,0.85)");
  grad.addColorStop(0.45, "rgba(255,255,255,0.22)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  cache.set("glow", t);
  return t;
}

export function stripeTexture(): THREE.Texture {
  const hit = cache.get("stripe");
  if (hit) return hit;
  const [c, g] = canvas(64, 256);
  g.fillStyle = "#fbf7f2";
  g.fillRect(0, 0, 64, 256);
  g.fillStyle = "#c8102e";
  for (let y = -64; y < 320; y += 40) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(64, y + 26);
    g.lineTo(64, y + 42);
    g.lineTo(0, y + 16);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cache.set("stripe", t);
  return t;
}

// Papel de regalo: rayas con filete, lunares, tartán, estrellas y copos, o liso con ramitas.
export function wrapTexture(pattern: string, bg: string, fg: string): THREE.Texture {
  const key = `wrap-${pattern}-${bg}-${fg}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const N = 512, [c, g] = canvas(N, N), r = rng(9);
  // cada motivo se dibuja también en los bordes para que el papel repita sin costuras
  const tile = (x: number, y: number, f: () => void) => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) { g.save(); g.translate(x + dx, y + dy); f(); g.restore(); } };
  g.fillStyle = bg;
  g.fillRect(0, 0, N, N);
  g.fillStyle = g.strokeStyle = fg;
  g.lineCap = "round";
  const star = (R: number, n = 5, k = 0.45) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, q = i % 2 ? R * k : R; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); };
  const flake = (R: number) => { g.lineWidth = R * 0.13; for (let i = 0; i < 6; i++) { g.save(); g.rotate((i / 6) * Math.PI * 2); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R); g.moveTo(0, -R * 0.55); g.lineTo(R * 0.26, -R * 0.82); g.moveTo(0, -R * 0.55); g.lineTo(-R * 0.26, -R * 0.82); g.stroke(); g.restore(); } };
  if (pattern === "rayas") {
    for (let i = -N; i < N * 2; i += N / 4) { g.lineWidth = 34; g.beginPath(); g.moveTo(i, -10); g.lineTo(i + N + 20, N + 10); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(i + 44, -10); g.lineTo(i + 44 + N + 20, N + 10); g.stroke(); }
  } else if (pattern === "lunares") {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) tile(x * 128 + (y % 2 ? 64 : 0) + 32, y * 128 + 32, () => { g.beginPath(); g.arc(0, 0, 24, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(64, 0, 7, 0, Math.PI * 2); g.fill(); });
  } else if (pattern === "cuadros") {
    g.globalAlpha = 0.5; for (let i = 0; i < N; i += 256) { g.fillRect(i + 20, 0, 84, N); g.fillRect(0, i + 20, N, 84); }
    g.globalAlpha = 0.85; for (let i = 0; i < N; i += 256) { g.fillRect(i + 58, 0, 8, N); g.fillRect(0, i + 58, N, 8); g.fillRect(i + 176, 0, 5, N); g.fillRect(0, i + 176, N, 5); g.fillRect(i + 192, 0, 5, N); g.fillRect(0, i + 192, N, 5); }
    g.globalAlpha = 0.06; g.fillStyle = "#000"; for (let i = 0; i < N; i += 6) g.fillRect(0, i, N, 2); // trama
  } else if (pattern === "estrellas") {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const q = (x + y) % 2; tile(x * 128 + 40, y * 128 + 44, () => { g.rotate((x * 3 + y) * 0.4); if (q) star(30); else flake(34); }); tile(x * 128 + 104, y * 128 + 104, () => star(8, 4, 0.35)); }
  } else {
    g.globalAlpha = 0.55;
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) tile(x * 170 + (y % 2 ? 85 : 0) + 50, y * 170 + 60, () => { g.rotate(-0.6 + (x * 2 + y) * 1.1); g.lineWidth = 5; g.beginPath(); g.moveTo(0, 44); g.quadraticCurveTo(8, 0, 0, -44); g.stroke(); for (let i = -3; i <= 3; i++) for (const q of [-1, 1]) { g.save(); g.translate(2, i * 12); g.rotate(q * 0.95); g.beginPath(); g.ellipse(0, -17, 4.5, 15, 0, 0, Math.PI * 2); g.fill(); g.restore(); } });
    for (let i = 0; i < 26; i++) tile(r() * N, r() * N, () => { g.beginPath(); g.arc(0, 0, 3.4, 0, Math.PI * 2); g.fill(); });
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cache.set(key, t);
  return t;
}
