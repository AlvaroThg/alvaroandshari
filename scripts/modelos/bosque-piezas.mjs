// Bosque nevado: cabaña de troncos, puente, trineo con regalos, pinos cargados de nieve, rocas, acebos y montañas.
// Coordenadas de la escena: el árbol en el centro, +z hacia la cámara inicial.
import * as THREE from "three";
import { S, sub, ell, cap, box, sph, chain, squash, rot, noise, fbm, rng, smooth, mix, clamp } from "./sdf.mjs";
import { Part, rbox, ball, lathe, drum, tube, curve, extrude, shape, mixc } from "./taller.mjs";
import { M, GOLD, garland, wreath, twig, bulbC, bowGeometry } from "./decoracion.mjs";
import { LUZ, riverZ, RIVER, CABIN, BRIDGE } from "./luz-exterior.mjs";
const PI = Math.PI, H = LUZ.bosque.ground, SNOW = "#ffffff", hyp = Math.hypot;
const snowy = (base, o = {}) => (x, y, z, a, b, c) => { const k = smooth(o.lo ?? 0.35, o.hi ?? 0.6, b + 0.25 * (noise(x * 6, y * 6, z * 6, 3) - 0.5)); return { c: mixc(typeof base === "function" ? base(x, y, z, a, b, c) : base, SNOW, k), r: 0.9, f: 0.3 }; };
const bark = (c1 = "#5b3a24", c2 = "#8a5c39") => (x, y, z) => mixc(c1, c2, clamp(fbm(x * 9, y * 9, z * 9, 4, 2) * 1.6 - 0.3));

// ---------- pinos: pisos de ramas caídas en punta, con nieve gruesa encima ----------
export function pine(P, h, R, n, seed, vox, snowT = 1) {
  const r = rng(seed), y0 = h * 0.1, T = Array.from({ length: n }, (_, i) => { const u = i / n, b = y0 + (h - y0) * (1 - Math.pow(1 - u, 1.12)) * 0.98; return { b, a: Math.min(h, b + (h - y0) * (0.44 - 0.12 * u)), R: R * Math.pow(1 - u * 0.86, 1.05) * (0.95 + r() * 0.1), k: Math.max(5, Math.round(9 - u * 4)), f: r() * 6, ox: (r() - 0.5) * 0.05 * R, oz: (r() - 0.5) * 0.05 * R }; });
  const tier = (q, x, y, z) => {
    const px = x - q.ox, pz = z - q.oz, p = hyp(px, pz), t = clamp((q.a - y) / (q.a - q.b)), th = Math.atan2(px, pz) + 0.12 * Math.sin(y * 5 / R + q.f), l = Math.pow(Math.abs(Math.cos((th * q.k) / 2 + q.f)), 0.62), e = smooth(0.12, 0.85, t), rad = q.R * (0.04 + 0.96 * Math.pow(t, 1.18)) * (1 - 0.36 * (1 - l) * e), low = q.b + q.R * 0.3 * (1 - l) + 0.42 * Math.max(0, q.R * (1 - 0.36 * (1 - l)) - p) - q.R * 0.06 * l;
    return { d: Math.max(p - rad, low - y) * 0.52, t, l, p, rad };
  };
  const snowAt = (g, x, y, z) => smooth(0.52, 0.8, g.l + 0.6 * (noise(x * 4.2 / R, y * 4.2 / R, z * 4.2 / R, seed) - 0.5)) * smooth(0.05, 0.2, g.t) * smooth(1.0, 0.86, g.t);
  const best = (x, y, z) => { let m = null; for (const q of T) { if (y > q.a + 0.3 * R || y < q.b - 0.5 * R) continue; const g = tier(q, x, y, z); if (!m || g.d < m.d) { m = g; } } return m; };
  const f = (x, y, z) => { let d = Math.max(hyp(x, z) - h * 0.022 * (1.5 - y / h), y - h * 0.5, -y); for (const q of T) { if (y > q.a + 0.12 * R) { d = Math.min(d, hyp(Math.max(0, hyp(x, z) - 0.1), y - q.a)); continue; } if (y < q.b - 0.3 * R) { d = Math.min(d, Math.max(q.b - 0.12 * R - y, 0.05)); continue; } const g = tier(q, x, y, z); d = Math.min(d, g.d - 0.055 * R * snowT * snowAt(g, x, y, z)); } return d; };
  P.sdf(f, { min: [-R * 1.12, -0.02, -R * 1.12], max: [R * 1.12, h + 0.12, R * 1.12], h: vox, tris: 1e9, paint: (x, y, z, a, b) => {
    const g = best(x, y, z); if (!g || (hyp(x, z) < h * 0.04 && y < y0 + 0.1)) return { c: mixc("#4a2f1e", "#77502f", noise(x * 20, y * 5, z * 20)), r: 0.95 };
    const s = snowT * snowAt(g, x, y, z) * smooth(-0.1, 0.25, b), u = clamp(g.p / R), n2 = noise(x * 9, y * 9, z * 9, 2);
    return { c: mixc(mixc(mixc("#0f3b2c", "#2f7a4c", clamp(u * 1.1 + n2 * 0.35 - 0.1)), "#7fb878", smooth(0.86, 1, g.t) * g.l * 0.5), mixc("#e8f0ff", "#ffffff", clamp(0.5 + b * 0.5)), smooth(0.35, 0.6, s)), r: s > 0.5 ? 0.85 : 0.75, f: 0.5 }; } });
}
const spots = () => {
  const r = rng(77), out = { A: [], B: [], C: [], D: [] }, all = [], ok = (x, z, gap) => Math.abs(z - riverZ(x)) > RIVER + 1.35 && hyp(x - CABIN.x, z - CABIN.z) > 4.6 && !(Math.abs(x + 1.4) < 1.9 && z < -4 && z > -14.5) && hyp(x + 5.6, z + 5.2) > 3.0 && hyp(x + 8, z + 4) > 1.8 && !(z > 1 && z < 9 && Math.abs(x) < 5.6) && !(x > 1.4 && x < 5.4 && z > -13.6 && z < -10.6) && all.every((q) => hyp(q[0] - x, q[1] - z) > gap);
  for (let i = 0; i < 6000 && all.length < 66; i++) { const a = r() * PI * 2, d = 7.0 + Math.pow(r(), 0.75) * 15, x = Math.sin(a) * d, z = -Math.cos(a) * d, k = r(), kind = d < 8.4 ? (k < 0.5 ? "D" : "C") : k < 0.34 ? "A" : k < 0.66 ? "B" : k < 0.86 ? "C" : "D"; if (!ok(x, z, { A: 2.3, B: 2.3, C: 1.7, D: 1.2 }[kind])) continue; all.push([x, z]); out[kind].push([x, H(x, z) - 0.06, z, (Math.floor(r() * 3) - 1) * 0.35, 0.85 + r() * 0.4]); }
  const far = []; for (let i = 0; i < 9000 && far.length < 230; i++) { const a = r() * PI * 2, d = 22 + r() * 30, x = Math.sin(a) * d, z = -Math.cos(a) * d; if (Math.abs(z - riverZ(x)) < 3 || noise(x * 0.12, 0, z * 0.12, 6) < 0.36 || far.some((q) => hyp(q[0] - x, q[2] - z) < 1.7)) continue; far.push([x, H(x, z) - 0.1, z, 0, 0.9 + r() * 0.75]); }
  return { ...out, far };
};
const AT = spots();
export const INSTANCES = {
  pinoA: { build: (P) => pine(P, 4.9, 1.38, 7, 11, 0.062), tris: 1750, at: AT.A },
  pinoB: { build: (P) => pine(P, 3.7, 1.42, 5, 5, 0.056), tris: 1450, at: AT.B },
  pinoC: { build: (P) => pine(P, 2.5, 0.98, 5, 23, 0.042), tris: 1050, at: AT.C },
  pinoD: { build: (P) => pine(P, 1.25, 0.56, 4, 31, 0.025), tris: 620, at: AT.D },
  lejano: { build: (P) => pine(P, 3.9, 1.3, 5, 8, 0.085, 1.2), tris: 230, err: 0.3, at: AT.far },
};

