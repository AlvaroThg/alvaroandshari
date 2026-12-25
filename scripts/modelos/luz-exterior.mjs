// Terreno y luz de los dos escenarios al aire libre. Solo matemáticas: lo usan el horneador (en varios hilos) y las piezas.
import { noise, fbm, smooth, mix, clamp } from "./sdf.mjs";
const { hypot: H, sin, cos, sqrt, abs, exp, PI } = Math;
const unit = (v) => { const l = H(...v); return v.map((q) => q / l); };
const seg = (px, pz, ax, az, bx, bz) => { const ux = bx - ax, uz = bz - az, t = clamp(((px - ax) * ux + (pz - az) * uz) / (ux * ux + uz * uz)); return [H(px - ax - ux * t, pz - az - uz * t), t]; };

// ================= BOSQUE =================
export const riverZ = (x) => -9.8 + 2.4 * sin(x * 0.14 + 0.25);
export const RIVER = 1.35, WATER = -0.36; // media anchura y altura del agua
export const CABIN = { x: 3.6, z: -16.2, rot: -0.2 }, BRIDGE = { x: -2.2, z: riverZ(-2.2) };
const riverD = (x, z) => abs(z - riverZ(x)) / sqrt(1 + (2.4 * 0.14 * cos(x * 0.14 + 0.25)) ** 2);
// sendero pisado: árbol → puente → cabaña, y otro hacia el claro de los animales
const PATHS = [[[0.9, -4.4], [-1.2, -6.2], [-2.2, -7.9], [-2.2, -12.6], [-0.4, -13.6], [2.6, -13.9]], [[-4.0, 1.6], [-6.4, 0.6], [-9.2, -1.2], [-13, -2.2]]];
const pathD = (x, z) => { let d = 9, s = 0, L = 0; for (const p of PATHS) { L = 0; for (let i = 0; i < p.length - 1; i++) { const l = H(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]), [q, t] = seg(x, z, ...p[i], ...p[i + 1]); if (q < d) { d = q; s = L + t * l; } L += l; } } return [d, s]; };
function forestH(x, z) {
  const r = H(x, z), f = smooth(4.6, 9.5, r);
  let h = f * (1.5 * (fbm(x * 0.1, 0.5, z * 0.1, 3, 2) - 0.46) + 0.22 * (noise(x * 0.5, 0, z * 0.5, 5) - 0.5));
  h += smooth(17, 44, r) * (2.6 + 5.5 * fbm(x * 0.045, 7, z * 0.045, 9, 2));
  const c = H(x - CABIN.x, z - CABIN.z); h = mix(h, 0.32, smooth(5.2, 3.0, c)); // explanada de la cabaña
  h = mix(h, -0.62, smooth(RIVER + 1.5, RIVER - 0.45, riverD(x, z) + 0.25 * (noise(x * 0.9, 0, z * 0.9, 8) - 0.5)));
  return h;
}
function forestDetail(x, z) {
  const [d, s] = pathD(x, z), rd = riverD(x, z), k = smooth(0.62, 0.34, d + 0.22 * (noise(x * 3, 0, z * 3, 2) - 0.5)) * smooth(RIVER + 0.3, RIVER + 0.9, rd);
  let h = 0.02 * sin(x * 1.3 + z * 2.6 + 2.5 * noise(x * 0.5, 3, z * 0.5, 4)) * smooth(0.35, 0.7, noise(x * 0.25, 1, z * 0.25, 6)) * smooth(3.5, 6, H(x, z)) + 0.012 * noise(x * 4.5, 0, z * 4.5, 1); // ondas del viento
  if (k > 0) { const u = s / 0.34, i = Math.floor(u), side = i % 2 ? 0.11 : -0.11, a = u - i - 0.5; h -= 0.045 * k + 0.012 * k * noise(x * 11, 0, z * 11, 9); const [d2] = pathD(x, z); h -= 0.03 * k * smooth(0.36, 0.2, H(a * 0.9, (d2 - abs(side)) * 3.2)); }
  // huellas de conejo cruzando la nieve
  for (const [ax, az, bx, bz] of [[4.6, -5.4, 9.5, 2.5], [-5.4, 4.6, -11, 6.5], [2.2, 6.0, 9.6, 5.4]]) { const [q, t] = seg(x, z, ax, az, bx, bz), L = H(bx - ax, bz - az), v = (t * L) / 0.62, f = v - Math.floor(v); if (q < 0.16) { const p = (fx, fq, w, l) => smooth(1, 0.55, H((f - fx) * 0.62 / l, (q - fq) / w)); h -= 0.028 * Math.max(p(0.25, 0.055, 0.034, 0.075), p(0.62, 0.0, 0.03, 0.036), p(0.78, 0.02, 0.03, 0.036)); } }
  return h;
}
const SUN_F = unit([-0.74, 0.6, 0.2]);
const forestSky = (x, y, z) => { const u = clamp(y), s = Math.max(0, x * SUN_F[0] + y * SUN_F[1] + z * SUN_F[2]), k = Math.pow(1 - u, 3), g = 0.5 * Math.pow(s, 6); return [mix(0.21, 0.74, k) + g * 1.0, mix(0.34, 0.62, k) + g * 0.7, mix(0.68, 0.74, k) + g * 0.35]; };

