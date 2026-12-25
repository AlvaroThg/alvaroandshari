// Ayudas para animales: apoyar puntos sobre la superficie, peinar mechones y pintar manchas con borde de pelo.
import { S, U, tuft, noise, rng, smooth } from "./sdf.mjs";
import { tube, mixc } from "./taller.mjs";

export const normal = (f, x, y, z, e = 0.002) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };
// lleva un punto a la superficie (off = cuánto queda por fuera)
export const snap = (f, p, off = 0) => { let [x, y, z] = p; for (let i = 0; i < 8; i++) { const d = f(x, y, z) - off, n = normal(f, x, y, z); x -= n[0] * d * 0.9; y -= n[1] * d * 0.9; z -= n[2] * d * 0.9; } return [x, y, z]; };
// mechones peinados: puntos aproximados, dirección de caída y largo
export const fur = (f, pts, { len = 0.06, r = 0.02, lift = 0.45, flow = () => [0, -1, 0], seed = 1, sag = 0.12 } = {}) => {
  const R = rng(seed);
  return pts.map((p0) => {
    const p = snap(f, p0), n = normal(f, ...p), fl = flow(...p), dn = fl[0] * n[0] + fl[1] * n[1] + fl[2] * n[2];
    const t = fl.map((v, i) => v - n[i] * dn), l = Math.hypot(...t) || 1, j = () => (R() - 0.5) * 0.35, k = 0.8 + R() * 0.45;
    const d = t.map((v, i) => v / l + n[i] * lift + j());
    return tuft(p.map((v, i) => v - n[i] * r * 0.35), d, (p0[3] ?? 1) * len * k, r * (0.85 + R() * 0.3), n.map((v) => -v * sag));
  });
};
// anillo de puntos alrededor de un eje vertical
export const ringPts = (cx, y, cz, rx, rz, n, a0 = 0, a1 = Math.PI * 2, jit = 0, seed = 3) => { const R = rng(seed); return Array.from({ length: n }, (_, i) => { const a = a0 + ((a1 - a0) * (i + 0.5)) / n; return [cx + Math.sin(a) * rx, y + (R() - 0.5) * jit, cz + Math.cos(a) * rz]; }); };
// borde irregular, como pelo: mezcla entre 0 y 1 con pinceladas
export const brush = (v, w, x, y, z, amp = 0.5, s = 5) => smooth(-w, w, v + (noise(x * 55, y * 16, z * 55, s) - 0.5) * amp * w * 4 + (noise(x * 24, y * 9, z * 24, s + 7) - 0.5) * amp * w * 3);
export const line = (part, f, pts, r, opt, off = 0.0005) => part.add(tube(pts.map((p) => snap(f, p, off)), typeof r === "function" ? r : (t) => r * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)))), 14, 6), opt);
export { S, U, mixc };