// ---------- cabaña ----------
function cabin(P) {
  const base = H(CABIN.x, CABIN.z), W = M(CABIN.x, base, CABIN.z, 0, CABIN.rot, 0), q = new Part("c"), r = rng(5), w = 3.7, d = 3.1, lr = 0.135, n = 8, top = n * lr * 1.9 + 0.12;
  const log = (L, at, ry, k) => { const c1 = mixc("#7a4a2a", "#a86f42", r()), g = lathe([[0, -L / 2], [lr * 0.86, -L / 2], [lr, -L / 2 + 0.03], [lr * (0.98 + r() * 0.06), 0], [lr, L / 2 - 0.03], [lr * 0.86, L / 2], [0, L / 2]], 12); g.rotateZ(PI / 2); q.add(g, { at, rot: [0, ry, 0], paint: (x, y, z) => (Math.abs(x) > L / 2 - 0.008 ? { c: mixc("#e2b67e", "#b9814c", 0.5 + 0.5 * Math.sin(hyp(y, z) * 110)), r: 0.9 } : { c: mixc(c1, "#4e2e1a", 0.55 * noise(x * 2, y * 30, z * 30, k)), r: 0.85 }) }); };
  for (let i = 0; i < n; i++) { const y = 0.12 + i * lr * 1.9; for (const s of [-1, 1]) { log(w + 0.62, [0, y, (s * d) / 2], 0, i); log(d + 0.62, [(s * w) / 2, y + lr * 0.95, 0], PI / 2, i + 20); } }
  // hastiales de tablas, con ventanita redonda
  const rise = 1.62, half = w / 2 + 0.05; for (const s of [-1, 1]) for (let i = 0; i < 17; i++) { const x = -half + (i + 0.5) * ((half * 2) / 17), hh = rise * (1 - Math.abs(x) / half) + 0.05; q.add(rbox((half * 2) / 17 - 0.012, hh, 0.09, 0.015, 1), { at: [x, top + hh / 2, (s * d) / 2], c: mixc("#8a5a35", "#b9824f", r()), r: 0.85 }); }
  q.add(new THREE.TorusGeometry(0.27, 0.055, 8, 28), { at: [0, top + 0.62, d / 2 + 0.06], c: "#f6ead2", r: 0.6 }); q.add(new THREE.CircleGeometry(0.26, 24), { at: [0, top + 0.62, d / 2 + 0.055], c: "#ffc65c", e: 0.85, r: 0.5 }); for (const a of [0, PI / 2]) q.add(rbox(0.54, 0.035, 0.03, 0.01, 1), { at: [0, top + 0.62, d / 2 + 0.07], rot: [0, 0, a], c: "#f6ead2" });
  // puerta con corona, farol y escalones
  const zf = d / 2 + lr; q.add(rbox(1.12, 2.02, 0.12, 0.02), { at: [0, 1.0, zf - 0.02], c: "#f6ead2", r: 0.7 }); for (let i = 0; i < 5; i++) q.add(rbox(0.172, 1.8, 0.08, 0.018), { at: [-0.36 + i * 0.18, 0.95, zf + 0.05], c: mixc("#a01f2c", "#c4303c", r()), r: 0.6 }); q.add(ball(0.045, 12, 9), { at: [0.34, 0.92, zf + 0.12], ...GOLD });
  wreath(q, 0.24, M(0, 1.36, zf + 0.11), "#e0b13f", 9, 1.3);
  for (let i = 0; i < 2; i++) q.add(rbox(1.7 - i * 0.2, 0.16, 0.42, 0.05), { at: [0, 0.02 - i * 0.12 + 0.02, zf + 0.35 + i * 0.36], paint: snowy(bark("#6b4a33", "#9a6c48")) });
  // ventanas con luz, contraventanas y jardinera
  for (const s of [-1, 1]) { const x = s * 1.18, y = 1.18, L = M(x, y, zf); q.add(rbox(0.82, 0.9, 0.1, 0.02), { c: "#f6ead2", r: 0.7, matrix: L }); q.add(new THREE.PlaneGeometry(0.66, 0.74), { at: [0, 0, 0.052], matrix: L, paint: (a, b) => ({ c: mixc("#ffb648", "#ffe39a", smooth(-0.35, 0.3, b + 0.1 * Math.sin(a * 9))), e: 0.9, r: 0.4 }) }); for (const [a, b, c, e] of [[0.035, 0.74, 0, 0], [0.66, 0.035, 0, 0.02]]) q.add(rbox(a, b, 0.03, 0.01, 1), { at: [c, e, 0.065], c: "#f6ead2", matrix: L });
    for (const t of [-1, 1]) q.add(rbox(0.26, 0.86, 0.06, 0.02), { at: [t * 0.56, 0, 0.03], c: "#1f6b46", r: 0.6, matrix: L }); q.add(rbox(0.94, 0.16, 0.22, 0.03), { at: [0, -0.54, 0.12], c: "#7a4a2a", r: 0.85, matrix: L }); garland(q, [[-0.42, -0.44, 0.15], [0, -0.43, 0.18], [0.42, -0.44, 0.15]], { n: 26, len: 0.17, seed: 3 + s, matrix: L, every: 5 }); }
  for (const s of [-1, 1]) { const L = M(s * 0.74, 1.62, zf + 0.12); q.add(tube([[0, 0.14, -0.08], [0, 0.17, 0.02], [0, 0.1, 0.05]], 0.012, 8, 5), { c: "#2a2422", r: 0.5, matrix: L }); q.add(drum(0.055, 0.06, 0.13, 0.01, 8), { at: [0, 0, 0.05], c: "#ffd27a", e: 1, matrix: L }); q.add(lathe([[0.075, 0.06], [0.05, 0.1], [0, 0.12]], 8), { at: [0, 0, 0.05], c: "#2a2422", r: 0.5, matrix: L }); }
  // tejado de madera y nieve gruesa con carámbanos
  const slope = Math.atan2(rise, half), over = 0.5, len = hyp(half, rise) + over, zl = d + 1.15; for (const s of [-1, 1]) { const L = new THREE.Matrix4().makeTranslation(0, top + rise + 0.09, 0).multiply(new THREE.Matrix4().makeRotationZ(-s * slope)); q.add(rbox(len, 0.09, zl, 0.02), { at: [(s * len) / 2, 0, 0], matrix: L, c: "#5b3a24", r: 0.9 }); for (const zz of [-1, 1]) q.add(rbox(len + 0.02, 0.17, 0.07, 0.02), { at: [(s * len) / 2, -0.02, (zz * zl) / 2], matrix: L, c: "#a86f42", r: 0.8 }); }
  const slab = (s) => rot(box(s * len * 0.5, 0.15, 0, len * 0.5 + 0.05, 0.13, zl / 2 + 0.05, 0.12), [0, 0, 0], 0, 0, -s * slope), roof = S(0.16, slab(-1), slab(1));
  q.sdf((x, y, z) => roof(x, y - top - rise - 0.09, z) - 0.075 * noise(x * 2.1, y * 2.1, z * 2.1, 4) - 0.02 * noise(x * 7, y * 7, z * 7, 6), { min: [-half - 0.75, top - 0.75, -zl / 2 - 0.3], max: [half + 0.75, top + rise + 0.6, zl / 2 + 0.3], h: 0.056, tris: 3200, c: SNOW, r: 0.9, f: 0.4 });
  for (const s of [-1, 1]) for (let i = 0; i < 19; i++) { const z = -zl / 2 + 0.1 + (i / 18) * (zl - 0.2), l = 0.1 + r() * 0.2, X = s * Math.cos(slope) * (len + 0.02), Y = top + rise + 0.09 - Math.sin(slope) * len; q.add(new THREE.ConeGeometry(0.022 + l * 0.05, l, 6), { at: [X, Y - l / 2 + 0.03, z], rot: [PI, 0, 0], c: "#dcefff", r: 0.12, f: 0.4 }); }
  // lucecitas en el alero de la fachada
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { const u = (i + 0.4) / 13, x = s * u * Math.cos(slope) * len, y = top + rise - u * Math.sin(slope) * len - 0.12 - 0.035 * Math.sin(u * 40) ** 2; q.add(ball(0.034, 8, 6), { at: [x, y, zl / 2 + 0.06], c: bulbC[i % 5], e: 0.9, r: 0.3 }); }
  // chimenea de piedra
  for (let k = 0; k < 9; k++) for (let j = 0; j < 4; j++) { const a = (j / 4) * PI * 2 + (k % 2) * 0.4; q.add(rbox(0.36, 0.23, 0.3, 0.07), { at: [-1.02 + Math.cos(a) * 0.17, top + 0.35 + k * 0.215, -0.5 + Math.sin(a) * 0.17], rot: [0, -a + (r() - 0.5) * 0.2, 0], c: mixc("#7f7a80", "#aba39c", r()), r: 0.9 }); }
  q.sdf((x, y, z) => ell(-1.02, top + 2.3, -0.5, 0.42, 0.13, 0.42)(x, y, z) - 0.05 * noise(x * 6, y * 6, z * 6), { min: [-1.6, top + 2.05, -1.1], max: [-0.45, top + 2.6, 0.1], h: 0.05, tris: 260, c: SNOW, r: 0.9 });
  // leña apilada, barril y pala
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5 - i; j++) { const g = drum(0.105, 0.105, 0.62, 0.015, 10); g.rotateX(PI / 2); q.add(g, { at: [1.42 + (j + i * 0.5) * 0.215 - 0.0, 0.1 + i * 0.185, zf + 0.42], paint: (x, y, z) => (Math.abs(z) > 0.3 ? { c: mixc("#e6bd88", "#b98350", 0.5 + 0.5 * Math.sin(hyp(x, y) * 130)), r: 0.9 } : { c: bark()(x + i, y + j, z), r: 0.95 }) }); }
  q.sdf((x, y, z) => ell(1.86, 1.0, zf + 0.42, 0.3, 0.09, 0.32)(x, y, z) - 0.05 * noise(x * 6, y * 6, z * 6), { min: [1.4, 0.82, zf], max: [2.32, 1.2, zf + 0.85], h: 0.045, tris: 200, c: SNOW, r: 0.9 });
  { const L = M(-1.78, 0, zf + 0.45); q.add(lathe([[0, 0], [0.2, 0], [0.25, 0.25], [0.25, 0.42], [0.2, 0.66], [0.17, 0.66], [0.16, 0.6], [0, 0.6]], 18), { matrix: L, paint: (x, y, z) => ({ c: Math.abs(y - 0.16) < 0.03 || Math.abs(y - 0.5) < 0.03 ? "#3a3433" : mixc("#7a4a2a", "#a86f42", 0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 12)), r: 0.8 }) }); for (let i = 0; i < 9; i++) twig(q, { matrix: new THREE.Matrix4().multiplyMatrices(L, M(0, 0.6, 0, -1.1 + 0.2 * r(), i * 0.7, 0, 0.42)) }); q.add(bowGeometry("#c4122c", false, 1, false), { at: [0, 0.4, 0.26], s: 0.17, matrix: L }); }
  // nieve acumulada al pie de las paredes
  q.sdf((x, y, z) => { const dx = Math.max(Math.abs(x) - w / 2 - 0.1, 0), dz = Math.max(Math.abs(z) - d / 2 - 0.1, 0), k = hyp(dx, dz), door = smooth(0.95, 0.6, Math.abs(x)) * smooth(d / 2 - 0.2, d / 2, z); return (y - (0.34 * Math.exp(-k * 2.4) * (0.6 + 0.9 * noise(x * 1.6, 0, z * 1.6, 3)) * (1 - door) - 0.06)) * 0.75; }, { min: [-2.9, -0.12, -2.6], max: [2.9, 0.62, 2.6], h: 0.075, tris: 900, c: SNOW, r: 0.9 });
  P.merge(q, W);
}

