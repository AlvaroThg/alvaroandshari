// Piezas de decoración navideña que se repiten: ramas, coronas, guirnaldas, velas, ladrillos, cojines…
import * as THREE from "three";
import { rng, noise, smooth, clamp, mix, S, U, sub, sph, ell, cap, box, cyl, squash, rot, move, tuft } from "./sdf.mjs";
import { Part, rbox, ball, lathe, drum, curve, tube, extrude, shape, mixc, rgb } from "./taller.mjs";
import { bowGeometry, sheet } from "../../src/components/three/forge.ts";
export { bowGeometry, sheet };
const PI = Math.PI;
export const M = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
// sobre el círculo de radio r en el ángulo a (0 = al fondo), mirando al centro
export const around = (a, r, y = 0, turn = 0) => M(Math.sin(a) * r, y, -Math.cos(a) * r, 0, -a + turn, 0);
export const GOLD = { c: "#dba53a", r: 0.28, m: 0.8 };

// ladrillo de cantos blandos, muy ligero (solo la cara de delante y los costados)
export function brick(w, h, d, b = 0.02) {
  const P = [], N = [], I = [], X = [-1, 1, 1, -1], Y = [-1, -1, 1, 1];
  for (let i = 0; i < 4; i++) { P.push(X[i] * (w / 2 - b), Y[i] * (h / 2 - b), d / 2); N.push(X[i] * 0.12, Y[i] * 0.12, 0.98); }
  for (let i = 0; i < 4; i++) { P.push(X[i] * w / 2, Y[i] * h / 2, d / 2 - b); N.push(X[i] * 0.6, Y[i] * 0.6, 0.53); }
  for (let i = 0; i < 4; i++) { P.push(X[i] * w / 2, Y[i] * h / 2, -d / 2); N.push(X[i] * 0.7, Y[i] * 0.7, 0); }
  I.push(0, 1, 2, 0, 2, 3); for (const o of [0, 4]) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; I.push(o + 4 + i, o + 4 + j, o + i, o + 4 + j, o + j, o + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); return g;
}

