// Animales del bosque y de la plaza: ciervos, zorro, conejos, tortugas, loritos y cardenales. Frente = +z, el suelo en y = 0.
import { S, sub, sph, ell, cap, tor, chain, mirror, rot, squash, tuft, noise, rng, smooth, clamp } from "./sdf.mjs";
import { Part, ball, tube, eye, mixc, rbox } from "./taller.mjs";
import { fur, ringPts, brush, snap, normal, line } from "./pelaje.mjs";
import { GOLD, bowGeometry, twig } from "./decoracion.mjs";
import * as THREE from "three";
const PI = Math.PI, floorCut = (x, y) => y + 0.0015;

// ---------- ayudas ----------
// ojos apoyados en la cara, mirando un poco al frente
const eyes = (E, f, [x, y, z], o) => { for (const s of [-1, 1]) { const p = snap(f, [s * x, y, z], 0), n = normal(f, ...p), m = [n[0], n[1] * 0.5, n[2] + (o.fwd ?? 0.45)], l = Math.hypot(...m), u = m.map((v) => v / l); eye(E, { ...o, at: p.map((v, i) => v - n[i] * o.r * 0.14), rot: [Math.atan2(-u[1], u[2]), Math.asin(u[0]), 0] }); } };
const dish = (f, [x, y, z], r) => { const p = snap(f, [x, y, z], 0), n = normal(f, ...p); return sub(0.008, f, mirror(sph(...p.map((v, i) => v + n[i] * r), r * 1.24))); };
const grow = (q, s) => { q.p = q.p.map((v) => v * s); return q; };
const wool = (c1, c2, n = 0) => (x, y, z) => ({ c: mixc(n && ((Math.atan2(x, z) / PI) * n + 20) % 1 < 0.5 ? c2 : c1, "#000000", 0.12 * (0.5 + 0.5 * Math.sin(y * 420 + Math.atan2(x, z) * 60))), r: 0.92, f: 0.8 });
// bufanda de punto con flecos
export function scarf(P, [cx, cy, cz], rx, rz, t, c1, c2, { side = 1, len = 0.13, tilt = 0.12, stripes = 5 } = {}) {
  const mat = new THREE.Matrix4().makeTranslation(cx, cy, cz).multiply(new THREE.Matrix4().makeRotationX(tilt)), k = rz / rx;
  const g = (x, y, z) => squash(tor(0, 0, 0, rx, t), [0, 0, 0], 1, 1.25, k)(x, y, z) - 0.0022 * Math.sin(Math.atan2(x, z / k) * 46 + y * 90);
  const q = new Part("q"); q.sdf(g, { min: [-rx - t * 1.6, -t * 1.7, -rz - t * 1.6], max: [rx + t * 1.6, t * 1.7, rz + t * 1.6], h: t * 0.3, tris: 620, paint: wool(c1, c2, stripes) });
  for (const [a, l] of [[0.32, 1], [0.62, 0.74]]) {
    const x = Math.sin(a * side) * rx * 1.12, z = Math.cos(a) * rz * 1.14, w = t * 1.35, L = len * l, tail = new Part("t");
    tail.add(rbox(w * 2, L, t * 0.72, t * 0.3, 2), { at: [0, -L / 2, 0], paint: (px, py) => ({ c: mixc(((py + L / 2) / L) * 3.2 % 1 < 0.42 ? c1 : c2, "#000", 0.1 * (0.5 + 0.5 * Math.sin(px * 700))), r: 0.92, f: 0.8 }) });
    for (let i = 0; i < 5; i++) tail.add(rbox(w * 0.24, t * 0.9, t * 0.3, t * 0.1, 1), { at: [(i / 4 - 0.5) * w * 1.7, -L - t * 0.35, 0], rot: [0, 0, (i - 2) * 0.09], c: i % 2 ? c1 : c2, r: 0.95, f: 0.8 });
    q.merge(tail, new THREE.Matrix4().compose(new THREE.Vector3(x, -t * 0.2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, a * side, side * 0.1)), new THREE.Vector3(1, 1, 1)));
  }
  P.merge(q, mat);
}
// gorrito de Papá Noel con borreguito y pompón. R = radio del borde
export function santaHat(P, matrix, R, side = 1, c = "#c4122c") {
  const q = new Part("g"), cv = [[0, 0, 0], [side * 0.08 * R, 0.75 * R, -0.1 * R], [side * 0.5 * R, 1.3 * R, -0.22 * R], [side * 1.05 * R, 1.12 * R, -0.18 * R], [side * 1.35 * R, 0.62 * R, -0.08 * R]];
  q.sdf(chain(cv, [R * 0.98, R * 0.74, R * 0.46, R * 0.26, R * 0.12], R * 0.35), { min: [-R * 1.6, -R * 0.2, -R * 1.25], max: [R * 1.6, R * 1.95, R * 1.2], h: R * 0.085, tris: 520, paint: (x, y, z) => ({ c: mixc(c, "#6d0717", 0.35 * noise((x * 5) / R, (y * 5) / R, (z * 5) / R)), r: 0.85, f: 0.9 }) });
  q.sdf((x, y, z) => squash(tor(0, 0.06 * R, 0, R * 0.95, R * 0.27), [0, 0, 0], 1, 1.05, 1)(x, y, z) - 0.1 * R * noise((x * 6) / R, (y * 6) / R, (z * 6) / R, 2), { min: [-R * 1.5, -R * 0.45, -R * 1.5], max: [R * 1.5, R * 0.6, R * 1.5], h: R * 0.085, tris: 640, c: "#fffaf1", r: 1, f: 1 });
  q.sdf((x, y, z) => sph(side * 1.38 * R, 0.45 * R, -0.05 * R, R * 0.27)(x, y, z) - 0.09 * R * noise((x * 8) / R, (y * 8) / R, (z * 8) / R, 3), { min: [side * 1.38 * R - R * 0.45, 0, -R * 0.5], max: [side * 1.38 * R + R * 0.45, R * 0.9, R * 0.4], h: R * 0.08, tris: 260, c: "#fffaf1", r: 1, f: 1 });
  P.merge(q, matrix);
}
const place = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));