// ---------- puente ----------
function bridge(P) {
  const { x: bx, z: bz } = BRIDGE, L = 2.55, q = new Part("p"), r = rng(9), y0 = H(bx, bz + L), y1 = H(bx, bz - L), arc = (t) => mix(y0, y1, t) + 0.1 + 0.62 * Math.sin(PI * t), zt = (t) => L - 2 * L * t, pitch = (t) => Math.atan2(arc(t + 0.01) - arc(t - 0.01), 2 * L * 0.02), N = 21;
  for (let i = 0; i < N; i++) { const t = (i + 0.5) / N; q.add(rbox(1.42 + (r() - 0.5) * 0.08, 0.075, (2 * L) / N - 0.018, 0.018), { at: [(r() - 0.5) * 0.03, arc(t), zt(t)], rot: [pitch(t), 0, 0], paint: (x, y, z) => { const k = smooth(0.3, 0.55, Math.abs(x) + 0.35 * noise(x * 3 + i, 1, z * 3, 2) - 0.02); return { c: mixc(mixc("#7a4a2a", "#a86f42", noise(x * 3, i, z * 20)), SNOW, y > 0.02 ? k : 0), r: 0.9 }; } }); }
  for (const s of [-1, 1]) {
    q.add(tube(Array.from({ length: 12 }, (_, i) => [s * 0.62, arc(i / 11) - 0.13, zt(i / 11)]), 0.075, 26, 8), { c: "#6b4226", r: 0.9 });
    const posts = [0.03, 0.27, 0.5, 0.73, 0.97]; posts.forEach((t, i) => { const y = arc(t), z = zt(t); q.add(drum(0.052, 0.06, 0.95, 0.014, 10), { at: [s * 0.7, y + 0.36, z], paint: (a, b, c) => ({ c: bark()(a, b + i, c), r: 0.9 }) }); q.sdf((a, b, c) => ell(s * 0.7, y + 0.86, z, 0.105, 0.062, 0.105)(a, b, c) - 0.02 * noise(a * 12, b * 12, c * 12), { min: [s * 0.7 - 0.16, y + 0.75, z - 0.16], max: [s * 0.7 + 0.16, y + 0.98, z + 0.16], h: 0.026, tris: 90, c: SNOW, r: 0.9 }); });
    q.add(tube(Array.from({ length: 12 }, (_, i) => [s * 0.7, arc(0.03 + (i / 11) * 0.94) + 0.7, zt(0.03 + (i / 11) * 0.94)]), 0.045, 30, 8), { paint: (a, b, c, d, e) => ({ c: mixc(bark()(a, b, c), SNOW, smooth(0.35, 0.75, e)), r: 0.9 }) });
    q.add(tube(Array.from({ length: 12 }, (_, i) => [s * 0.7, arc(0.03 + (i / 11) * 0.94) + 0.36, zt(0.03 + (i / 11) * 0.94)]), 0.028, 26, 6), { c: "#7a4a2a", r: 0.9 });
    const drape = []; for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) { const t = posts[i] + ((posts[i + 1] - posts[i]) * k) / 5; drape.push([s * 0.75, arc(t) + 0.72 - 0.17 * Math.sin((k / 5) * PI), zt(t)]); } garland(q, drape, { n: 66, len: 0.17, seed: 4 + s, every: 12, front: [s, 0, 0] });
    for (const t of [0.03, 0.97]) q.add(bowGeometry("#c4122c", false, 1, false), { at: [s * 0.8, arc(t) + 0.66, zt(t)], rot: [0, (s * PI) / 2, 0], s: 0.15 });
  }
  P.merge(q, M(bx, 0, 0, 0, 0, 0)); for (let i = 2; i < P.p.length; i += 3) P.p[i] += bz;
}