// ramita de abeto ligera, de largo 1 hacia +z (agujas de dos caras en V)
let TW = null;
export function twig(P, o) {
  if (!TW) {
    const p = [], n = [], idx = [], c = [], r = rng(3), leaf = (t, a, L, w, up) => {
      const b = [0, 0.12 * Math.sin(PI * t), t], d = [Math.sin(a), up, Math.cos(a)], s = [Math.cos(a), 0, -Math.sin(a)], q = p.length / 3, mid = b.map((v, i) => v + d[i] * L * 0.4);
      p.push(...b, ...mid.map((v, i) => v - s[i] * w), ...mid.map((v, i) => v + s[i] * w), ...b.map((v, i) => v + d[i] * L)); mid[1] += 0;
      n.push(0, 0.9, 0.4, -s[0] * 0.5, 0.85, -s[2] * 0.5, s[0] * 0.5, 0.85, s[2] * 0.5, 0, 0.8, 0.6); idx.push(q, q + 1, q + 3, q, q + 3, q + 2);
      const k = 0.25 + t * 0.55; c.push(mixc("#0b2f22", "#2a7a49", k), mixc("#15492f", "#3f9656", k), mixc("#15492f", "#3f9656", k), mixc("#2f8049", "#86c767", k));
    };
    for (let i = 0; i < 10; i++) { const t = 0.05 + i * 0.09; for (const s of [-1, 1]) leaf(t, s * (1 - 0.4 * t), 0.36 * (1 - 0.35 * t) * (0.9 + r() * 0.2), 0.036, 0.1); if (i % 2) leaf(t, 0.3 * (r() > 0.5 ? 1 : -1), 0.26, 0.034, 0.5); }
    leaf(0.9, 0, 0.2, 0.034, 0.1); TW = { p, n, idx, c };
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(TW.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(TW.n, 3)); g.setIndex(TW.idx);
  let k = 0; const tint = o.tint ?? 1; P.add(g, { ...o, paint: () => ({ c: TW.c[k++].map((v) => v * tint), r: 0.75, f: 0.3 }) });
}
export const bauble = (P, x, y, z, r, color, o = {}) => { P.add(ball(r, 14, 10), { at: [x, y, z], c: color, r: 0.16, m: 0.3, ...o }); P.add(drum(r * 0.2, r * 0.22, r * 0.24, r * 0.04, 8), { at: [x, y + r * 1.05, z], ...GOLD, matrix: o.matrix }); };
export const bulbC = ["#ffcf6a", "#ff5a4a", "#5fd97a", "#5aa8ff", "#ff8ade"];

// guirnalda sobre una curva: ramitas en espiral, bolas, piñas y lucecitas
export function garland(P, pts, { n = 90, len = 0.26, seed = 5, matrix, balls = ["#c8102e", "#e0b13f", "#6b2fa0"], every = 9, lights = true, up = [0, 1, 0], front = [0, 0, 1] } = {}) {
  const c = curve(pts), r = rng(seed), p = new THREE.Vector3(), t = new THREE.Vector3(), F = new THREE.Vector3(...front), Uv = new THREE.Vector3(...up), d = new THREE.Vector3(), q = new THREE.Matrix4();
  P.add(tube(c, 0.035, 40, 6), { c: "#0b2a1e", r: 0.9, matrix });
  for (let i = 0; i < n; i++) {
    const u = (i + r() * 0.6) / n; c.getPointAt(Math.min(0.999, u), p); c.getTangentAt(Math.min(0.999, u), t);
    const a = i * 2.4; d.copy(Uv).multiplyScalar(Math.sin(a) * 0.75 + 0.1).addScaledVector(F, Math.abs(Math.cos(a)) * 0.9 + 0.1).addScaledVector(t, (i % 2 ? 1 : -1) * 0.85).normalize();
    const x = new THREE.Vector3().crossVectors(F, d).normalize(), y = new THREE.Vector3().crossVectors(d, x); q.makeBasis(x, y, d).scale(new THREE.Vector3(1, 1, 1).multiplyScalar(len * (0.8 + r() * 0.45))).setPosition(p); if (matrix) q.premultiply(matrix);
    twig(P, { matrix: q, tint: 0.85 + r() * 0.35 });
    if (i % every === 4) { const s = 0.045 + r() * 0.022; bauble(P, p.x + F.x * 0.1, p.y - 0.045 + F.y * 0.1, p.z + F.z * 0.1, s, balls[Math.floor(r() * balls.length)], { matrix }); }
    if (lights && i % 5 === 2) P.add(ball(0.019, 8, 6), { at: [p.x + F.x * 0.12 + (r() - 0.5) * 0.1, p.y + (r() - 0.35) * 0.13 + F.y * 0.1, p.z + F.z * 0.12], c: bulbC[Math.floor(r() * 5)], r: 0.3, e: 0.75, matrix });
  }
}
export function wreath(P, R, matrix, bow = "#c8102e", seed = 8, dense = 1) {
  const pts = Array.from({ length: 25 }, (_, i) => [Math.sin((i / 24) * PI * 2) * R, Math.cos((i / 24) * PI * 2) * R, 0]);
  garland(P, pts, { n: Math.round(R * 118 * dense), len: 0.13 + R * 0.24, seed, matrix, every: 6, up: [0, 0.6, 0] });
  P.add(bowGeometry(bow, false, 1.2, true), { at: [0, -R * 0.96, 0.13], s: R * 0.52, matrix });
}
export const FLAMES = []; // posición de cada llama de vela (para la luz horneada y el resplandor)
export function candle(P, x, y, z, h, matrix, { r = 0.032, c = "#fff4dc" } = {}) {
  { const v = new THREE.Vector3(x, y + h + 0.035, z).applyMatrix4(matrix ?? new THREE.Matrix4()); FLAMES.push([v.x, v.y, v.z]); }
  P.add(lathe([[0, 0], [r * 1.9, 0], [r * 2, 0.008], [r * 1.5, 0.018], [r * 1.15, 0.022], [r * 1.15, 0.05], [0, 0.05]], 16), { at: [x, y, z], ...GOLD, matrix });
  P.add(lathe([[r, 0.03], [r, h - 0.012], [r * 0.9, h], [r * 0.6, h - 0.008], [0, h - 0.012]], 14), { at: [x, y, z], matrix, paint: (a, b) => ({ c: mixc(c, "#ffc36a", smooth(h * 0.45, h, b) * 0.6), r: 0.6, e: 0.5 * smooth(h * 0.4, h, b) }) });
  P.add(tube([[0, 0, 0], [0.002, 0.02, 0]], 0.0025, 2, 4), { at: [x, y + h - 0.012, z], c: "#2a1a12", matrix });
  P.add(lathe([[0, 0], [0.011, 0.012], [0.014, 0.026], [0.009, 0.048], [0, 0.074]], 10), { at: [x, y + h + 0.004, z], c: "#ffd06a", e: 1, r: 1, matrix });
}
// cojín: panza al centro y puntas pellizcadas
export function pillow(P, w, h, t, o) {
  const f = (s) => sheet(12, 12, (u, v) => { const a = u * 2 - 1, b = v * 2 - 1, k = Math.pow(Math.max(0, (1 - a ** 4) * (1 - b ** 4)), 0.42); return [a * w / 2 * (1 - 0.07 * (1 - b * b)), s * b * h / 2 * (1 - 0.07 * (1 - a * a)), s * k * t]; }, 0.0001);
  for (const s of [1, -1]) P.add(f(s), o);
  const edge = Array.from({ length: 32 }, (_, i) => { const q = i / 8, k = Math.floor(q), u = (q - k) * 2 - 1, e = 1 - 0.07 * (1 - u * u); return [[u, -e], [e, u], [-u, e], [-e, -u]][k]; }).map(([a, b]) => [a * w / 2, b * h / 2, 0]);
  P.add(tube(curve(edge, true), 0.008, 70, 5, true), { ...o, paint: undefined, c: o.trim ?? "#e0b13f", r: 0.6 });
}
export const plaid = (a, b, base = "#a3152c", d1 = "#173f2d", l1 = "#f3e3c2") => { const f = (v, n, w) => smooth(w, w * 0.6, Math.abs(((v * n) % 1 + 1) % 1 - 0.5)); let c = base; c = mixc(c, d1, f(a, 3, 0.2) * 0.6); c = mixc(c, d1, f(b, 3, 0.2) * 0.6); c = mixc(c, l1, f(a + 0.17, 3, 0.03) * 0.8); return mixc(c, l1, f(b + 0.17, 3, 0.03) * 0.8); };
export function flakeAt(u, v) { const r = Math.hypot(u, v), a = Math.atan2(v, u), k = ((a / (PI / 3)) % 1 + 1) % 1, da = Math.abs(k - 0.5) * 2; const arm = r < 0.95 && (1 - da) * r < 0.1 ? 1 : 0; return Math.max(1 - Math.min(1, ((1 - da) * r) / 0.11), Math.abs(r - 0.5) < 0.07 && da > 0.45 ? 1 : 0) * (r < 1 ? 1 : 0) * (arm || 1); }
// calcetín esculpido, con puño de borreguito
export function stocking(P, matrix, c1, c2, kind, seed = 1) {
  const q = new Part("c"), leg = S(0.06, cap(0, -0.02, 0, 0.0, -0.3, 0, 0.118, 0.112), cap(0, -0.3, 0, 0.035, -0.43, 0, 0.112, 0.115), cap(0.035, -0.43, 0, 0.19, -0.5, 0, 0.11, 0.09));
  const f = squash(leg, [0, 0, 0], 1, 1, 0.62), wool = (c) => (x, y) => ({ c: mixc(c, "#000", 0.1 * (0.5 + 0.5 * Math.sin(y * 260))), r: 0.9, f: 0.7 }), B = { min: [-0.17, -0.66, -0.12], max: [0.34, 0.12, 0.12], h: 0.0105 };
  q.sdf(f, { ...B, tris: 1100, paint: wool(c1) });
  // talón, puntera, franjas y dibujos son piezas propias un pelo más gruesas: el borde del color queda nítido
  const over = (cut, tris, o = {}, t = 0.006, c = c2) => q.sdf((x, y, z) => Math.max(f(x, y, z) - t, cut(x, y, z)), { ...B, tris, paint: wool(c), ...o });
  over((x, y) => Math.hypot(x + 0.075, y + 0.485) - 0.105, 220); over((x, y) => 0.195 - x + 0.15 * (y + 0.5), 260);
  const near = { min: [-0.12, -0.34, 0.01], max: [0.12, -0.08, 0.11], h: 0.0072 };
  if (kind === "copos") { const seg = (px, py, bx, by) => { const t = Math.min(1, Math.max(0, (px * bx + py * by) / (bx * bx + by * by))); return Math.hypot(px - bx * t, py - by * t); }; over((x, y, z) => { let u = x, v = y + 0.2, d = 1; const a = ((Math.atan2(v, u) + PI * 2 + PI / 6) % (PI / 3)) - PI / 6, r = Math.hypot(u, v); u = Math.cos(a) * r; v = Math.abs(Math.sin(a) * r); d = Math.min(seg(u, v, 0.078, 0), seg(u - 0.04, v, 0.022, 0.026)); return Math.max(d - 0.0085, 0.01 - z); }, 620, near, 0.008); for (const y0 of [-0.095, -0.315]) over((x, y) => Math.abs(y - y0) - 0.011, 200); }
  else if (kind === "rayas") for (const y0 of [-0.1, -0.185, -0.27, -0.355]) over((x, y) => Math.abs(y - y0 - x * 0.12) - 0.02, 230);
  else { over((x, y, z) => Math.max((((x * 13.5) ** 2 + ((y + 0.215) * 13.5 - Math.sqrt(Math.abs(x * 13.5)) * 0.8) ** 2) - 0.95) * 0.03, 0.01 - z), 420, near, 0.009); for (const y0 of [-0.09, -0.325]) over((x, y) => Math.abs(y - y0) - 0.012, 200); }
  const cuff = (x, y, z) => box(0, 0.045, 0, 0.142, 0.062, 0.09, 0.055)(x, y, z) - 0.02 * noise(x * 38, y * 38, z * 38, seed);
  q.sdf(cuff, { min: [-0.18, -0.05, -0.13], max: [0.18, 0.14, 0.13], h: 0.0115, tris: 620, c: "#fffaf2", r: 1, f: 1 });
  q.add(new THREE.TorusGeometry(0.035, 0.007, 6, 12), { at: [-0.1, 0.13, 0], c: c2, r: 0.8 });
  P.merge(q, matrix);
}
export const foliage = (P, x, y, z, R, matrix, red = "#c8142e", seed = 2) => { // flor de Pascua
  const r = rng(seed), leaf = (L, w) => sheet(4, 2, (u, v) => [(v * 2 - 1) * w * Math.sin(PI * Math.min(1, u * 0.86 + 0.1)), 0.24 * L * Math.sin(PI * u * 0.8) + 0.02 * (1 - Math.abs(v * 2 - 1)), u * L], 0.003);
  for (let i = 0; i < 26; i++) { const g = i < 10, a = i * 2.4, L = R * (g ? 0.95 : 0.8 - (i - 10) * 0.025) * (0.85 + r() * 0.3); P.add(leaf(L, L * 0.27), { at: [x, y + (g ? 0 : 0.03 + (i - 10) * 0.006), z], rot: [g ? 0.1 : -0.12 - (i - 10) * 0.035, a, 0], matrix, paint: (q, b, c) => ({ c: g ? mixc("#174d31", "#3e8a4b", c / L) : mixc(mixc(red, "#6b0818", 0.5), red, c / L), r: 0.65, f: 0.3 }) }); }
  for (let i = 0; i < 6; i++) P.add(ball(0.011, 6, 5), { at: [x + Math.cos(i) * 0.018, y + 0.13, z + Math.sin(i) * 0.018], c: "#ffd24a", matrix });
};