// ================= CIERVOS =================
function deer(kid) {
  const B = new Part("body"), at = [0, 0.84, 0.24], H = new Part("head", at), E = new Part("eyes", at), T = new Part("tail", [0, 0.82, -0.36]);
  const [dk, lt] = kid ? ["#a5622f", "#d89c5c"] : ["#7d4826", "#b67d48"], cream = "#f6e7cd";
  const trunk = S(0.09, ell(0, 0.74, 0, 0.148, 0.155, 0.3), ell(0, 0.755, 0.2, 0.126, 0.165, 0.14), ell(0, 0.755, -0.24, 0.138, 0.152, 0.14), cap(0, 0.8, 0.22, 0, 0.95, 0.29, 0.1, 0.072));
  const front = mirror(S(0.03, cap(0.075, 0.66, 0.21, 0.07, 0.36, 0.228, 0.058, 0.034), cap(0.07, 0.36, 0.228, 0.07, 0.05, 0.215, 0.031, 0.025), ell(0.07, 0.025, 0.226, 0.034, 0.032, 0.044)));
  const hind = mirror(S(0.035, ell(0.085, 0.63, -0.25, 0.068, 0.14, 0.1), cap(0.085, 0.5, -0.25, 0.08, 0.34, -0.335, 0.05, 0.031), cap(0.08, 0.34, -0.335, 0.08, 0.05, -0.29, 0.031, 0.025), ell(0.08, 0.025, -0.28, 0.034, 0.032, 0.044)));
  const chest = fur(trunk, [...ringPts(0, 0.86, 0.26, 0.09, 0.09, 6, -1.1, 1.1, 0.02, 4), ...ringPts(0, 0.77, 0.26, 0.09, 0.1, 6, -0.9, 0.9, 0.02, 5)], { len: 0.075, r: 0.026, lift: 0.3, seed: 3 });
  const spots = (x, y, z) => { const a = Math.atan2(Math.abs(x), y - 0.74), u = z / 0.082 + (Math.floor(a / 0.42) % 2) * 0.5, v = a / 0.42, fu = u - Math.floor(u) - 0.5, fv = v - Math.floor(v) - 0.5; return a < 1.7 && a > 0.1 && z < 0.2 ? smooth(0.26, 0.18, Math.hypot(fu, fv * 0.95)) : 0; };
  B.sdf(sub(0.01, S(0.05, trunk, front, hind, S(0.02, ...chest)), floorCut), { min: [-0.24, -0.02, -0.46], max: [0.24, 1.06, 0.44], h: 0.0092, tris: 3300, paint: (x, y, z, a, b, c) => {
    const n = noise(x * 40, y * 14, z * 40, 3), under = Math.max(smooth(-0.15, -0.75, b) * smooth(0.5, 0.62, y), smooth(0.45, 0.85, c) * smooth(0.95, 0.8, y) * smooth(0.6, 0.72, y) * smooth(0.12, 0.06, Math.abs(x)));
    let q = mixc(mixc(dk, lt, clamp(0.35 + b * 0.35 + (n - 0.5) * 0.5)), cream, clamp(under + (y < 0.6 && c < -0.2 ? 0.25 : 0))); q = mixc(q, cream, spots(x, y, z) * (kid ? 0.95 : 0.4));
    return y < 0.056 ? { c: mixc("#2a1b14", "#4a3226", n), r: 0.4, f: 0.2 } : { c: mixc(q, dk, smooth(0.34, 0.1, y) * 0.5), r: 0.75, f: 0.85 }; } });
  T.sdf(S(0.02, cap(0, 0, 0, 0, -0.03, -0.05, 0.034, 0.03), tuft([0, -0.02, -0.04], [0, -0.9, -0.5], 0.1, 0.034)), { min: [-0.06, -0.16, -0.13], max: [0.06, 0.05, 0.05], h: 0.0085, tris: 260, paint: (x, y, z, a, b, c) => ({ c: mixc(cream, dk, smooth(-0.1, 0.5, b) * 0.9), r: 0.8, f: 1 }) });
  // cabeza (con el cuello, para que mire a los lados)
  const neck = chain([[0, -0.1, -0.03], [0, 0.06, 0.03], [0, 0.2, 0.085], [0, 0.3, 0.12]], [0.098, 0.079, 0.063, 0.06], 0.05), skull = S(0.04, ell(0, 0.365, 0.15, 0.079, 0.077, 0.09), mirror(ell(0.038, 0.342, 0.19, 0.042, 0.042, 0.05)), cap(0, 0.342, 0.2, 0, 0.314, 0.29, 0.046, 0.033), ell(0, 0.302, 0.285, 0.032, 0.024, 0.035)), face = S(0.05, neck, skull);
  const e0 = [0.06, 0.368, 0.2], ear = mirror(rot(S(0.02, squash(ell(0.155, 0.41, 0.12, 0.085, 0.04, 0.02), [0.155, 0.41, 0.12], 1, 1, 1), tuft([0.21, 0.41, 0.12], [1, 0, 0], 0.045, 0.016, [0, 0, 0])), [0.07, 0.4, 0.12], 0, 0.3, 0.5));
  const top = [tuft([0, 0.435, 0.165], [0.2, 0.7, 0.8], 0.05, 0.02), tuft([-0.012, 0.44, 0.14], [-0.4, 0.9, 0.2], 0.045, 0.018)];
  H.sdf(S(0.022, dish(face, e0, 0.026), ear, ...top), { min: [-0.26, -0.21, -0.14], max: [0.26, 0.52, 0.34], h: 0.0066, tris: 3000, paint: (x, y, z, a, b, c) => {
    const ax = Math.abs(x), n = noise(x * 50, y * 18, z * 50, 5), inE = ax > 0.09 && y > 0.36, muz = smooth(0.225, 0.27, z), ring = smooth(0.047, 0.036, Math.hypot(ax - 0.062, y - 0.368, (z - 0.2) * 0.8));
    let q = mixc(dk, lt, clamp(0.45 + b * 0.3 + (n - 0.5) * 0.5)); if (inE) return { c: mixc(q, "#f3c9b4", smooth(0.25, 0.6, c) * smooth(0.1, 0.12, ax)), r: 0.75, f: 0.8 };
    q = mixc(q, cream, clamp(Math.max(ring * 0.75, smooth(-0.1, -0.7, b) * smooth(0.2, 0.3, y), muz * smooth(0.332, 0.31, y), smooth(0.4, 0.8, c) * smooth(0.2, 0.0, y) * smooth(0.09, 0.05, ax)))); q = mixc(q, dk, muz * smooth(0.32, 0.345, y) * 0.5); q = mixc(q, "#ee9a86", smooth(0.026, 0.008, Math.hypot(ax - 0.062, y - 0.322, z - 0.21)) * 0.5);
    return { c: q, r: 0.75, f: 0.85 }; } });
  H.sdf(S(0.008, ell(0, 0.325, 0.318, 0.0215, 0.0155, 0.013), ell(0, 0.314, 0.318, 0.01, 0.012, 0.009)), { min: [-0.03, 0.295, 0.295], max: [0.03, 0.348, 0.338], h: 0.0028, tris: 260, c: "#1c1210", r: 0.16 });
  line(H, face, [[0, 0.303, 0.322], [0, 0.292, 0.312]], 0.0028, { c: "#4a2a1e", r: 0.8 }); for (const s of [-1, 1]) line(H, face, [[0, 0.292, 0.312], [s * 0.016, 0.287, 0.3], [s * 0.032, 0.296, 0.27]], 0.003, { c: "#4a2a1e", r: 0.8 });
  eyes(E, face, e0, { r: 0.0265, ry: 0.031, iris: "#3a2010", iris2: "#8a5426", rim: "#1b0f0a", bulge: 0.5, fwd: 0.35 });
  for (const s of [-1, 1]) for (const [a, l] of [[0.5, 0.02], [0.85, 0.022]]) { const p = snap(face, [s * (0.07 + a * 0.012), 0.396, 0.19 - a * 0.012], 0.001); H.add(tube([p, [p[0] + s * l * 0.7, p[1] + l * 0.8, p[2] + 0.002]], (t) => 0.0032 * (1 - t * 0.8), 4, 5), { c: "#1b0f0a", r: 0.7 }); }
  if (!kid) { // astas
    const horn = (pts, r) => { for (const s of [-1, 1]) H.add(tube(pts.map(([x, y, z]) => [x * s, y, z]), (t) => r * (1 - 0.72 * t), 14, 7), { paint: (x, y) => ({ c: mixc("#8a6742", "#f3e2bf", smooth(0.45, 0.88, y)), r: 0.6, f: 0.2 }) }); };
    horn([[0.034, 0.42, 0.13], [0.07, 0.5, 0.09], [0.135, 0.6, 0.065], [0.155, 0.71, 0.1], [0.125, 0.8, 0.16]], 0.017); horn([[0.066, 0.495, 0.092], [0.062, 0.55, 0.15], [0.06, 0.61, 0.19]], 0.011); horn([[0.135, 0.605, 0.066], [0.19, 0.66, 0.05], [0.225, 0.745, 0.065]], 0.011); horn([[0.155, 0.7, 0.096], [0.18, 0.77, 0.06], [0.178, 0.845, 0.05]], 0.0095);
    // collar de abeto con cascabel
    const r = rng(6); for (let i = 0; i < 34; i++) { const a = (i / 34) * PI * 2, R = 0.093; twig(B, { matrix: new THREE.Matrix4().makeTranslation(0, 0.905, 0.275).multiply(new THREE.Matrix4().makeRotationX(0.5)).multiply(place(Math.sin(a) * R, 0, Math.cos(a) * R, 0.5 * (r() - 0.5), a + (i % 2 ? 1.2 : -1.2), 0, 0.1)), tint: 0.9 + r() * 0.3 }); }
    B.add(bowGeometry("#c4122c", false, 1, false), { at: [0, 0.87, 0.4], rot: [-0.2, 0, 0], s: 0.085 }); B.add(ball(0.024, 14, 10), { at: [0, 0.83, 0.405], ...GOLD });
  } else { for (const q of [H, E]) grow(q, 1.16); scarf(B, [0, 0.9, 0.274], 0.104, 0.1, 0.031, "#c4122c", "#fff3df", { tilt: 0.5, len: 0.17, side: -1 }); }
  return { parts: [B, T, H, E], tris: 6600, err: 0.002, ao: { dist: 0.4, rays: 96 } };
}