// ---------- trineo ----------
export const SLEIGH = { x: -5.55, z: -5.3, rot: -1.95 };
function sleigh(P) {
  const q = new Part("s"), W = 0.44, side = shape((s) => { s.moveTo(-0.92, 0.42); s.bezierCurveTo(-0.95, 0.78, -1.02, 0.98, -1.0, 1.2); s.bezierCurveTo(-0.98, 1.32, -0.78, 1.3, -0.74, 1.16); s.bezierCurveTo(-0.66, 0.92, -0.42, 0.78, -0.12, 0.76); s.bezierCurveTo(0.22, 0.75, 0.42, 0.78, 0.62, 0.92); s.bezierCurveTo(0.78, 1.04, 0.94, 1.08, 1.06, 0.98); s.bezierCurveTo(1.16, 0.88, 1.1, 0.74, 0.98, 0.74); s.bezierCurveTo(0.94, 0.52, 0.72, 0.34, 0.42, 0.32); s.lineTo(-0.6, 0.32); s.quadraticCurveTo(-0.86, 0.32, -0.92, 0.42); });
  const red = (x, y) => ({ c: mixc("#8f0f22", "#d11f35", smooth(0.3, 1.0, y)), r: 0.28, f: 0.3 });
  for (const s of [-1, 1]) { q.add(extrude(side, 0.05, 0.012, 2, 14), { at: [0, 0, s * W - 0.025], paint: red }); const pts = side.getPoints(14).map((p) => [p.x, p.y, s * (W + 0.03)]); q.add(tube(curve(pts, true), 0.02, 120, 6, true), { ...GOLD });
    // voluta dorada y campanitas
    q.add(tube(Array.from({ length: 24 }, (_, i) => { const a = i * 0.42, R = 0.17 * (1 - i / 26); return [-0.05 + Math.cos(a) * R + i * 0.012, 0.54 + Math.sin(a) * R, s * (W + 0.034)]; }), 0.011, 50, 5), { ...GOLD });
    for (let i = 0; i < 5; i++) q.add(ball(0.026, 10, 8), { at: [-0.44 + i * 0.22, 0.745 - 0.02 * Math.sin((i / 4) * PI), s * (W + 0.05)], ...GOLD });
    // patines con la punta enroscada
    q.add(tube([[-1.02, 0.045, s * W], [-0.5, 0.03, s * W], [0.5, 0.03, s * W], [0.98, 0.07, s * W], [1.26, 0.24, s * W], [1.32, 0.46, s * W], [1.2, 0.58, s * W], [1.08, 0.5, s * W], [1.13, 0.4, s * W]], 0.028, 60, 7), { c: "#e0b13f", r: 0.25, m: 0.8 }); for (const x of [-0.62, 0.5]) q.add(tube([[x, 0.03, s * W], [x + 0.03, 0.2, s * W * 0.96], [x, 0.35, s * W * 0.9]], 0.022, 8, 6), { ...GOLD }); }
  q.add(rbox(1.72, 0.05, W * 2, 0.02), { at: [0.05, 0.35, 0], c: "#7a4a2a", r: 0.8 }); q.add(rbox(0.05, 0.62, W * 2, 0.02), { at: [-0.9, 0.86, 0], rot: [0, 0, 0.13], paint: red }); q.add(rbox(0.05, 0.4, W * 2, 0.02), { at: [0.86, 0.62, 0], rot: [0, 0, -0.5], paint: red });
  q.add(rbox(0.42, 0.13, W * 1.9, 0.06, 3), { at: [0.24, 0.62, 0], c: "#f3e2c2", r: 0.9, f: 0.8 }); q.add(rbox(0.1, 0.42, W * 1.9, 0.045, 3), { at: [0.05, 0.86, 0], rot: [0, 0, 0.14], c: "#f3e2c2", r: 0.9, f: 0.8 });
  // saco lleno de regalos
  q.sdf((x, y, z) => S(0.12, ell(-0.47, 0.72, 0, 0.36, 0.4, 0.36), ell(-0.45, 1.12, 0, 0.23, 0.2, 0.23))(x, y, z) - 0.022 * Math.sin(Math.atan2(z, x + 0.46) * 9 + y * 3) * smooth(0.7, 1.15, y) - 0.03 * noise(x * 5, y * 5, z * 5), { min: [-0.95, 0.28, -0.45], max: [0.0, 1.42, 0.45], h: 0.032, tris: 1300, paint: (x, y, z) => ({ c: mixc("#7a4b22", "#c08a4e", 0.4 + 0.6 * noise(x * 9, y * 9, z * 9)), r: 0.95, f: 0.6 }) });
  q.add(new THREE.TorusGeometry(0.215, 0.022, 7, 26), { at: [-0.45, 1.13, 0], rot: [PI / 2, 0, 0], ...GOLD });
  const gift = (x, y, z, w, h, d, a, tilt, c, rb) => { const L = M(x, y, z, tilt, a, tilt * 0.6); q.add(rbox(w, h, d, 0.012, 2), { c, r: 0.5, matrix: L }); q.add(rbox(w + 0.01, h + 0.01, d * 0.18, 0.006, 1), { c: rb, r: 0.4, matrix: L }); q.add(rbox(w * 0.18, h + 0.012, d + 0.01, 0.006, 1), { c: rb, r: 0.4, matrix: L }); q.add(bowGeometry(rb, false, 0.6, false), { at: [0, h / 2 + 0.03, 0], rot: [-1.2, 0, 0], s: Math.min(w, d) * 0.48, matrix: L }); };
  gift(-0.52, 1.34, 0.06, 0.25, 0.22, 0.24, 0.4, 0.2, "#1f7a4a", "#f3d27a"); gift(-0.32, 1.28, -0.13, 0.2, 0.26, 0.19, -0.3, -0.25, "#6b2fa0", "#ffe9b0"); gift(-0.6, 1.24, -0.2, 0.2, 0.2, 0.2, 0.9, -0.3, "#f6ead2", "#c4122c"); gift(0.5, 0.49, 0.12, 0.34, 0.24, 0.3, 0.3, 0, "#2a5fa5", "#ffffff"); gift(0.24, 0.8, -0.18, 0.28, 0.2, 0.28, -0.4, 0, "#c4122c", "#f3d27a");
  { const cane = (x, z, a) => q.add(tube([[x, 1.1, z], [x + 0.02, 1.42, z], [x + 0.05, 1.56, z], [x + 0.13, 1.6, z], [x + 0.19, 1.53, z], [x + 0.18, 1.46, z]], 0.024, 30, 8), { matrix: M(0, 0, 0, a, 0, 0), paint: (c, b, e) => ({ c: ((b * 9 + (c - x) * 5) % 1 + 1) % 1 < 0.45 ? "#d01232" : "#fffaf2", r: 0.25 }) }); cane(-0.42, 0.19, 0.06); }
  // nieve en el borde y al pie
  q.sdf((x, y, z) => S(0.05, ell(-0.86, 1.3, 0, 0.13, 0.05, W + 0.03), ell(1.0, 1.04, W, 0.13, 0.04, 0.07), ell(1.0, 1.04, -W, 0.13, 0.04, 0.07))(x, y, z) - 0.03 * noise(x * 9, y * 9, z * 9), { min: [-1.1, 0.95, -0.6], max: [1.25, 1.45, 0.6], h: 0.035, tris: 420, c: SNOW, r: 0.9 });
  P.merge(q, M(SLEIGH.x, H(SLEIGH.x, SLEIGH.z) - 0.03, SLEIGH.z, 0, SLEIGH.rot - PI / 2, 0));
}

