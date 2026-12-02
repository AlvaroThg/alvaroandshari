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

// Papel de regalo: rayas, lunares, cuadros, estrellas o liso con destellos.
export function wrapTexture(pattern: string, bg: string, fg: string): THREE.Texture {
  const key = `wrap-${pattern}-${bg}-${fg}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const [c, g] = canvas(256, 256);
  g.fillStyle = bg;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = fg;
  g.strokeStyle = fg;
  if (pattern === "rayas") {
    g.lineWidth = 22;
    for (let i = -256; i < 512; i += 64) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 256, 256);
      g.stroke();
    }
  } else if (pattern === "lunares") {
    for (let y = 0; y < 256; y += 64)
      for (let x = 0; x < 256; x += 64) {
        g.beginPath();
        g.arc(x + (y % 128 ? 32 : 0) + 16, y + 16, 12, 0, Math.PI * 2);
        g.fill();
      }
  } else if (pattern === "cuadros") {
    g.globalAlpha = 0.55;
    for (let i = 0; i < 256; i += 64) {
      g.fillRect(i, 0, 26, 256);
      g.fillRect(0, i, 256, 26);
    }
    g.globalAlpha = 1;
    g.lineWidth = 3;
    for (let i = 13; i < 256; i += 64) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
    }
  } else if (pattern === "estrellas") {
    const star = (cx: number, cy: number, r: number) => {
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const rr = i % 2 ? r * 0.45 : r;
        g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
    };
    for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) star(x + (y % 128 ? 32 : 0) + 20, y + 22, 14);
  } else {
    const r = rng(9);
    g.globalAlpha = 0.5;
    for (let i = 0; i < 40; i++) g.fillRect(r() * 256, r() * 256, 3, 3);
    g.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  cache.set(key, t);
  return t;
}