// ================= ZORRO =================
function fox() {
  const B = new Part("body"), T = new Part("tail", [0, 0.075, -0.17]), at = [0, 0.43, 0.045], H = new Part("head", at), E = new Part("eyes", at), dk = "#c4521a", lt = "#f39246", white = "#fff6e8", sock = "#2a1a16";
  const base = S(0.06, ell(0, 0.13, -0.06, 0.106, 0.13, 0.135), ell(0, 0.255, 0.018, 0.078, 0.14, 0.085), ell(0, 0.365, 0.03, 0.06, 0.08, 0.06), mirror(ell(0.076, 0.1, -0.01, 0.05, 0.095, 0.105)));
  const legs = mirror(S(0.02, cap(0.042, 0.24, 0.066, 0.041, 0.035, 0.112, 0.034, 0.025), ell(0.041, 0.024, 0.124, 0.03, 0.025, 0.04))), hind = mirror(ell(0.088, 0.026, 0.085, 0.033, 0.027, 0.058));
  const bib = [...fur(base, ringPts(0, 0.33, 0.04, 0.07, 0.07, 7, -1.2, 1.2, 0.02, 4), { len: 0.075, r: 0.022, lift: 0.32, seed: 2 }), ...fur(base, ringPts(0, 0.27, 0.05, 0.08, 0.08, 6, -0.9, 0.9, 0.02, 5), { len: 0.075, r: 0.022, lift: 0.28, seed: 5 })];
  B.sdf(sub(0.01, S(0.022, S(0.03, base, legs, hind), ...bib), floorCut), { min: [-0.18, -0.02, -0.24], max: [0.18, 0.48, 0.21], h: 0.0062, tris: 3000, paint: (x, y, z, a, b, c) => {
    const n = noise(x * 60, y * 18, z * 60, 3), wh = brush(Math.min(0.062 - Math.abs(x) * (y > 0.24 ? 0.85 : 1.2), z - 0.045, y - 0.13), 0.01, x, y, z, 0.7), sk = brush(0.12 - y, 0.014, x, y, z, 0.8) * smooth(0.03, 0.07, z);
    return { c: mixc(mixc(mixc(dk, lt, clamp(0.45 + b * 0.35 + (n - 0.5) * 0.6)), white, wh), sock, sk), r: 0.7, f: 0.9 }; } });
  // cola esponjosa que rodea el cuerpo
  const cv = [[0, 0, 0], [0.09, 0.0, -0.085], [0.205, 0.015, -0.06], [0.285, 0.022, 0.065], [0.285, 0.022, 0.2]], tl = S(0.05, chain(cv, [0.034, 0.064, 0.086, 0.078, 0.018], 0.05)), tf = [];
  { const r = rng(9); for (let i = 0; i < 30; i++) { const u = 0.12 + (i / 30) * 0.78, k = Math.min(3, Math.floor(u * 4)), f = u * 4 - k, p = cv[k].map((v, d) => v + (cv[k + 1][d] - v) * f), d = cv[k + 1].map((v, q) => v - cv[k][q]), a = r() * PI * 2; tf.push(tuft([p[0] + Math.cos(a) * 0.055, p[1] + Math.sin(a) * 0.055 + 0.01, p[2] + Math.cos(a) * 0.02], [d[0] * 6 + Math.cos(a) * 0.5, Math.sin(a) * 0.5, d[2] * 6], 0.085, 0.026, [0, 0, 0])); } }
  T.sdf(sub(0.01, S(0.024, tl, ...tf), (x, y) => y + 0.0735), { min: [-0.07, -0.085, -0.22], max: [0.41, 0.14, 0.32], h: 0.0078, tris: 1700, paint: (x, y, z) => { const n = noise(x * 45, y * 45, z * 20, 6), tip = brush(z - 0.1 + (x < 0.2 ? -1 : 0), 0.02, x, y, z, 1); return { c: mixc(mixc(mixc(dk, "#7c3010", 0.25), lt, n), white, tip), r: 0.75, f: 1 }; } });
  const skull = S(0.035, ell(0, 0.03, 0, 0.093, 0.08, 0.08), mirror(ell(0.055, 0.002, 0.022, 0.05, 0.042, 0.05)), cap(0, 0.006, 0.06, 0, -0.012, 0.142, 0.038, 0.0195)), e0 = [0.043, 0.03, 0.072];
  const ch = []; for (const s of [-1, 1]) ch.push(tuft([s * 0.082, -0.006, 0.015], [s * 0.95, -0.35, -0.1], 0.075, 0.025), tuft([s * 0.075, -0.026, 0.02], [s * 0.7, -0.75, 0], 0.065, 0.023), tuft([s * 0.055, -0.042, 0.03], [s * 0.35, -1, 0.1], 0.05, 0.02)); ch.push(tuft([0, 0.105, 0.02], [0.2, 1, 0.3], 0.035, 0.014));
  const ear = mirror(squash(chain([[0.054, 0.08, -0.012], [0.073, 0.145, -0.018], [0.083, 0.2, -0.022]], [0.038, 0.027, 0.005], 0.02), [0.06, 0.1, -0.015], 1, 1, 0.5));
  H.sdf(S(0.018, dish(skull, e0, 0.021), ear, ...ch), { min: [-0.19, -0.12, -0.11], max: [0.19, 0.23, 0.18], h: 0.0052, tris: 2700, paint: (x, y, z, a, b, c) => {
    const ax = Math.abs(x), n = noise(x * 60, y * 25, z * 60, 5); let q = mixc(dk, lt, clamp(0.5 + b * 0.3 + (n - 0.5) * 0.5));
    if (y > 0.095 && ax > 0.03) return { c: y > 0.155 ? sock : mixc(q, "#ffe6cf", smooth(0.3, 0.6, c) * smooth(0.034, 0.02, Math.abs(ax - (0.056 + (y - 0.08) * 0.24)))), r: 0.75, f: 0.8 };
    q = mixc(q, white, brush(-0.008 + ax * 0.3 - y * 0.9 + (z > 0.07 ? 0.006 : 0), 0.009, x, y, z, 0.6)); return { c: mixc(q, "#f08c6e", smooth(0.02, 0.006, Math.hypot(ax - 0.062, y - 0.0, z - 0.06)) * 0.4), r: 0.72, f: 0.85 }; } });
  H.add(ball(0.0155, 14, 10), { at: [0, -0.002, 0.158], s: [1.15, 0.85, 0.85], c: "#17100e", r: 0.15 });
  line(H, skull, [[0, -0.018, 0.158], [0, -0.032, 0.146]], 0.0026, { c: "#4a2218", r: 0.8 }); for (const s of [-1, 1]) line(H, skull, [[0, -0.032, 0.146], [s * 0.018, -0.036, 0.122], [s * 0.038, -0.027, 0.09]], 0.0028, { c: "#4a2218", r: 0.8 });
  eyes(E, skull, e0, { r: 0.0205, ry: 0.0225, iris: "#8a4a10", iris2: "#f2b23c", slit: 0.72, rim: "#1a0f0b", bulge: 0.5 });
  scarf(B, [0, 0.378, 0.034], 0.064, 0.064, 0.021, "#1f7a4a", "#fff3df", { tilt: 0.2, len: 0.12, side: 1 });
  return { parts: [B, T, H, E], tris: 6200, err: 0.0016, ao: { dist: 0.26, rays: 96 } };
}