// ---------- rocas, acebos, tronco caído, setas y farolitos ----------
const rock = (P, x, z, s, seed) => { const y = H(x, z), r = rng(seed), kx = 0.8 + r() * 0.5, kz = 0.8 + r() * 0.5, f = (a, b, c) => ell(0, 0.18 * s, 0, 0.5 * s * kx, 0.4 * s, 0.5 * s * kz)(a, b, c) - s * 0.2 * (fbm(a * 2.2 / s, b * 2.2 / s, c * 2.2 / s, seed, 2) - 0.5) - s * 0.075 * smooth(0.36, 0.52, b / s) * smooth(0, 0.1, b), q = new Part("r"); q.sdf(f, { min: [-0.85 * s, -0.3 * s, -0.85 * s], max: [0.85 * s, 0.85 * s, 0.85 * s], h: s * 0.075, tris: 300, paint: (a, b, c, d, e) => ({ c: mixc(mixc("#6c7284", "#a3a6b0", fbm(a * 4, b * 4, c * 4, seed, 2) * 1.4 - 0.2), SNOW, smooth(0.42, 0.62, e + 0.3 * (noise(a * 6, b * 6, c * 6) - 0.5))), r: 0.9, f: 0.2 }) }); P.merge(q, M(x, y - 0.06 * s, z, 0, r() * 6, 0)); };
function rocks(P) { const r = rng(14); for (let i = 0; i < 19; i++) { const x = -15 + i * 1.72 + (r() - 0.5) * 1.1, s = i % 2 ? 1 : -1; if (Math.abs(x - BRIDGE.x) < 1.6) continue; rock(P, x, riverZ(x) + s * (RIVER + 0.25 + r() * 0.75), 0.42 + r() * 0.7, 20 + i); } for (const [x, z, s] of [[7.1, -4.8, 0.8], [7.7, -4.3, 0.5], [-7.4, 2.9, 0.75], [6.9, 4.9, 0.9], [-3.6, 7.8, 0.7], [-10.4, -1.0, 0.9], [11.2, 0.6, 1.1]]) rock(P, x, z, s, 60 + Math.round(x * 3)); }
function bushes(P) { const r = rng(21); for (const [x, z, s] of [[-7.0, 1.4, 0.75], [6.5, -1.9, 0.8], [7.2, 2.6, 0.7], [-4.6, 6.4, 0.7], [3.8, 7.4, 0.75], [1.9, -7.0, 0.65], [6.6, -13.6, 0.8], [0.1, -14.6, 0.6], [-8.8, 4.8, 0.85]]) { const y = H(x, z), q = new Part("b"), L = Array.from({ length: 5 }, (_, i) => [Math.sin(i * 1.4) * 0.32 * s * (i ? 1 : 0), (0.28 + r() * 0.14) * s, Math.cos(i * 1.4) * 0.32 * s * (i ? 1 : 0), (0.3 + r() * 0.1) * s]), f = (a, b, c) => S(0.1 * s, ...L.map((v) => sph(...v)))(a, b, c) - 0.075 * s * Math.abs(noise(a * 11 / s, b * 11 / s, c * 11 / s, 4) - 0.5) * 2;
  q.sdf(f, { min: [-0.8 * s, -0.05, -0.8 * s], max: [0.8 * s, 0.95 * s, 0.8 * s], h: 0.047 * s, tris: 760, paint: (a, b, c, d, e) => { const n = noise(a * 11 / s, b * 11 / s, c * 11 / s, 4), k = smooth(0.4, 0.62, e + 0.5 * (noise(a * 4, b * 4, c * 4, 8) - 0.5)) * smooth(0.25, 0.45, b / s); return { c: mixc(mixc("#0d3b27", "#3f8f4c", clamp(Math.abs(n - 0.5) * 2.6)), SNOW, k), r: 0.5, f: 0.3 }; } });
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, e = 0.1 + r() * 0.9, R = 0.62 * s; let p = [Math.sin(a) * R * Math.cos(e), 0.3 * s + Math.sin(e) * R * 0.7, Math.cos(a) * R * Math.cos(e)]; for (let k = 0; k < 14; k++) { const d = f(...p); p = [p[0] * (1 - d * 0.8 / R), p[1] - d * 0.3, p[2] * (1 - d * 0.8 / R)]; } q.add(ball(0.03 * s + 0.004, 8, 6), { at: p, c: "#d3142f", r: 0.2, f: 0.3 }); }
  P.merge(q, M(x, y - 0.05, z)); } }