// ================= PLAZA =================
export const ROAD = [8.35, 10.0], FRONT = 11.9; // calle circular y línea de fachadas
export const LAMPS = Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * PI * 2; return [sin(a) * 7.75, -cos(a) * 7.75, a]; });
export const RINK = { x: -6.15, z: 0.4, rx: 1.75, rz: 1.95 };
function cityH(x, z) { const r = H(x, z); let h = r > 10.02 ? 0.1 : 0; if (r > ROAD[0] && r < ROAD[1] + 0.02) h = -0.05; return h; }
function cityDetail(x, z) {
  const r = H(x, z), a = Math.atan2(x, -z), snow = citySnow(x, z), rk = H((x - RINK.x) / RINK.rx, (z - RINK.z) / RINK.rz);
  if (rk < 1.02) return 0;
  let h = 0; if (r < 16) { const [d] = cobble(x, z); h = -0.022 * smooth(0.035, 0.0, d) * (1 - snow * 0.85); }
  h += snow * (0.03 * noise(x * 1.6, 0, z * 1.6, 3) + 0.012 * noise(x * 6, 0, z * 6, 4));
  if (r > ROAD[0] && r < ROAD[1]) for (const q of [8.78, 9.52]) h -= 0.02 * snow * smooth(0.13, 0.06, abs(r - q + 0.05 * sin(a * 7))); // rodadas
  return h;
}
// adoquines en anillos: distancia a la junta y número de piedra
export function cobble(x, z) { const r = H(x, z), w = 0.33, k = Math.floor(r / w), n = Math.max(6, Math.round((2 * PI * (k + 0.5) * w) / 0.36)), t = ((Math.atan2(x, z) / (2 * PI) + 1) * n + (k % 2) * 0.5) % n, i = Math.floor(t), fr = r / w - k, ft = t - i; return [Math.min(fr, 1 - fr) * w < Math.min(ft, 1 - ft) * 0.36 ? Math.min(fr, 1 - fr) * w : Math.min(ft, 1 - ft) * 0.36, k * 131 + i]; }
// cuánta nieve cubre el suelo (0..1)
export function citySnow(x, z) {
  const r = H(x, z), n = fbm(x * 0.45, 2, z * 0.45, 11, 3), a = Math.atan2(x, -z); let s = smooth(0.4, 0.56, n + 0.16 * smooth(3.4, 1.2, r) + 0.12 * smooth(6.2, 7.6, r));
  if (r > ROAD[0] - 0.12 && r < ROAD[1] + 0.12) { s = 0.5 * smooth(0.5, 0.66, n); for (const q of [8.78, 9.52]) s *= 1 - 0.9 * smooth(0.2, 0.08, abs(r - q + 0.05 * sin(a * 7))); const e = Math.min(r - ROAD[0] + 0.12, ROAD[1] + 0.12 - r) - 0.16 * noise(a * 26, r > 9 ? 1 : 5, 2, 7); s = Math.max(s, smooth(0.2, 0.08, e)); }
  if (r > ROAD[1] + 0.12) s = Math.max(s * 0.8, smooth(11.4, 11.85, r));
  return clamp(s);
}
const hx = (c) => (typeof c === "string" ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c), mixc = (a, b, t) => { const p = hx(a), q = hx(b), k = clamp(t); return p.map((v, i) => v + (q[i] - v) * k); };
// color del suelo: adoquines, bordillo, calzada, paso de cebra y nieve
function floorColor(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(x, -z), s = citySnow(x, z), g = noise(x * 9, 1, z * 9, 2); let c;
  if (r > ROAD[0] && r < ROAD[1]) { c = mixc("#2c3044", "#434861", 0.6 * g + 0.4 * noise(x * 40, 2, z * 40)); for (const k of [0.16, 1.73, 3.3, 4.87]) { let d = (((a - k) % (2 * PI)) + 3 * PI) % (2 * PI) - PI; d *= r; if (Math.abs(d) < 0.95 && ((r - ROAD[0]) / 0.275) % 1 < 0.55) c = mixc(c, "#e6e8f2", 0.8); } if (abs(r - 9.17) < 0.035 && ((a + 7) * 9) % 1 < 0.5) c = mixc(c, "#f0d9a0", 0.75); }
  else if (r > ROAD[0] - 0.17 && r <= ROAD[0]) c = mixc("#a9a6b4", "#c9c6d0", g); else { const [d, id] = cobble(x, z), n = (Math.sin(id * 12.9898) * 43758.5453) % 1, k = Math.abs(n); c = mixc(mixc(["#8a6f68", "#7c7a8a", "#9a8274", "#6f6c80"][Math.floor(k * 4) % 4], "#b9a898", 0.35 * g), "#38303c", smooth(0.05, 0.008, d) * 0.9); }
  return mixc(c, mixc("#e4ecff", "#ffffff", g), s);
}
const MOON = unit([0.42, 0.72, -0.5]);
const citySky = (x, y, z) => { const u = clamp(y), k = Math.pow(1 - u, 4); return [mix(0.055, 0.17, k), mix(0.085, 0.15, k), mix(0.2, 0.27, k)]; };