// ================= CONEJOS =================
function rabbit(brown) {
  const B = new Part("body"), at = [0, 0.2, 0.05], H = new Part("head", at), E = new Part("eyes", at), T = new Part("tail", [0, 0.1, -0.135]), [dk, lt] = brown ? ["#a5713f", "#dcae78"] : ["#dfe2ec", "#ffffff"], cream = "#fff8ec";
  const base = S(0.05, ell(0, 0.13, -0.025, 0.094, 0.115, 0.118), ell(0, 0.17, 0.04, 0.068, 0.09, 0.068), mirror(ell(0.074, 0.078, -0.01, 0.044, 0.072, 0.082))), feet = mirror(S(0.015, ell(0.062, 0.02, 0.075, 0.027, 0.021, 0.062), cap(0.034, 0.125, 0.088, 0.031, 0.026, 0.118, 0.025, 0.02)));
  const t = fur(base, [...ringPts(0, 0.2, 0.05, 0.07, 0.07, 6, -1.1, 1.1, 0.01, 4), ...ringPts(0, 0.15, -0.03, 0.1, 0.12, 7, 1.5, 4.8, 0.05, 6)], { len: 0.05, r: 0.018, lift: 0.22, seed: 4 });
  B.sdf(sub(0.008, S(0.018, S(0.022, base, feet), ...t), floorCut), { min: [-0.15, -0.02, -0.18], max: [0.15, 0.29, 0.17], h: 0.0056, tris: 2000, paint: (x, y, z, a, b, c) => { const n = noise(x * 70, y * 24, z * 70, 3); return { c: mixc(mixc(dk, lt, clamp(0.5 + b * 0.4 + (n - 0.5) * 0.5)), cream, brush(Math.min(z - 0.06, 0.055 - Math.abs(x)), 0.012, x, y, z, 0.6)), r: 0.8, f: 1 }; } });
  T.sdf((x, y, z) => sph(0, 0, -0.012, 0.036)(x, y, z) - 0.012 * noise(x * 70, y * 70, z * 70), { min: [-0.06, -0.06, -0.07], max: [0.06, 0.06, 0.045], h: 0.0055, tris: 260, c: "#ffffff", r: 1, f: 1 });
  const skull = S(0.03, ell(0, 0.068, 0.015, 0.075, 0.07, 0.074), mirror(ell(0.026, 0.043, 0.062, 0.035, 0.031, 0.032)), mirror(ell(0.05, 0.05, 0.03, 0.034, 0.036, 0.04))), e0 = [0.041, 0.077, 0.07];
  const up = squash(chain([[0.03, 0.115, 0], [0.042, 0.2, -0.014], [0.05, 0.285, -0.03]], [0.021, 0.03, 0.011], 0.02), [0.04, 0.2, -0.01], 1, 1, 0.5), dn = rot(squash(chain([[-0.03, 0.115, 0], [-0.052, 0.195, -0.008], [-0.105, 0.225, 0.014], [-0.145, 0.195, 0.026]], [0.021, 0.029, 0.027, 0.01], 0.02), [-0.04, 0.2, 0], 1, 1, 0.55), [-0.04, 0.2, 0], 0, 0, 0);
  const inUp = chain([[0.031, 0.125, 0], [0.042, 0.2, 0], [0.049, 0.262, 0]], [0.009, 0.0165, 0.004], 0.01), inDn = chain([[-0.032, 0.125, 0], [-0.052, 0.19, 0], [-0.1, 0.216, 0], [-0.132, 0.197, 0]], [0.009, 0.0155, 0.014, 0.004], 0.01);
  H.sdf(S(0.015, dish(skull, e0, 0.021), up, dn, tuft([0, 0.13, 0.03], [0.1, 0.8, 0.6], 0.03, 0.013)), { min: [-0.18, -0.02, -0.08], max: [0.1, 0.31, 0.12], h: 0.005, tris: 2100, paint: (x, y, z, a, b, c) => { const n = noise(x * 70, y * 24, z * 70, 5); let q = mixc(dk, lt, clamp(0.55 + b * 0.3 + (n - 0.5) * 0.4)); if (y > 0.135) return { c: mixc(q, "#f4aab2", smooth(0.1, 0.4, c) * smooth(0.004, -0.002, Math.min(inUp(x, y, 0), inDn(x, y, 0)))), r: 0.8, f: 0.8 }; q = mixc(q, cream, Math.max(smooth(0.075, 0.09, z), smooth(0.034, 0.026, Math.hypot(Math.abs(x) - 0.047, y - 0.075)) * 0.8)); return { c: mixc(q, "#f59aa0", smooth(0.02, 0.006, Math.hypot(Math.abs(x) - 0.056, y - 0.045, z - 0.055)) * 0.55), r: 0.8, f: 0.95 }; } });
  H.sdf(ell(0, 0.056, 0.095, 0.0105, 0.0075, 0.007), { min: [-0.015, 0.044, 0.084], max: [0.015, 0.068, 0.106], h: 0.0025, tris: 120, c: "#ef7f8c", r: 0.3 });
  line(H, skull, [[0, 0.049, 0.098], [0, 0.038, 0.094]], 0.0022, { c: "#8a4a48", r: 0.8 }); for (const s of [-1, 1]) line(H, skull, [[0, 0.038, 0.094], [s * 0.012, 0.031, 0.09], [s * 0.024, 0.034, 0.085]], 0.0023, { c: "#8a4a48", r: 0.8 });
  for (const s of [-1, 1]) H.add(rbox(0.0085, 0.013, 0.004, 0.0015, 1), { at: [s * 0.0046, 0.026, 0.0895], c: "#ffffff", r: 0.4 });
  eyes(E, skull, e0, { r: 0.0195, ry: 0.0235, iris: "#2a1510", iris2: brown ? "#7a4a22" : "#5a6f9a", rim: "#1a0f0d", bulge: 0.5, fwd: 0.75 });
  scarf(B, [0, 0.211, 0.05], 0.066, 0.065, 0.021, brown ? "#2a5fa5" : "#c4122c", "#fff3df", { tilt: 0.1, len: 0.085, side: brown ? 1 : -1 });
  return { parts: [B, T, H, E], tris: 4700, err: 0.0014, ao: { dist: 0.2, rays: 90 } };
}