function log(P) { const x = 6.5, z = 1.1, q = new Part("l"), trunk = chain([[-1.05, 0.24, 0], [-0.3, 0.27, 0.05], [0.5, 0.25, 0], [1.1, 0.23, -0.05]], [0.26, 0.245, 0.24, 0.225], 0.05);
  q.sdf((a, b, c) => Math.max(sub(0.03, S(0.05, trunk, cap(0.35, 0.4, 0.05, 0.62, 0.72, 0.2, 0.07, 0.04)), S(0.02, sph(-1.34, 0.24, 0, 0.17), sph(-1.2, 0.24, 0, 0.14)))(a, b, c), -1.12 - a, a - 1.14) - 0.02 * Math.sin(Math.atan2(b - 0.25, c) * 12 + a * 2) * 0.6 - 0.075 * smooth(0.36, 0.48, b) * smooth(0.14, 0.04, Math.abs(c)) * smooth(1.1, 0.9, Math.abs(a)), { min: [-1.3, -0.08, -0.45], max: [1.3, 0.85, 0.45], h: 0.036, tris: 1500, paint: (a, b, c, d, e) => (Math.abs(a) > 1.07 ? { c: mixc("#e6bd88", "#a8713f", 0.5 + 0.5 * Math.sin(hyp(b - 0.24, c) * 70)), r: 0.9 } : { c: mixc(bark()(a, b * 3, c * 3), SNOW, smooth(0.5, 0.75, e + 0.3 * (noise(a * 5, b * 5, c * 5) - 0.5))), r: 0.95 }) });
  const shroom = (a, b, c, s, t) => { const L = M(a, b, c, t, 0, 0, s); q.add(lathe([[0, 0], [0.045, 0], [0.036, 0.06], [0.04, 0.12], [0, 0.12]], 12), { c: "#fbf1dc", r: 0.8, matrix: L }); q.add(lathe([[0, 0.1], [0.075, 0.095], [0.115, 0.105], [0.112, 0.135], [0.08, 0.18], [0.035, 0.205], [0, 0.21]], 18), { matrix: L, paint: (x2, y2) => ({ c: y2 < 0.108 ? "#fbf1dc" : "#d11f35", r: 0.3, f: 0.3 }) }); for (let i = 0; i < 8; i++) { const an = i * 2.4, R = 0.03 + 0.062 * (i / 8); q.add(ball(0.013, 7, 5), { at: [Math.sin(an) * R, 0.205 - R * R * 8.2, Math.cos(an) * R], s: [1, 0.6, 1], c: "#fffaf0", matrix: L }); } };
  shroom(-0.5, 0.02, 0.4, 1.5, 0.1); shroom(-0.28, 0.02, 0.5, 1.05, 0.2); shroom(-0.68, 0.0, 0.52, 0.8, 0.2); shroom(0.75, 0.0, 0.42, 1.2, 0.1); P.merge(q, M(x, H(x, z) - 0.03, z, 0, -1.25, 0));
  // tocón con hacha
  { const s = new Part("t"), X = -6.7, Z = 3.5; s.add(lathe([[0.38, 0], [0.31, 0.2], [0.3, 0.37], [0.27, 0.4], [0, 0.4]], 22), { paint: (a, b, c, d, e) => (e > 0.8 ? { c: mixc("#e6bd88", "#a8713f", 0.5 + 0.5 * Math.sin(hyp(a, c) * 90)), r: 0.9 } : { c: bark()(a * 3, b, c * 3), r: 0.95 }) }); s.add(tube([[0.02, 0.46, 0], [0.24, 0.72, 0.02], [0.44, 0.98, 0.03]], 0.026, 12, 7), { c: "#c08a4e", r: 0.6 }); s.add(extrude(shape((q2) => { q2.moveTo(-0.07, 0.05); q2.lineTo(0.05, 0.06); q2.quadraticCurveTo(0.13, 0, 0.1, -0.13); q2.quadraticCurveTo(0, -0.1, -0.09, -0.13); q2.quadraticCurveTo(-0.11, -0.03, -0.07, 0.05); }), 0.035, 0.006, 1), { at: [0.03, 0.47, -0.018], rot: [0, 0, 0.12], c: "#c9d2dc", r: 0.22, m: 0.8 }); s.sdf((a, b, c) => ell(-0.12, 0.42, 0.08, 0.2, 0.05, 0.17)(a, b, c) - 0.03 * noise(a * 9, b * 9, c * 9), { min: [-0.4, 0.34, -0.15], max: [0.14, 0.55, 0.32], h: 0.03, tris: 150, c: SNOW, r: 0.9 }); P.merge(s, M(X, H(X, Z) - 0.02, Z, 0, 0.8, 0)); } }