export const LUZ = {
  bosque: { ground: forestH, detail: forestDetail, sky: forestSky, sun: { dir: SUN_F, color: [1.42, 1.08, 0.74], size: 0.035 }, lamps: [], R: 23, amb: [0.42, 0.46, 0.6],
    albedo: (x, z) => { const [d] = pathD(x, z), k = smooth(0.6, 0.3, d), w = smooth(RIVER + 0.15, RIVER - 0.3, riverD(x, z)); return [mix(mix(0.9, 0.84, k), 0.2, w), mix(mix(0.93, 0.86, k), 0.26, w), mix(mix(0.97, 0.91, k), 0.33, w)]; } },
  ciudad: { ground: cityH, detail: cityDetail, sky: citySky, sun: { dir: MOON, color: [0.27, 0.36, 0.6], size: 0.03 }, R: 12.4, amb: [0.09, 0.11, 0.2],
    paint: floorColor,
    albedo: (x, z) => { const s = citySnow(x, z); return [mix(0.25, 0.86, s), mix(0.23, 0.9, s), mix(0.24, 0.96, s)]; } },
};
// normal del suelo con el detalle fino (huellas, juntas, ondas)
export const groundN = (L, x, z, e = 0.02) => { const h = (a, b) => L.ground(a, b) + L.detail(a, b), nx = h(x - e, z) - h(x + e, z), nz = h(x, z - e) - h(x, z + e), l = H(nx, 2 * e, nz); return [nx / l, (2 * e) / l, nz / l]; };