// ================= TORTUGAS =================
// escudos del caparazón: cinco centrales, cuatro por lado y el borde
const SCUTES = [[0, -0.74], [0, -0.38], [0, 0], [0, 0.37], [0, 0.7], ...[-1, 1].flatMap((s) => [[s * 0.47, -0.55], [s * 0.56, -0.19], [s * 0.56, 0.19], [s * 0.46, 0.53]])], RIM = 22;
const cell = (u, w) => { let a = 9, b = 9, id = 0; SCUTES.forEach(([x, z], i) => { const d = Math.hypot(u - x, w - z); if (d < a) { b = a; a = d; id = i; } else if (d < b) b = d; }); const r = Math.hypot(u, w), edge = 0.84; if (r > edge) { const t = (Math.atan2(u, w) / (PI * 2)) * RIM + 0.5, f = Math.abs(t - Math.floor(t) - 0.5); return { d: Math.abs(r - 0.93) * 2, g: Math.min(0.5 - f, (r - edge) * 1.6) * 0.5, rim: true, id: 40 + Math.floor(t) }; } return { d: a, g: Math.min((b - a) * 0.5, (edge - r) * 0.8), rim: false, id }; };
function turtle(kind) {
  const land = kind === "tierra", B = new Part("body"), at = land ? [0, 0.12, 0.2] : [0, 0.075, 0.25], H = new Part("head", at), E = new Part("eyes", at), out = [B];
  const [ax, ay, az, y0] = land ? [0.2, 0.2, 0.25, 0.09] : [0.235, 0.12, 0.3, 0.07], dome = ell(0, y0 - 0.02, 0, ax, ay, az), ring = squash(tor(0, y0, 0, ax * 0.93, 0.024), [0, y0, 0], 1, 0.62, (az * 0.94) / (ax * 0.93));
  const shell = (x, y, z) => { const d = S(0.018, sub(0.012, dome, (a, b) => b - y0 + 0.012), ring)(x, y, z); if (d > 0.05 || y < y0 - 0.004) return d; const c = cell(x / (ax * 1.02), z / (az * 1.02)); return d + 0.0075 * smooth(0.045, 0, c.g) - (c.rim ? 0.003 : land ? 0.017 * Math.max(0, 1 - c.d / 0.3) : 0.006 * Math.max(0, 1 - c.d / 0.33)); };
  const skinC = land ? (x, y, z, n) => mixc("#5d4c3a", "#927a5a", n) : (x, y, z, n) => mixc("#a9d9b0", "#cfeec4", n), spot = (x, y, z, s) => smooth(0.56, 0.63, noise(x * s, y * s, z * s, 11));
  const skin = (x, y, z) => { const n = noise(x * 30, y * 30, z * 30, 4), k = spot(x, y, z, land ? 46 : 40); return { c: mixc(skinC(x, y, z, n), land ? "#f08a3c" : "#4c9c7c", k * (land ? 0.75 : 0.85)), r: 0.6, f: 0.35 }; };
  B.sdf(shell, { min: [-ax - 0.05, y0 - 0.05, -az - 0.05], max: [ax + 0.05, y0 + ay + 0.03, az + 0.05], h: 0.0056, tris: 3600, paint: (x, y, z, a, b) => {
    const c = cell(x / (ax * 1.02), z / (az * 1.02)), n = noise(x * 40, y * 40, z * 40, c.id), ray = 0.5 + 0.5 * Math.sin(Math.atan2(x / ax - (SCUTES[c.id]?.[0] ?? 0), z / az - (SCUTES[c.id]?.[1] ?? 0)) * 9 + c.id); if (b < -0.3) return { c: land ? "#c9a052" : "#f2e6b8", r: 0.6, f: 0.2 };
    let q; if (land) q = c.rim ? mixc("#eeb452", "#5a3e26", smooth(0.05, 0.2, c.d)) : mixc(mixc("#ffcf66", "#dc9c40", n), "#5a3e26", smooth(0.115, 0.17, c.d + (n - 0.5) * 0.02)); else q = c.rim ? mixc("#2c7f6c", "#8fcf9a", n) : mixc(mixc("#175a50", "#2f927a", n), "#a6d98c", clamp(ray * smooth(0.3, 0.05, c.d) * 0.75 + smooth(0.1, 0, c.d) * 0.2));
    return { c: mixc(q, land ? "#150e0a" : "#f0e9b0", smooth(0.022, 0.006, c.g) * (land ? 0.75 : 0.9)), r: 0.34, f: 0.35 }; } });
  if (land) { const leg = mirror(S(0.02, cap(0.12, 0.12, 0.14, 0.152, 0.04, 0.178, 0.05, 0.046), cap(0.115, 0.12, -0.14, 0.145, 0.04, -0.175, 0.052, 0.047), ell(0.156, 0.022, 0.19, 0.05, 0.026, 0.05), ell(0.149, 0.022, -0.182, 0.052, 0.026, 0.05))); B.sdf(sub(0.008, S(0.03, leg, ell(0, 0.09, 0, 0.17, 0.045, 0.215), cap(0, 0.07, -0.22, 0.01, 0.05, -0.29, 0.024, 0.008)), floorCut), { min: [-0.23, -0.02, -0.31], max: [0.23, 0.2, 0.26], h: 0.0072, tris: 1700, paint: skin }); for (const s of [-1, 1]) for (const z of [0.236, -0.23]) for (let i = 0; i < 4; i++) B.add(ball(0.011, 8, 6), { at: [s * (0.126 + i * 0.02), 0.012, z - Math.abs(i - 1.5) * 0.008 * Math.sign(z)], c: "#e9d9b0", r: 0.4 }); }
  else {
    B.sdf(S(0.02, ell(0, 0.055, 0, 0.19, 0.042, 0.25), mirror(squash(chain([[0.12, 0.052, -0.2], [0.19, 0.036, -0.27], [0.215, 0.026, -0.34]], [0.036, 0.046, 0.02], 0.03), [0.15, 0.04, -0.27], 1, 0.42, 1)), cap(0, 0.05, -0.26, 0, 0.034, -0.35, 0.022, 0.006)), { min: [-0.28, -0.01, -0.38], max: [0.28, 0.12, 0.27], h: 0.0076, tris: 1200, paint: (x, y, z, a, b) => (b < -0.5 && Math.abs(x) < 0.2 && z > -0.24 ? { c: "#f6ecc0", r: 0.6, f: 0.2 } : skin(x, y, z)) });
    for (const s of [-1, 1]) { const F = new Part(s < 0 ? "flipL" : "flipR", [s * 0.155, 0.066, 0.16]); F.sdf(squash(chain([[0, 0, 0], [s * 0.1, -0.002, 0.065], [s * 0.21, -0.012, 0.035], [s * 0.29, -0.03, -0.085]], [0.044, 0.058, 0.05, 0.015], 0.05), [0, 0, 0], 1, 0.4, 1), { min: [s > 0 ? -0.05 : -0.34, -0.08, -0.13], max: [s > 0 ? 0.34 : 0.05, 0.05, 0.15], h: 0.0066, tris: 760, paint: skin }); out.push(F); }
  }
  const neck = land ? cap(0, -0.02, -0.06, 0, 0.035, 0.055, 0.044, 0.038) : cap(0, 0, -0.06, 0, 0.022, 0.05, 0.047, 0.045), c = land ? [0, 0.068, 0.1] : [0, 0.045, 0.1], skull = S(0.03, neck, ell(...c, land ? 0.056 : 0.069, land ? 0.05 : 0.06, land ? 0.066 : 0.08), ell(0, c[1] - 0.018, c[2] + (land ? 0.046 : 0.058), land ? 0.034 : 0.04, 0.029, 0.03)), e0 = land ? [0.042, 0.082, 0.136] : [0.05, 0.062, 0.14], er = land ? 0.018 : 0.0225;
  H.sdf(dish(skull, e0, er * 1.02), { min: [-0.09, -0.08, -0.11], max: [0.09, 0.13, 0.21], h: 0.005, tris: 1500, paint: (x, y, z, a, b) => { const s = skin(x, y, z), top = smooth(0.1, 0.6, b) * smooth(c[1] - 0.005, c[1] + 0.03, y); return { ...s, c: mixc(land ? mixc(s.c, "#f0b04a", smooth(0.2, -0.5, b) * 0.45) : mixc(mixc("#cfeec4", s.c, 0.35 + 0.65 * top), s.c, top * 0.5), "#f59a8c", smooth(0.022, 0.006, Math.hypot(Math.abs(x) - e0[0] - 0.006, y - e0[1] + 0.03, z - e0[2] + 0.004)) * 0.6) }; } });
  const my = c[1] - 0.026, mz = c[2] + (land ? 0.072 : 0.086); line(H, skull, [[-0.036, my + 0.013, mz - 0.03], [-0.02, my, mz - 0.006], [0, my - 0.003, mz], [0.02, my, mz - 0.006], [0.036, my + 0.013, mz - 0.03]], 0.0028, { c: land ? "#1d140d" : "#2b5c4a", r: 0.8 });
  for (const s of [-1, 1]) H.add(ball(0.0026, 6, 5), { at: snap(skull, [s * 0.008, c[1] + 0.004, mz + 0.002], 0), c: "#1d2a22", r: 0.8 });
  eyes(E, skull, e0, { r: er, ry: er * 1.16, iris: "#2a1a10", iris2: land ? "#a86a24" : "#4f8a5a", rim: "#14100c", bulge: 0.52, fwd: 0.3 });
  if (kind === "mar-gorro") santaHat(H, place(0.008, c[1] + 0.05, c[2] - 0.014, -0.18, 0, -0.12), 0.05, 1); if (kind === "mar-bufanda") scarf(H, [0, 0.014, 0.022], 0.05, 0.047, 0.017, "#c4122c", "#fff3df", { tilt: 1.15, len: 0.08, side: -1 }); if (land) santaHat(H, place(0, c[1] + 0.042, c[2] - 0.012, -0.15, 0, 0.12), 0.042, -1, "#1f7a4a");
  return { parts: [...out, H, E], tris: land ? 6400 : 6800, err: 0.0014, ao: { dist: 0.22, rays: 96 } };
}