function lanterns(P) { for (const [x, z, a] of [[1.0, -6.1, 0.4], [-3.4, -7.3, -0.3], [-0.9, -12.9, 0.5], [1.7, -13.1, -0.2]]) { const q = new Part("f"); q.add(drum(0.045, 0.06, 1.5, 0.012, 9), { at: [0, 0.72, 0], paint: (u, v, w) => ({ c: bark()(u, v, w), r: 0.95 }) }); q.add(tube([[0, 1.36, 0], [0.16, 1.45, 0], [0.33, 1.42, 0]], 0.024, 10, 6), { c: "#6b4226", r: 0.9 }); q.add(tube([[0, 1.1, 0], [0.2, 1.42, 0]], 0.018, 4, 5), { c: "#6b4226", r: 0.9 });
  q.add(tube([[0.32, 1.42, 0], [0.32, 1.34, 0]], 0.007, 2, 4), { c: "#2a2422" }); q.add(drum(0.07, 0.075, 0.18, 0.01, 8), { at: [0.32, 1.2, 0], c: "#ffd27a", e: 1 }); q.add(lathe([[0.11, 1.29], [0.07, 1.34], [0, 1.36]], 8), { at: [0.32, 0, 0], c: "#2a2422", r: 0.5 }); q.add(drum(0.09, 0.095, 0.03, 0.006, 8), { at: [0.32, 1.1, 0], c: "#2a2422", r: 0.5 }); for (let i = 0; i < 4; i++) q.add(rbox(0.012, 0.19, 0.012, 0.003, 1), { at: [0.32 + Math.cos(i * PI / 2 + 0.78) * 0.078, 1.2, Math.sin(i * PI / 2 + 0.78) * 0.078], c: "#2a2422", r: 0.5 });
  q.sdf((u, v, w) => S(0.04, ell(0, 1.49, 0, 0.09, 0.05, 0.09), ell(0.32, 1.38, 0, 0.1, 0.035, 0.1))(u, v, w) - 0.02 * noise(u * 12, v * 12, w * 12), { min: [-0.15, 1.3, -0.16], max: [0.48, 1.6, 0.16], h: 0.026, tris: 170, c: SNOW, r: 0.9 }); q.add(bowGeometry("#c4122c", false, 1.1, false), { at: [0, 1.22, 0.07], s: 0.12 }); P.merge(q, M(x, H(x, z) - 0.05, z, 0, a, 0)); } }

