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