// ================= LORITOS (cotorra verde de pecho gris) =================
function parrot(c1, hat) {
  const B = new Part("body"), at = [0, 0.232, 0.022], H = new Part("head", at), E = new Part("eyes", at), T = new Part("tail", [0, 0.07, -0.05]);
  const lean = (f) => rot(f, [0, 0.12, 0], -0.2), body = lean(S(0.035, ell(0, 0.13, 0, 0.069, 0.1, 0.069), ell(0, 0.205, 0.004, 0.056, 0.06, 0.055)));
  const sc = (u, v, n) => { const q = v * n, k = Math.floor(q), f = q - k, h = u * n * 0.8 + (k % 2) * 0.5, g = h - Math.floor(h) - 0.5; return smooth(0.1, -0.08, f - 0.78 + g * g * 1.5); }; // plumas en escamas
  B.sdf(S(0.012, body, mirror(S(0.008, cap(0.026, 0.055, 0.012, 0.027, 0.014, 0.022, 0.017, 0.0085), cap(0.027, 0.009, 0.02, 0.018, 0.007, 0.05, 0.0075, 0.0055), cap(0.027, 0.009, 0.02, 0.036, 0.007, 0.05, 0.0075, 0.0055), cap(0.027, 0.009, 0.02, 0.028, 0.007, -0.008, 0.007, 0.005)))), { min: [-0.09, -0.005, -0.1], max: [0.09, 0.28, 0.1], h: 0.0046, tris: 1900, paint: (x, y, z, a, b, c) => {
    if (y < 0.034) return { c: "#8d8781", r: 0.6, f: 0.1 }; const n = noise(x * 60, y * 60, z * 60, 2), k = sc(Math.atan2(x, z) * 0.06, y, 62), front = brush(Math.min(z + 0.012 - Math.abs(x) * 0.25, y - 0.115), 0.01, x, y, z, 0.5);
    return { c: mixc(mixc(mixc("#3f9636", "#8bd65c", clamp(n * 0.6 + k * 0.5)), "#c5e070", smooth(0.13, 0.08, y) * smooth(-0.01, 0.03, z) * 0.7), mixc("#c9d0cb", "#f4f6f1", clamp(0.25 + k * 0.6 + n * 0.3)), front), r: 0.62, f: 0.6 }; } });
  // alas plegadas, con las remeras azules
  for (const s of [-1, 1]) B.sdf(lean(S(0.012, squash(ell(s * 0.064, 0.145, -0.012, 0.024, 0.075, 0.052), [s * 0.064, 0.145, -0.012], 0.8, 1, 1), squash(cap(s * 0.06, 0.13, -0.03, s * 0.03, 0.028, -0.066, 0.036, 0.009), [s * 0.05, 0.08, -0.04], 0.5, 1, 1))), { min: [s > 0 ? 0 : -0.1, 0.0, -0.13], max: [s > 0 ? 0.1 : 0, 0.24, 0.07], h: 0.0048, tris: 720, paint: (x, y, z) => { const k = sc(z, y, 46), n = noise(x * 50, y * 50, z * 50, 7), blue = brush(0.105 - y, 0.012, x, y, z, 0.5); return { c: mixc(mixc("#2f8a30", "#7fd052", clamp(k * 0.7 + n * 0.35)), mixc("#1f4fa8", "#5a9bea", k), blue), r: 0.55, f: 0.6 }; } });
  T.sdf(squash(chain([[0, 0, 0], [0, -0.08, -0.05], [0, -0.17, -0.092]], [0.034, 0.028, 0.008], 0.03), [0, 0, 0], 1, 1, 0.55), { min: [-0.05, -0.2, -0.13], max: [0.05, 0.04, 0.03], h: 0.0052, tris: 420, paint: (x, y) => ({ c: mixc(mixc("#2f8a30", "#7fd052", 0.5 + 0.5 * Math.sin(x * 260)), "#2f6fc0", smooth(-0.09, -0.17, y) * 0.6), r: 0.6, f: 0.5 }) });
  const skull = S(0.02, ell(0, 0.034, 0.006, 0.057, 0.054, 0.055), ell(0, -0.01, 0, 0.048, 0.035, 0.046)), e0 = [0.036, 0.04, 0.045];
  H.sdf(S(0.01, dish(skull, e0, 0.0145), tuft([0, 0.083, 0], [0.1, 0.8, -0.6], 0.034, 0.012), tuft([0.008, 0.08, -0.012], [0.3, 0.7, -0.7], 0.03, 0.011)), { min: [-0.075, -0.055, -0.075], max: [0.075, 0.13, 0.075], h: 0.0042, tris: 1300, paint: (x, y, z) => { const k = sc(Math.atan2(x, z) * 0.05, y + 0.1, 72), n = noise(x * 70, y * 70, z * 70, 5), f = brush(z - 0.008 - Math.max(0, y - 0.045) * 0.6, 0.006, x, y, z, 0.4); return { c: mixc(mixc(mixc("#3f9636", "#8bd65c", clamp(k * 0.5 + n * 0.5)), mixc("#d5dbd6", "#f8faf6", clamp(k * 0.5 + n * 0.5)), f), "#f6a79a", smooth(0.016, 0.004, Math.hypot(Math.abs(x) - 0.042, y - 0.018, z - 0.036)) * 0.6), r: 0.62, f: 0.6 }; } });
  H.sdf(S(0.006, chain([[0, 0.032, 0.048], [0, 0.029, 0.074], [0, 0.008, 0.083]], [0.0205, 0.0155, 0.0035], 0.012), ell(0, 0.008, 0.056, 0.0135, 0.0115, 0.014)), { min: [-0.03, -0.01, 0.03], max: [0.03, 0.06, 0.1], h: 0.0034, tris: 320, paint: (x, y) => ({ c: mixc("#e9935c", "#ffd9ae", smooth(0.005, 0.045, y)), r: 0.28 }) });
  eyes(E, skull, e0, { r: 0.0138, ry: 0.0152, iris: "#2a160e", iris2: "#7a4524", rim: "#1a120e", bulge: 0.55, fwd: 0.25 });
  if (hat) santaHat(H, place(0.004, 0.076, -0.004, -0.12, 0, -0.1), 0.036, 1); scarf(B, [0, 0.212, 0.014], 0.05, 0.05, 0.0145, c1, "#fff3df", { tilt: 0.05, len: 0.06, side: hat ? -1 : 1 });
  return { parts: [B, T, H, E], tris: 5200, err: 0.0011, ao: { dist: 0.16, rays: 90, ground: null } };
}