// ---------- montañas ----------
function mountains(P) { const NA = 260, pts = [], N = [], I = [], K = 24, ridge = (x, z, f, sd) => 1 - Math.abs(2 * fbm(x * f, 1.7, z * f, sd, 3) - 1), h = (x, z, u) => { const pk = 0.3 + 0.7 * smooth(0.3, 0.72, noise(x * 0.021, 3, z * 0.021, 9)), up = smooth(0.0, 0.5, u) * smooth(1.25, 0.6, u); return 2.5 + up * (6 + 34 * pk * Math.pow(ridge(x, z, 0.036, 5), 1.9) + 5 * ridge(x, z, 0.12, 8)); };
  for (let i = 0; i <= K; i++) for (let j = 0; j <= NA; j++) { const a = ((j + (i % 2) * 0.5) / NA) * PI * 2, u = i / K, r = 56 + u * 62, x = Math.sin(a) * r, z = -Math.cos(a) * r, y = h(x, z, u); pts.push(x, y, z); if (i < K && j < NA) { const k = i * (NA + 1) + j; I.push(k, k + 1, k + NA + 1, k + 1, k + NA + 2, k + NA + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(I); const f = g.toNonIndexed(); f.computeVertexNormals(); const smoothG = g.clone(); smoothG.computeVertexNormals(); const fn = f.getAttribute("normal"), sn = smoothG.getAttribute("normal"), P2 = Array.from(f.getAttribute("position").array); for (let i = 0; i < I.length; i++) { const v = [fn.getX(i) * 0.6 + sn.getX(I[i]) * 0.4, fn.getY(i) * 0.6 + sn.getY(I[i]) * 0.4, fn.getZ(i) * 0.6 + sn.getZ(I[i]) * 0.4], l = hyp(...v); N.push(v[0] / l, v[1] / l, v[2] / l); }
  P.push(P2, N, I.map((_, i) => i), { paint: (x, y, z, a, b) => ({ c: mixc(mixc("#5f76a8", "#8fa2cc", noise(x * 0.2, y * 0.2, z * 0.2)), "#ffffff", smooth(0.42, 0.62, b + 0.012 * (y - 12) + 0.25 * (noise(x * 0.16, y * 0.16, z * 0.16, 4) - 0.5))), r: 0.95 }) }); }

export const PIECES = { cabana: cabin, puente: bridge, trineo: sleigh, rocas: rocks, acebos: bushes, tronco: log, farolitos: lanterns, montanas: mountains };
export const META = { montanas: "siempre" };
export const KEEP = { montanas: 1, trineo: 0.5, cabana: 0.42 }, ERR = { montanas: 0.05, cabana: 0.009, puente: 0.008 }, CUT = { montanas: 40, cabana: 0.55, rocas: 1, acebos: 1, tronco: 1 };
export const GROUND = { far: 62, seg: 160, map: 1152, shade: 30 };

// sitio de los animales: x, z, giro, escala, altura extra y elipsoides [x,y,z,rx,ry,rz] que dan su sombra
const quad = [[0, 0.68, -0.02, 0.15, 0.17, 0.36], [0, 1.0, 0.33, 0.1, 0.24, 0.12], [0.08, 0.27, 0.2, 0.045, 0.28, 0.05], [-0.08, 0.27, 0.2, 0.045, 0.28, 0.05], [0.09, 0.27, -0.27, 0.05, 0.28, 0.06], [-0.09, 0.27, -0.27, 0.05, 0.28, 0.06]], sit = (h, r) => [[0, h * 0.38, 0, r, h * 0.4, r * 1.1], [0, h * 0.8, r * 0.3, r * 0.7, h * 0.2, r * 0.7]], shell = [[0, 0.12, 0, 0.3, 0.13, 0.36], [0, 0.13, 0.42, 0.09, 0.08, 0.12]];
export const SPOTS = {
  ciervo: [-7.75, -4.1, 1.15, 1.5, 0, ...quad], cervatillo: [-7.15, -2.65, 1.75, 1.1, 0, ...quad], zorro: [-5.75, -1.75, 1.35, 1.35, 0, ...sit(0.62, 0.17)],
  conejo: [5.35, -4.55, -0.75, 1.35, 0, ...sit(0.36, 0.13)], "conejo-cafe": [6.05, -3.75, -1.2, 1.3, 0, ...sit(0.36, 0.13)], conejito: [4.55, -5.25, -0.2, 1.0, 0, ...sit(0.36, 0.13)],
  "tortuga-mar-a": [-4.55, 1.95, 1.15, 1.25, 0, ...shell], "tortuga-mar-b": [-3.75, 3.15, 0.75, 1.15, 0, ...shell], "tortuga-tierra": [-5.15, 0.55, 1.5, 1.15, 0, ...shell],
  "siames-sentado": [4.55, 1.65, -0.9, 1.25, 0, ...sit(0.5, 0.15)], "siames-echado": [4.95, 0.25, -1.4, 1.2, 0, [0, 0.12, 0, 0.17, 0.13, 0.27]],
};