// ================= CARDENALES =================
function cardinal(fly) {
  const B = new Part("body"), E = new Part("eyes"), out = [B, E], red = (n) => mixc("#a80f1e", "#ee3a34", n), dark = "#1d1113";
  const f = S(0.02, ell(0, 0.075, 0, 0.044, 0.05, 0.062), ell(0, 0.118, 0.034, 0.036, 0.035, 0.036)), t = fly ? [[0, 0.075, -0.05], [0, 0.08, -0.12], [0, 0.082, -0.18]] : [[0, 0.06, -0.045], [0, 0.03, -0.11], [0, 0.0, -0.165]];
  B.sdf(S(0.008, f, squash(chain(t, [0.026, 0.02, 0.013], 0.02), [0, t[1][1], -0.1], 1, 0.45, 1), tuft([0, 0.146, 0.026], [0, 0.85, -0.6], 0.06, 0.015)), { min: [-0.06, -0.02, -0.21], max: [0.06, 0.22, 0.09], h: 0.0044, tris: 1100, paint: (x, y, z) => { const n = noise(x * 90, y * 40, z * 60, 3); return { c: mixc(red(clamp(n + (y - 0.08) * 3)), dark, smooth(0.03, 0.022, Math.hypot(x, y - 0.112, z - 0.068))), r: 0.65, f: 0.8 }; } });
  B.add(new THREE.ConeGeometry(0.0125, 0.03, 8), { at: [0, 0.112, 0.078], rot: [PI / 2, 0, 0], c: "#f58a2c", r: 0.3 });
  for (const s of [-1, 1]) E.add(ball(0.0066, 8, 6), { at: [s * 0.024, 0.124, 0.056], c: "#0a0606", r: 0.1 }), E.add(ball(0.0022, 5, 4), { at: [s * 0.027, 0.1275, 0.0605], c: "#ffffff", e: 0.6 });
  if (fly) for (const s of [-1, 1]) { const W = new Part(s < 0 ? "wingL" : "wingR", [s * 0.034, 0.09, 0.008]); W.sdf(squash(chain([[0, 0, 0], [s * 0.06, 0.004, 0.012], [s * 0.12, 0.004, -0.004], [s * 0.18, 0.002, -0.035]], [0.026, 0.036, 0.03, 0.008], 0.02), [0, 0, 0], 1, 0.22, 1.25), { min: [s > 0 ? -0.03 : -0.2, -0.02, -0.09], max: [s > 0 ? 0.2 : 0.03, 0.025, 0.07], h: 0.005, tris: 300, paint: (x, y, z) => ({ c: mixc(red(noise(x * 60, y * 60, z * 60)), "#5e0a14", smooth(0.0, -0.05, z) * (0.5 + 0.5 * Math.sin(x * 240))), r: 0.65, f: 0.7 }) }); out.push(W); }
  else { for (const s of [-1, 1]) B.sdf(squash(cap(s * 0.04, 0.085, 0.01, s * 0.026, 0.045, -0.08, 0.028, 0.008), [s * 0.035, 0.07, -0.02], 0.4, 1, 1), { min: [s > 0 ? 0 : -0.07, 0.02, -0.1], max: [s > 0 ? 0.07 : 0, 0.13, 0.05], h: 0.0048, tris: 240, paint: (x, y, z) => ({ c: mixc("#7e0c18", "#c92027", 0.5 + 0.5 * Math.sin(z * 230 + y * 90)), r: 0.65, f: 0.7 }) }); for (const s of [-1, 1]) B.add(tube([[s * 0.014, 0.04, 0.006], [s * 0.015, 0.002, 0.012]], 0.0035, 3, 5), { c: "#6a4a3a", r: 0.7 }); }
  return { parts: out, tris: 1500, err: 0.0012, ao: { dist: 0.1, rays: 64, ground: null } };
}

export const models = {
  ciervo: () => deer(false), cervatillo: () => deer(true), zorro: fox, conejo: () => rabbit(false), "conejo-cafe": () => rabbit(true),
  "tortuga-mar-a": () => turtle("mar-gorro"), "tortuga-mar-b": () => turtle("mar-bufanda"), "tortuga-tierra": () => turtle("tierra"),
  lorito: () => parrot("#c4122c", true), lorita: () => parrot("#6b2fa0", false), cardenal: () => cardinal(true), "cardenal-posado": () => cardinal(false),
};
