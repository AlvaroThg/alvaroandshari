// El salón: cada función coloca una pieza ya en su sitio de la habitación (radio 8 m, centro = árbol).
import * as THREE from "three";
import { rng, noise, smooth, clamp, S, U, sub, sph, ell, cap, box, cyl, rot, move } from "./sdf.mjs";
import { Part, rbox, ball, lathe, drum, curve, tube, extrude, shape, mixc } from "./taller.mjs";
import { M, around, GOLD, brick, twig, bauble, garland, wreath, candle, pillow, plaid, flakeAt, stocking, foliage, bowGeometry, sheet, bulbC } from "./decoracion.mjs";
import { teddy, nutcracker } from "./objetos.mjs";
const PI = Math.PI;
const wood = (a, b, s = 1) => (x, y, z) => { const g = 0.5 + 0.5 * Math.sin((y * 3 + z * 2) * 14 * s + noise(x * 3 * s, y * 20 * s, z * 20 * s) * 7); return { c: mixc(a, b, 0.2 + g * 0.6 + noise(x * 5, y * 40, z * 40, 3) * 0.2), r: 0.5, f: 0.15 }; };
const W1 = wood("#4a2614", "#7d4526"), W2 = wood("#6e3d20", "#a5653a"), W3 = wood("#351b10", "#5e3119");
const CREAM = { c: "#f3e6cd", r: 0.6, f: 0.2 };

export function walls(P) {
  const R = 7.97;
  const ring = (pts, o) => { const g = lathe(pts, 128); const p = g.getAttribute("normal"); P.add(g, o); };
  // zócalo, moldura y cornisa (perfiles hacia dentro)
  const inv = (pts) => pts.map(([d, y]) => [R - d, y]).reverse();
  ring(inv([[0, 0], [0.09, 0], [0.09, 0.15], [0.07, 0.19], [0.045, 0.21], [0.03, 0.25], [0, 0.26]]), CREAM);
  ring(inv([[0, 1.18], [0.04, 1.19], [0.055, 1.22], [0.1, 1.25], [0.115, 1.29], [0.1, 1.33], [0.05, 1.35], [0, 1.36]]), CREAM);
  ring(inv([[0, 5.6], [0.05, 5.62], [0.08, 5.7], [0.18, 5.78], [0.26, 5.9], [0.28, 6.0], [0, 6.0]]), CREAM);
  // paneles del friso
  const n = 40, step = (PI * 2) / n;
  for (let i = 0; i < n; i++) { const a = i * step, m = around(a, R - 0.012), w = 1.02, h = 0.72, y = 0.72; for (const [x, yy, ww, hh] of [[0, y + h / 2, w, 0.05], [0, y - h / 2, w, 0.05], [-w / 2, y, 0.05, h + 0.05], [w / 2, y, 0.05, h + 0.05]]) P.add(rbox(ww, hh, 0.04, 0.014, 1), { at: [x, yy, 0.012], matrix: m, ...CREAM }); }
}

export function fireplace(P) {
  const m = M(0, 0, -7.15), r = rng(11), add = (g, o) => P.add(g, { ...o, matrix: o.matrix ? m.clone().multiply(o.matrix) : m });
  const col = () => mixc(mixc("#8e3a28", "#b8573a", r()), r() > 0.82 ? "#d98a62" : "#6e2a20", r() * 0.45);
  const W = 3.1, H = 2.14, zf = 0.45, ow = 0.84, oh = 0.86, rad = 0.84; // hueco con arco
  const inside = (x, y, e = 0) => Math.abs(x) < ow + e && (y < oh || Math.hypot(x, (y - oh) * 1.45) < rad + e);
  add(rbox(W, H, 0.7, 0.01, 1), { at: [0, H / 2, -0.02], c: "#c9ad92", r: 0.95 }); // mortero (detrás de los ladrillos)
  const bw = 0.31, bh = 0.142;
  for (let j = 0; j < 15; j++) for (let i = -6; i <= 6; i++) { const x = (i + (j % 2 ? 0.5 : 0)) * bw, y = 0.075 + j * bh; if (Math.abs(x) > W / 2 - 0.06 || inside(x, y, 0.235)) continue; add(brick(bw - 0.026, bh - 0.024, 0.13, 0.017), { at: [x, y, zf - 0.075 + r() * 0.022], rot: [0, 0, (r() - 0.5) * 0.02], c: col(), r: 0.92, f: 0.15 }); }
  for (const s of [-1, 1]) for (let j = 0; j < 15; j++) for (let k = 0; k < 2; k++) add(brick(0.33, bh - 0.024, 0.1, 0.017), { at: [s * (W / 2 - 0.01), 0.075 + j * bh, 0.22 - k * 0.36 - (j % 2 ? 0.12 : 0)], rot: [0, s * PI / 2, 0], c: col(), r: 0.92, f: 0.15 });
  // dovelas del arco y jambas de piedra clara
  for (let i = 0; i <= 12; i++) { const a = -PI / 2 + (i / 12) * PI, x = Math.sin(a) * (rad + 0.12), y = oh + (Math.cos(a) * (rad + 0.12)) / 1.45 + 0.03, key = i === 6; add(brick(key ? 0.23 : 0.205, key ? 0.34 : 0.27, 0.2, 0.022), { at: [x, y + (key ? 0.03 : 0), zf - 0.04 + (key ? 0.04 : 0)], rot: [0, 0, -Math.atan2(Math.sin(a), Math.cos(a) / 1.1)], c: mixc("#d8c3a6", "#b99c7e", r() * 0.7), r: 0.9, f: 0.2 }); }
  for (const s of [-1, 1]) for (let j = 0; j < 4; j++) add(brick(0.25 + (j % 2) * 0.05, 0.205, 0.2, 0.022), { at: [s * (ow + 0.12 + (j % 2) * 0.025), 0.11 + j * 0.213, zf - 0.04], c: mixc("#d8c3a6", "#b99c7e", r() * 0.7), r: 0.9, f: 0.2 });
  // interior tiznado: el fondo se ve por delante del mortero gracias a una caja oscura
  const dark = { paint: (x, y) => ({ c: mixc("#1c0f0b", "#4a2418", smooth(1.3, 0, y) * 0.8), r: 1 }) };
  const arch = shape((s) => { s.moveTo(-ow, 0); s.lineTo(ow, 0); s.lineTo(ow, oh); for (let i = 0; i <= 16; i++) { const a = PI / 2 - (i / 16) * PI; s.lineTo(Math.sin(a) * rad, oh + (Math.cos(a) * rad) / 1.45); } s.closePath(); });
  const back = new THREE.ShapeGeometry(arch, 12); add(back, { at: [0, 0.02, zf - 0.115], ...dark });
  // piedra del hogar
  add(rbox(3.9, 0.16, 1.5, 0.04), { at: [0, 0.08, 0.6], paint: (x, y, z) => ({ c: mixc("#b7a18a", "#8f7a66", noise(x * 6, y * 6, z * 6) * 0.9), r: 0.85, f: 0.15 }) });
  // campana de la chimenea hasta el techo
  add(new THREE.CylinderGeometry(1.42, 1.86, 3.5, 4, 1).rotateY(PI / 4), { at: [0, 4.35, -0.12], s: [1, 1, 0.42], c: "#c9ad92", r: 0.95 });
  for (let j = 0; j < 24; j++) { const y = 2.72 + j * bh, k = (y - 2.6) / 3.5, hw = (1.86 - 0.44 * k) * 0.7071, z = -0.12 + hw * 0.42; for (let i = -5; i <= 5; i++) { const x = (i + (j % 2 ? 0.5 : 0)) * bw; if (Math.abs(x) > hw - 0.08) continue; add(brick(bw - 0.026, bh - 0.024, 0.09, 0.017), { at: [x, y, z + 0.005 + r() * 0.018], rot: [-0.055, 0, 0], c: col(), r: 0.92, f: 0.15 }); } }
  // repisa de madera con moldura y ménsulas
  add(rbox(3.7, 0.15, 0.92, 0.035), { at: [0, 2.36, 0.14], paint: W2 }); add(rbox(3.44, 0.1, 0.8, 0.03), { at: [0, 2.245, 0.12], paint: W1 }); add(rbox(3.24, 0.07, 0.72, 0.02), { at: [0, 2.17, 0.1], paint: W2 });
  for (const s of [-1, 1]) { const c = extrude(shape((q) => { q.moveTo(0, 0); q.lineTo(0.3, 0); q.quadraticCurveTo(0.29, -0.14, 0.13, -0.2); q.quadraticCurveTo(0.03, -0.25, 0.02, -0.4); q.lineTo(0, -0.4); q.closePath(); }), 0.16, 0.015, 2, 8); add(c, { at: [s * 1.36 - 0.08, 2.15, 0.4], rot: [0, -PI / 2, 0], s: [1, 1, 1], paint: W1, matrix: M(s * 0, 0, 0) }); }
  // leña y parrilla
  const log = (x, y, z, L, R, ry, rz) => { const g = lathe([[0, -L / 2], [R * 0.93, -L / 2], [R, -L / 2 + 0.015], [R * 1.04, -L * 0.1], [R * 0.97, L * 0.2], [R, L / 2 - 0.015], [R * 0.93, L / 2], [0, L / 2]], 14); add(g, { at: [x, y, z], rot: [0, ry, PI / 2 + rz], paint: (a, b, c) => { const q = Math.hypot(a, c); return Math.abs(b) > L / 2 - 0.012 ? { c: mixc("#e3b57c", "#a8693a", 0.5 + 0.5 * Math.sin(q * 170)), r: 0.9 } : { c: mixc("#2e1a10", "#6d4427", noise(a * 30, b * 5, c * 30)), r: 0.95 }; } }); };
  log(-0.16, 0.3, 0.42, 0.95, 0.085, 0.12, 0.05); log(0.2, 0.31, 0.56, 0.9, 0.08, -0.15, -0.04); log(0.02, 0.45, 0.48, 0.82, 0.075, 0.3, 0.1);
  for (const x of [-0.42, 0.42]) { add(tube([[x, 0.17, 0.72], [x, 0.3, 0.7], [x, 0.22, 0.45], [x, 0.17, 0.3]], 0.016, 12, 6), { c: "#26211f", r: 0.5, m: 0.7 }); add(ball(0.035, 10, 8), { at: [x, 0.34, 0.72], ...GOLD }); }
  for (let i = 0; i < 26; i++) add(new THREE.IcosahedronGeometry(0.03 + r() * 0.035, 0), { at: [(r() - 0.5) * 1.0, 0.18 + r() * 0.04, 0.42 + (r() - 0.5) * 0.25], rot: [r() * 6, r() * 6, 0], paint: () => ({ c: mixc("#ff5a14", "#3a1208", r()), e: 0.5 * r(), r: 1 }) });
  // guirnalda, velas, corona y calcetines
  garland(P, [[-1.75, 2.5, 0.52], [-1.2, 2.47, 0.6], [-0.6, 2.42, 0.62], [0, 2.48, 0.6], [0.6, 2.42, 0.62], [1.2, 2.47, 0.6], [1.75, 2.5, 0.52]], { n: 112, len: 0.27, matrix: m, seed: 21, every: 7 });
  for (const s of [-1, 1]) garland(P, [[s * 1.78, 2.5, 0.5], [s * 1.86, 2.2, 0.5], [s * 1.8, 1.85, 0.5], [s * 1.84, 1.55, 0.5]], { n: 34, len: 0.24, matrix: m, seed: 31 + s, every: 8 });
  add(bowGeometry("#c8102e", false, 1.25, true), { at: [0, 2.45, 0.8], s: 0.27 }); for (const s of [-1, 1]) add(bowGeometry("#c8102e", false, 1.2, true), { at: [s * 1.78, 2.5, 0.72], s: 0.19 });
  for (const [x, h] of [[-1.5, 0.42], [-1.32, 0.3], [1.5, 0.42], [1.32, 0.3]]) candle(P, x, 2.435, 0.16, h, m);
  wreath(P, 0.62, m.clone().multiply(M(0, 3.95, 0.52, -0.055)), "#c8102e", 8, 1.25);
  for (const s of [-1, 1]) add(lathe([[0, 0.1], [0.02, 0.1], [0.045, 0.06], [0.05, 0.0], [0.075, -0.04], [0.07, -0.045], [0, -0.03]], 14), { at: [s * 0.075, 3.18, 0.72], rot: [0, 0, s * 0.35], ...GOLD });
  stocking(P, m.clone().multiply(M(-1.02, 2.02, 0.6, 0, 0, 0.03, 1.02)), "#c2142e", "#fff3dc", "copos", 1); stocking(P, m.clone().multiply(M(0.0, 2.02, 0.62, 0, 0, -0.02, 1.02)), "#1c6b45", "#f6e3bd", "corazon", 2); stocking(P, m.clone().multiply(M(1.0, 2.02, 0.6, 0, 0, 0.03, 1.02)), "#6b2fa0", "#f0cf7a", "rayas", 3);
}

export function windowAt(P, a) {
  const m = around(a, 7.86, 2.55), add = (g, o) => P.add(g, { ...o, matrix: m }), w = 2.0, h = 2.55, C = { c: "#f6ead4", r: 0.55, f: 0.2 };
  add(rbox(w + 0.3, 0.16, 0.2, 0.03), { at: [0, h / 2 + 0.1, 0.04], ...C }); add(rbox(w + 0.46, 0.07, 0.3, 0.025), { at: [0, h / 2 + 0.2, 0.06], ...C });
  for (const s of [-1, 1]) add(rbox(0.16, h + 0.1, 0.18, 0.03), { at: [s * (w / 2 + 0.05), 0, 0.03], ...C });
  add(rbox(w + 0.5, 0.09, 0.44, 0.03), { at: [0, -h / 2 - 0.06, 0.16], ...C }); add(rbox(w + 0.2, 0.14, 0.12, 0.02), { at: [0, -h / 2 - 0.17, 0.02], ...C });
  for (const x of [-0.33, 0.33]) add(rbox(0.055, h, 0.07, 0.018), { at: [x, 0, 0.03], ...C }); for (const y of [-0.42, 0.42]) add(rbox(w, 0.055, 0.07, 0.018), { at: [0, y, 0.031], ...C });
  // nieve acumulada en los cristales
  for (const x of [-0.67, 0, 0.67]) for (const y of [-1.27, -0.39, 0.45]) for (const s of [-1, 1]) add(ball(1, 12, 8), { at: [x + s * 0.24, y + 0.02, 0.01], s: [0.15, 0.075, 0.035], c: "#f4faff", r: 0.9, e: 0.12, f: 0.6 });
  // cortinas recogidas y galería
  const rod = tube([[-1.62, 1.62, 0.3], [0, 1.63, 0.3], [1.62, 1.62, 0.3]], 0.026, 12, 8); add(rod, GOLD); for (const s of [-1, 1]) add(ball(0.065, 14, 10), { at: [s * 1.66, 1.62, 0.3], ...GOLD });
  for (const s of [-1, 1]) {
    const f = (u, v) => { const y = 1.6 - u * 4.05, tie = 0.5, k = u < tie ? 1 - smooth(0, tie, u) : smooth(tie, 1, u) * 0.75, W = 0.3 + 0.6 * k, x0 = 1.56 - 0.05 * (1 - k), fold = Math.sin(v * PI * 2 * 5.5 + 0.8 * Math.sin(u * 3)), am = 0.035 + 0.045 * k; return [s * (x0 - v * W), y, 0.27 + fold * am - 0.03 * (1 - k)]; };
    add(sheet(26, 40, f, 0.014), { paint: (x, y, z) => ({ c: mixc("#5f0a1c", "#b81a34", smooth(0.19, 0.34, z)), r: 0.75, f: 0.85 }) });
    add(sheet(2, 40, (u, v) => { const [x, , z] = f(1, v); return [x, -2.45 + u * 0.09, z + 0.01]; }, 0.012), { c: "#d9a53c", r: 0.5, m: 0.3 });
    add(new THREE.TorusGeometry(0.17, 0.026, 8, 24), { at: [s * 1.37, -0.42, 0.26], rot: [PI / 2 - 0.15, 0, 0], s: [1, 0.62, 1], ...GOLD }); for (let i = 0; i < 7; i++) add(tube([[0, 0, 0], [(i - 3) * 0.007, -0.17, 0]], 0.006, 3, 4), { at: [s * 1.37, -0.45, 0.37], ...GOLD });
  }
  add(sheet(8, 60, (u, v) => { const x = (v - 0.5) * 3.2, sc = 0.36 + 0.15 * Math.abs(Math.sin(v * PI * 3)); return [x, 1.66 - u * sc, 0.36 + 0.035 * Math.sin(v * PI * 2 * 14) * (0.3 + u)]; }, 0.014), { paint: (x, y, z) => { const v = x / 3.2 + 0.5, sc = 0.36 + 0.15 * Math.abs(Math.sin(v * PI * 3)), e = (1.66 - y) / sc; return { c: e > 0.88 ? "#e0b04a" : mixc("#6d0c20", "#c01c38", smooth(0.32, 0.4, z)), r: 0.7, f: 0.8 }; } });
  // en el alféizar
  if (a > 0) { add(lathe([[0, 0], [0.09, 0], [0.12, 0.16], [0.135, 0.17], [0.135, 0.2], [0, 0.19]], 18), { at: [-0.62, -1.28, 0.2], c: "#c9713f", r: 0.85 }); foliage(P, -0.62, -1.08, 0.2, 0.26, m); candle(P, 0.6, -1.28, 0.22, 0.24, m); candle(P, 0.76, -1.28, 0.18, 0.15, m, { c: "#d8213a" }); }
  else { for (const [x, s, c] of [[-0.55, 1, "#e8dcc4"], [-0.3, 0.8, "#b8362f"], [-0.05, 1.1, "#dcc9a6"]]) { add(rbox(0.19 * s, 0.24 * s, 0.14, 0.012), { at: [x, -1.28 + 0.12 * s, 0.18], c, r: 0.9 }); const roof = extrude(shape((q) => { q.moveTo(-0.125 * s, 0); q.lineTo(0.125 * s, 0); q.lineTo(0, 0.13 * s); q.closePath(); }), 0.16, 0.012, 2); add(roof, { at: [x, -1.28 + 0.24 * s, 0.1], c: "#fdfbf6", r: 0.95, f: 0.6 }); for (const [u, v] of [[-0.045, 0.08], [0.045, 0.08], [0, 0.17]]) add(rbox(0.036, 0.05, 0.01, 0.004, 1), { at: [x + u * s, -1.28 + v * s, 0.252], c: "#ffd36a", e: 0.8 }); } candle(P, 0.62, -1.28, 0.2, 0.2, m); }
}

export function sofa(P) {
  const m = around(-1.5, 6.55), q = new Part("s"), tops = [];
  const body = S(0.05, box(0, 0.27, 0, 1.28, 0.13, 0.47, 0.06), (x, y, z) => box(0, 0.74, -0.38, 1.2, 0.36 + 0.1 * Math.cos(clamp(x / 1.2, -1, 1) * 1.57), 0.15, 0.13)(x, y, z + (y - 0.6) * 0.18), (x, y, z) => box(1.31, 0.4, 0.02, 0.13, 0.27, 0.47, 0.07)(Math.abs(x), y, z), (x, y, z) => cap(1.33, 0.67, -0.4, 1.33, 0.67, 0.42, 0.17, 0.165)(Math.abs(x), y, z));
  const dim = []; for (const y of [0.72, 0.95]) for (let i = -3; i <= 3; i++) dim.push([i * 0.33 + (y > 0.8 ? 0 : 0.165), y]);
  const back = (x, y, z) => { let d = body(x, y, z); for (const [a, b] of dim) { if (Math.abs(a) > 1.05) continue; const e = Math.hypot(x - a, y - b, z + 0.255 + (b - 0.6) * 0.18) - 0.035; if (e < 0.12) { const k = 0.08, h = Math.max(k - Math.abs(d + e), 0) / k; d = Math.max(d, -e) + h * h * k * 0.25; } } return d; };
  const seat = (x, y, z) => { const c = Math.abs(x) - 0.585; const puff = 0.035 * Math.cos(clamp(c / 0.56, -1, 1) * 1.4) * Math.cos(clamp((z - 0.08) / 0.42, -1, 1) * 1.3); return box(0.585, 0.485, 0.1, 0.565, 0.105 + puff, 0.41, 0.085)(Math.abs(x), y, z); };
  const velvet = (x, y, z, nx, ny, nz) => ({ c: mixc("#6b1020", "#b3243c", 0.35 + 0.4 * ny + 0.25 * nz + (noise(x * 7, y * 7, z * 7) - 0.5) * 0.35), r: 0.85, f: 1 });
  q.sdf(U(back, seat), { min: [-1.56, 0.08, -0.72], max: [1.56, 1.32, 0.62], h: 0.026, tris: 7800, paint: velvet });
  for (const [a, b] of dim) if (Math.abs(a) < 1.05) q.add(ball(0.022, 8, 6), { at: [a, b, -0.262 - (b - 0.6) * 0.18], ...GOLD });
  for (const x of [-1.25, 1.25]) for (const z of [-0.36, 0.38]) q.add(lathe([[0, 0], [0.03, 0], [0.045, 0.03], [0.035, 0.07], [0.06, 0.13], [0.06, 0.16], [0, 0.16]], 14), { at: [x, 0, z], paint: W3 });
  P.merge(q, m); const add = (f, t) => { const k = new Part("p"); f(k); P.merge(k, m.clone().multiply(t)); };
  add((k) => pillow(k, 0.56, 0.56, 0.12, { paint: (x, y) => ({ c: plaid(x / 0.56, y / 0.56), r: 0.9, f: 0.7 }) }), M(1.0, 0.86, -0.12, -0.3, -0.3, 0.12)); add((k) => pillow(k, 0.5, 0.5, 0.12, { trim: "#fff6e4", paint: (x, y) => ({ c: flakeAt(x / 0.17, y / 0.17) > 0.3 ? "#fff6e4" : "#1c6b45", r: 0.9, f: 0.7 }) }), M(0.62, 0.83, -0.08, -0.34, 0.15, -0.1)); add((k) => pillow(k, 0.5, 0.42, 0.11, { trim: "#c8902a", paint: (x, y) => ({ c: mixc("#e6b04a", "#c78526", 0.5 + 0.5 * Math.sin(x * 60) * Math.sin(y * 60)), r: 0.95, f: 0.8 }) }), M(-1.02, 0.84, -0.14, -0.3, 0.35, -0.08));
  // manta tejida sobre el brazo
  add((k) => { const f = (u, v) => { const t = u * 1.5, w = (v - 0.5) * 0.74; let x, y; if (t < 0.5) { x = -1.33 + 0.2 + (0.5 - t) * 0.12; y = 0.7 - (0.5 - t) * 0.35; } else if (t < 0.95) { const a = (t - 0.5) / 0.45 * PI; x = -1.33 + 0.205 * Math.cos(a); y = 0.7 + 0.195 * Math.sin(a); } else { x = -1.335 - 0.2 - 0.02 * Math.sin(v * 20); y = 0.7 - (t - 0.95) * 0.95; } return [x, y + 0.004 * Math.sin(v * 60), 0.08 + w + 0.02 * Math.sin(u * 7)]; }; k.add(sheet(34, 22, f, 0.022), { paint: (x, y, z) => ({ c: mixc(plaid(z * 1.5, (x + y) * 1.4, "#f2e4c8", "#1c6b45", "#c2142e"), "#8a7a60", 0.12 * (0.5 + 0.5 * Math.sin(z * 150))), r: 0.95, f: 1 }) }); for (let i = 0; i < 19; i++) { const [x, y, z] = f(1, i / 18); k.add(tube([[x, y, z], [x - 0.004, y - 0.045, z + 0.004], [x + 0.003, y - 0.09, z]], 0.0075, 4, 5), { c: "#f2e4c8", r: 0.95, f: 0.6 }); } }, M());
}

export function coffeeTable(P) {
  const m = around(-1.5, 5.02), add = (g, o) => P.add(g, { ...o, matrix: m }), top = 0.47;
  add(lathe([[0, 0], [0.62, 0], [0.655, 0.012], [0.668, 0.034], [0.655, 0.056], [0.62, 0.066], [0, 0.066]], 44), { at: [0, top - 0.066, 0], s: [1.12, 1, 0.68], paint: W2 }); add(lathe([[0, 0], [0.55, 0], [0.56, 0.02], [0.55, 0.05], [0, 0.05]], 36), { at: [0, top - 0.12, 0], s: [1.08, 1, 0.64], paint: W1 }); add(lathe([[0, 0], [0.46, 0], [0.47, 0.015], [0.46, 0.03], [0, 0.03]], 32), { at: [0, 0.14, 0], s: [1.08, 1, 0.64], paint: W1 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(lathe([[0, 0], [0.022, 0], [0.034, 0.03], [0.02, 0.06], [0.03, 0.13], [0.04, 0.16], [0.03, 0.2], [0.022, 0.26], [0.034, 0.34], [0.03, 0.37], [0, 0.37]], 14), { at: [x * 0.45, 0, z * 0.24], paint: W3 });
  for (let i = 0; i < 3; i++) add(rbox(0.34 - i * 0.03, 0.045, 0.24, 0.01), { at: [0.1, 0.195 + i * 0.046, 0], rot: [0, 0.2 - i * 0.25, 0], c: ["#7b1630", "#1f5a43", "#c99536"][i], r: 0.8 });
  const mug = (x, z, c, ry) => { add(lathe([[0, 0], [0.05, 0], [0.058, 0.008], [0.062, 0.05], [0.064, 0.112], [0.061, 0.117], [0.056, 0.112], [0.054, 0.094]], 22), { at: [x, top, z], paint: (a, y, b) => ({ c: y > 0.036 && y < 0.082 && flakeAt(((Math.atan2(a, b) * 2.2) % 1 + 1) % 1 * 2 - 1, (y - 0.06) / 0.022) > 0.3 ? "#fffaf0" : c, r: 0.22 }) }); add(tube([[0.06, 0.09, 0], [0.1, 0.092, 0], [0.108, 0.055, 0], [0.09, 0.028, 0], [0.058, 0.03, 0]], 0.0095, 14, 7), { at: [x, top, z], rot: [0, ry, 0], c, r: 0.22 }); add(drum(0.0545, 0.0545, 0.01, 0.002, 20), { at: [x, top + 0.093, z], c: "#5c3218", r: 0.35 }); for (let i = 0; i < 4; i++) add(rbox(0.027, 0.022, 0.027, 0.008), { at: [x + Math.cos(i * 1.7) * 0.026, top + 0.103 + (i === 3 ? 0.012 : 0), z + Math.sin(i * 1.7) * 0.026], rot: [i, i * 2, 0], c: "#fffdf8", r: 0.8, f: 0.6 }); add(tube([[0, 0, 0], [0.012, 0.09, 0], [0.012, 0.11, 0.003], [0.0, 0.125, 0.006], [-0.018, 0.12, 0.009], [-0.022, 0.1, 0.01]], 0.007, 20, 6), { at: [x - 0.025, top + 0.06, z - 0.02], rot: [0, ry + 1, -0.2], paint: (a, y) => ({ c: ((y * 34 + a * 10) % 1 + 1) % 1 < 0.5 ? "#d3142f" : "#fffaf2", r: 0.25 }) }); };
  mug(-0.36, 0.12, "#c2142e", 2.4); mug(-0.14, 0.2, "#1c6b45", 0.6);
  add(lathe([[0, 0], [0.1, 0], [0.11, 0.006], [0.185, 0.02], [0.19, 0.026], [0.18, 0.026], [0.1, 0.012], [0, 0.012]], 30), { at: [0.33, top, 0.08], paint: (x, y, z) => ({ c: Math.hypot(x, z) > 0.165 ? "#c2142e" : "#fffaf0", r: 0.2 }) });
  const r = rng(4); for (let i = 0; i < 6; i++) { const a = i * 1.05, R = i < 5 ? 0.075 : 0, y = top + 0.022 + (i === 5 ? 0.02 : 0); add(lathe([[0, 0], [0.036, 0], [0.042, 0.007], [0.036, 0.015], [0, 0.018]], 14), { at: [0.33 + Math.cos(a) * R, y, 0.08 + Math.sin(a) * R], rot: [0.12, a, 0.1], paint: (x, yy, z) => ({ c: mixc("#c98544", "#8c5226", noise(x * 70, yy * 70, z * 70)), r: 0.85 }) }); for (let k = 0; k < 4; k++) add(ball(0.0065, 6, 5), { at: [0.33 + Math.cos(a) * R + (r() - 0.5) * 0.045, y + 0.017, 0.08 + Math.sin(a) * R + (r() - 0.5) * 0.045], c: "#3a1c0e", r: 0.4 }); }
  add(lathe([[0, 0], [0.075, 0], [0.09, 0.09], [0.1, 0.1], [0.1, 0.12], [0, 0.115]], 18), { at: [0.05, top, -0.16], c: "#e8d8b8", r: 0.6 }); foliage(P, 0.05, top + 0.12, -0.16, 0.2, m, "#d3142f", 6);
}

export function tv(P) {
  const m = around(1.45, 7.25), add = (g, o) => P.add(g, { ...o, matrix: m });
  add(rbox(2.5, 0.06, 0.6, 0.02), { at: [0, 0.66, 0], paint: W2 }); add(rbox(2.4, 0.46, 0.54, 0.02), { at: [0, 0.41, 0], paint: W1 }); add(rbox(2.42, 0.05, 0.56, 0.015), { at: [0, 0.17, 0], paint: W2 });
  for (const x of [-1.1, 1.1]) for (const z of [-0.2, 0.2]) add(lathe([[0, 0], [0.028, 0], [0.036, 0.02], [0.03, 0.05], [0.045, 0.15], [0, 0.15]], 12), { at: [x, 0, z], paint: W3 });
  for (const x of [-0.79, 0, 0.79]) { for (const [a, b, w, h] of [[0, 0.17, 0.7, 0.045], [0, -0.17, 0.7, 0.045], [-0.33, 0, 0.045, 0.34], [0.33, 0, 0.045, 0.34]]) add(rbox(w, h, 0.03, 0.01, 1), { at: [x + a, 0.41 + b, 0.28], paint: W2 }); add(ball(0.022, 10, 8), { at: [x + (x > 0.1 ? -0.27 : 0.27), 0.41, 0.31], ...GOLD }); }
  add(rbox(2.02, 1.16, 0.07, 0.025), { at: [0, 1.36, -0.08], c: "#17161a", r: 0.3 }); add(rbox(0.7, 0.03, 0.26, 0.012), { at: [0, 0.705, -0.06], c: "#1d1c21", r: 0.3 }); add(rbox(0.12, 0.12, 0.05, 0.01), { at: [0, 0.75, -0.09], c: "#1d1c21", r: 0.3 });
  // arbolito en maceta, velas y libros
  for (let j = 0; j < 5; j++) for (let i = 0; i < 9 - j; i++) { const a = i / (9 - j) * PI * 2 + j, R = 0.155 - j * 0.028; const t = M(-1.02 + Math.cos(a) * 0.02, 0.86 + j * 0.075, Math.sin(a) * 0.02, 0, -a + PI / 2, 0).multiply(M(0, 0, 0, 0.45)).scale(new THREE.Vector3(R * 1.1, R, R)); twig(P, { matrix: m.clone().multiply(t), tint: 1.1 }); }
  add(lathe([[0, 0], [0.06, 0], [0.085, 0.1], [0.09, 0.12], [0, 0.115]], 16), { at: [-1.02, 0.69, 0], c: "#b5283a", r: 0.6 }); add(new THREE.OctahedronGeometry(0.04, 0), { at: [-1.02, 1.29, 0], c: "#ffd35a", e: 0.4, r: 0.3 }); const r = rng(9); for (let i = 0; i < 14; i++) { const a = i * 2.4, h = i / 14; add(ball(0.015, 8, 6), { at: [-1.02 + Math.cos(a) * (0.15 - h * 0.13), 0.88 + h * 0.34, Math.sin(a) * (0.15 - h * 0.13)], c: bulbC[i % 5], e: 0.55, r: 0.3 }); }
  candle(P, 1.08, 0.69, 0.05, 0.26, m); candle(P, 0.95, 0.69, 0.12, 0.17, m, { c: "#d8213a" }); garland(P, [[-1.2, 0.68, 0.32], [-0.6, 0.57, 0.33], [0, 0.66, 0.33], [0.6, 0.57, 0.33], [1.2, 0.68, 0.32]], { n: 52, len: 0.17, matrix: m, seed: 77, every: 9 });
}

export function kitchen(P) {
  const m = around(2.45, 6.95), add = (g, o) => P.add(g, { ...o, matrix: m }), GR = { c: "#1f6b4a", r: 0.5, f: 0.2 }, st = { c: "#e9edf0", r: 0.25, m: 0.5 };
  add(rbox(3.3, 0.82, 0.68, 0.015), { at: [0, 0.5, 0], ...GR }); add(rbox(3.24, 0.1, 0.6, 0.01), { at: [0, 0.05, -0.02], c: "#1a2a22", r: 0.8 }); add(rbox(3.42, 0.07, 0.8, 0.02), { at: [0, 0.945, 0.02], paint: (x, y, z) => ({ c: mixc("#fbf7f0", "#cfc6ba", smooth(0.62, 0.7, noise(x * 4 + z * 3, y, z * 5 - x, 5)) * 0.8), r: 0.18 }) });
  const door = (x, w) => { for (const [a, b, ww, hh] of [[0, 0.27, w, 0.07], [0, -0.27, w, 0.07], [-w / 2 + 0.035, 0, 0.07, 0.6], [w / 2 - 0.035, 0, 0.07, 0.6]]) add(rbox(ww, hh, 0.035, 0.012, 1), { at: [x + a, 0.5 + b, 0.35], c: "#2a7d58", r: 0.5, f: 0.2 }); add(ball(0.024, 10, 8), { at: [x + w / 2 - 0.09, 0.62, 0.385], ...GOLD }); };
  door(-1.32, 0.56); door(-0.72, 0.56); door(-0.12, 0.56); door(1.34, 0.54);
  // horno
  add(rbox(0.84, 0.84, 0.06, 0.02), { at: [0.66, 0.5, 0.345], c: "#f4ede0", r: 0.3 }); add(rbox(0.62, 0.4, 0.03, 0.03), { at: [0.66, 0.42, 0.375], c: "#1c1412", r: 0.2 }); add(rbox(0.52, 0.3, 0.012, 0.03), { at: [0.66, 0.42, 0.392], c: "#ff9a3c", e: 0.35, r: 0.4 }); add(tube([[0.38, 0.7, 0.42], [0.66, 0.7, 0.43], [0.94, 0.7, 0.42]], 0.015, 8, 8), st); for (let i = 0; i < 4; i++) add(drum(0.024, 0.028, 0.03, 0.006, 14), { at: [0.42 + i * 0.16, 0.83, 0.385], rot: [PI / 2, 0, 0], c: "#c2142e", r: 0.3 }); for (const x of [0.46, 0.86]) for (const z of [-0.14, 0.18]) add(new THREE.TorusGeometry(0.09, 0.012, 6, 20), { at: [x, 0.985, z], rot: [PI / 2, 0, 0], c: "#2a2626", r: 0.5, m: 0.5 });
  // azulejos, armarios altos y campana
  for (let j = 0; j < 7; j++) for (let i = 0; i < 19; i++) add(brick(0.165, 0.105, 0.03, 0.008), { at: [-1.6 + i * 0.173 + (j % 2 ? 0.086 : 0), 1.04 + j * 0.113, -0.32], c: mixc("#fbf4e6", "#e6d8bf", noise(i, j, 0) * 0.8), r: 0.2 });
  add(rbox(1.6, 0.86, 0.38, 0.015), { at: [-0.85, 2.27, -0.17], ...GR }); add(rbox(1.72, 0.09, 0.46, 0.025), { at: [-0.85, 2.74, -0.14], c: "#2a7d58", r: 0.5 }); for (const x of [-1.24, -0.46]) { for (const [a, b, ww, hh] of [[0, 0.33, 0.72, 0.07], [0, -0.33, 0.72, 0.07], [-0.325, 0, 0.07, 0.72], [0.325, 0, 0.07, 0.72]]) add(rbox(ww, hh, 0.035, 0.012, 1), { at: [x + a, 2.27 + b, 0.03], c: "#2a7d58", r: 0.5, f: 0.2 }); add(ball(0.022, 10, 8), { at: [x + (x < -1 ? 0.27 : -0.27), 2.0, 0.06], ...GOLD }); }
  add(new THREE.CylinderGeometry(0.2, 0.62, 0.55, 4, 1).rotateY(PI / 4), { at: [0.66, 2.3, -0.12], s: [1, 1, 0.62], c: "#f4ede0", r: 0.35 }); add(rbox(0.9, 0.09, 0.56, 0.02), { at: [0.66, 2.0, -0.1], ...GOLD }); add(rbox(0.28, 1.5, 0.2, 0.02), { at: [0.66, 3.2, -0.15], c: "#f4ede0", r: 0.35 });
  add(rbox(0.86, 0.05, 0.26, 0.015), { at: [1.36, 1.95, -0.2], paint: W2 }); ["#c2142e", "#e0b13f", "#7fb7cf"].forEach((c, i) => { add(lathe([[0, 0], [0.07, 0], [0.085, 0.03], [0.085, 0.13], [0.06, 0.16], [0, 0.16]], 16), { at: [1.08 + i * 0.24, 1.975, -0.2], c, r: 0.25 }); add(drum(0.066, 0.066, 0.04, 0.01, 14), { at: [1.08 + i * 0.24, 2.15, -0.2], paint: W2 }); });
  // casita de jengibre con glaseado
  const g = (geo, o) => add(geo, { ...o, matrix: undefined, ...o }), gm = m.clone().multiply(M(-0.62, 0.98, 0.06, 0, 0.35, 0, 1.15)), G = (geo, o) => P.add(geo, { ...o, matrix: gm }), gb = { paint: (x, y, z) => ({ c: mixc("#b36a33", "#8a4b22", noise(x * 40, y * 40, z * 40)), r: 0.85 }) }, ic = { c: "#fffdf8", r: 0.5, f: 0.6 };
  G(extrude(shape((s) => { s.moveTo(-0.17, 0); s.lineTo(0.17, 0); s.lineTo(0.17, 0.2); s.lineTo(0, 0.38); s.lineTo(-0.17, 0.2); s.closePath(); }), 0.26, 0.008, 2), { at: [0, 0, -0.13], ...gb }); for (const s of [-1, 1]) { G(rbox(0.29, 0.03, 0.34, 0.012), { at: [s * 0.105, 0.305, 0], rot: [0, 0, -s * 0.81], ...ic }); for (let i = 0; i < 9; i++) G(ball(0.02, 8, 6), { at: [s * 0.205, 0.195, -0.155 + i * 0.039], ...ic }); for (let i = 0; i < 6; i++) G(ball(0.017, 8, 6), { at: [s * (0.03 + (i % 3) * 0.055), 0.395 - (i % 3) * 0.057, i < 3 ? 0.08 : -0.06], c: bulbC[i % 5], r: 0.3 }); }
  G(rbox(0.09, 0.15, 0.012, 0.005), { at: [0, 0.075, 0.142], c: "#c2142e", r: 0.4 }); for (const s of [-1, 1]) { G(rbox(0.06, 0.06, 0.01, 0.004), { at: [s * 0.105, 0.13, 0.142], c: "#ffd36a", e: 0.5 }); G(tube([[s * 0.16, 0.0, 0.16], [s * 0.16, 0.12, 0.16], [s * 0.145, 0.15, 0.16], [s * 0.12, 0.14, 0.16]], 0.009, 14, 6), { paint: (x, y) => ({ c: (y * 30) % 1 < 0.5 ? "#d3142f" : "#fff", r: 0.25 }) }); } G(drum(0.3, 0.3, 0.02, 0.008, 28), { at: [0, -0.012, 0], c: "#fffdf8", r: 0.6 });
  // bandeja con galletas, tetera y trapo
  add(rbox(0.62, 0.022, 0.42, 0.01), { at: [-1.32, 0.995, 0.06], ...st }); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = -1.5 + i * 0.18, z = -0.04 + j * 0.2; add(extrude(shape((s) => { for (let k = 0; k <= 40; k++) { const t = k / 40 * PI * 2, q = [[0, 0.055, 0.03], [0, 0, 0.042]]; const R = (i + j) % 2 ? 0.05 + 0.022 * Math.cos(5 * t) : 0.055 * Math.pow(Math.abs(Math.cos(t * 1.5)) * 0.35 + 0.65, 1); s[k ? "lineTo" : "moveTo"](Math.sin(t) * R, Math.cos(t) * R); } }), 0.012, 0.004, 1), { at: [x, 1.01, z], rot: [-PI / 2, 0, 0], c: "#c07a3e", r: 0.85 }); add(ball(0.012, 6, 5), { at: [x, 1.03, z], c: "#fffdf8" }); }
  add(lathe([[0, 0], [0.1, 0], [0.125, 0.03], [0.12, 0.1], [0.075, 0.15], [0.03, 0.165], [0.02, 0.18], [0.03, 0.195], [0, 0.205]], 24), { at: [0.86, 0.995, -0.14], c: "#c2142e", r: 0.18 }); add(tube([[0.1, 0.05, 0], [0.16, 0.09, 0], [0.18, 0.14, 0]], (t) => 0.024 - t * 0.01, 10, 8), { at: [0.86, 0.995, -0.14], c: "#c2142e", r: 0.18 }); add(tube([[-0.09, 0.13, 0], [-0.07, 0.24, 0], [0.07, 0.24, 0], [0.09, 0.13, 0]], 0.012, 16, 7), { at: [0.86, 0.995, -0.14], c: "#1d1c21", r: 0.4 }); add(sheet(8, 10, (u, v) => [0.52 + v * 0.26, 0.715 - u * 0.36, 0.45 + 0.008 * Math.sin(v * 15)], 0.008), { paint: (x, y) => ({ c: plaid(x * 3, y * 3, "#fffaf0", "#c2142e", "#c2142e"), r: 0.9, f: 0.5 }) });
}

export function clock(P) {
  const m = around(-0.44, 7.55), add = (g, o) => P.add(g, { ...o, matrix: m });
  add(rbox(0.74, 0.5, 0.42, 0.03), { at: [0, 0.27, 0], paint: W1 }); add(rbox(0.82, 0.07, 0.48, 0.02), { at: [0, 0.04, 0], paint: W3 }); add(rbox(0.78, 0.06, 0.46, 0.02), { at: [0, 0.54, 0], paint: W2 }); add(rbox(0.52, 1.35, 0.34, 0.025), { at: [0, 1.24, 0], paint: W1 }); add(rbox(0.32, 1.1, 0.02, 0.02), { at: [0, 1.24, 0.172], c: "#140c0a", r: 0.2 });
  for (const s of [-1, 1]) add(rbox(0.05, 1.18, 0.03, 0.012), { at: [s * 0.18, 1.24, 0.18], paint: W2 }); for (const y of [0.66, 1.82]) add(rbox(0.41, 0.05, 0.03, 0.012), { at: [0, y, 0.18], paint: W2 });
  add(rbox(0.76, 0.06, 0.46, 0.02), { at: [0, 1.95, 0], paint: W2 }); add(rbox(0.68, 0.66, 0.4, 0.03), { at: [0, 2.3, 0], paint: W1 }); add(rbox(0.8, 0.07, 0.48, 0.025), { at: [0, 2.66, 0], paint: W2 });
  add(extrude(shape((s) => { s.moveTo(-0.37, 0); s.lineTo(0.37, 0); s.quadraticCurveTo(0.3, 0.09, 0.14, 0.1); s.quadraticCurveTo(0.07, 0.22, 0, 0.23); s.quadraticCurveTo(-0.07, 0.22, -0.14, 0.1); s.quadraticCurveTo(-0.3, 0.09, -0.37, 0); }), 0.3, 0.02, 2, 10), { at: [0, 2.7, -0.17], paint: W2 }); for (const x of [-0.33, 0, 0.33]) add(ball(0.045, 12, 9), { at: [x, x ? 2.75 : 2.99, 0.02], ...GOLD });
  add(new THREE.TorusGeometry(0.25, 0.022, 8, 36), { at: [0, 2.3, 0.21], ...GOLD }); add(new THREE.CircleGeometry(0.245, 36), { at: [0, 2.3, 0.212], c: "#fff6e0", r: 0.5, e: 0.06 }); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; add(rbox(i % 3 ? 0.012 : 0.02, i % 3 ? 0.03 : 0.05, 0.008, 0.003, 1), { at: [Math.sin(a) * 0.205, 2.3 + Math.cos(a) * 0.205, 0.217], rot: [0, 0, -a], c: "#2a1a12" }); }
  for (const [a, L, w] of [[-0.06, 0.19, 0.012], [-0.5, 0.125, 0.018]]) add(rbox(w, L, 0.008, 0.003, 1), { at: [Math.sin(a) * L * 0.42, 2.3 + Math.cos(a) * L * 0.42, 0.224], rot: [0, 0, -a], c: "#1a100c" }); add(ball(0.018, 8, 6), { at: [0, 2.3, 0.225], ...GOLD });
  add(tube([[0, 1.75, 0.19], [0.03, 1.02, 0.19]], 0.007, 2, 5), GOLD); add(drum(0.085, 0.085, 0.02, 0.008, 24), { at: [0.03, 0.98, 0.19], rot: [PI / 2, 0, 0], ...GOLD }); for (const x of [-0.08, 0.1]) add(drum(0.026, 0.026, 0.2, 0.01, 12), { at: [x, 1.42 + x, 0.185], ...GOLD });
  P.add(bowGeometry("#c8102e", false, 1.2, true), { at: [0, 1.99, 0.27], s: 0.17, matrix: m });
}

export function bookshelf(P) {
  const m = around(-2.62, 7.55), add = (g, o) => P.add(g, { ...o, matrix: m }), W = 2.1, H = 2.75, r = rng(14);
  for (const s of [-1, 1]) add(rbox(0.08, H, 0.42, 0.015), { at: [s * W / 2, H / 2, 0], paint: W1 }); add(rbox(W, H, 0.03, 0.005, 1), { at: [0, H / 2, -0.18], paint: W3 }); add(rbox(W + 0.24, 0.1, 0.52, 0.03), { at: [0, H + 0.03, 0.02], paint: W2 }); add(rbox(W + 0.16, 0.14, 0.46, 0.02), { at: [0, 0.07, 0.01], paint: W2 });
  const cols = ["#7b1630", "#1f5a43", "#c99536", "#2f4f7f", "#5b2a86", "#e6d6b4", "#a5492f", "#33606b"];
  for (let j = 0; j < 5; j++) {
    const y = 0.16 + j * 0.52; add(rbox(W - 0.06, 0.05, 0.4, 0.012), { at: [0, y, 0], paint: W2 }); let x = -W / 2 + 0.09; const gap = -0.6 + r() * 1.0;
    while (x < W / 2 - 0.14) { if (x > gap && x < gap + 0.34) { x = gap + 0.36; continue; } const w = 0.035 + r() * 0.04, h = 0.27 + r() * 0.14, c = cols[Math.floor(r() * 8)], lean = r() > 0.92 ? 0.16 : 0; add(rbox(w - 0.004, h, 0.25, 0.007, 1), { at: [x + w / 2, y + 0.026 + h / 2, 0.02], rot: [0, 0, lean], c, r: 0.75 }); for (const q of [0.3, -0.3]) add(rbox(w - 0.002, 0.012, 0.252, 0.004, 1), { at: [x + w / 2, y + 0.026 + h / 2 + h * q, 0.021], rot: [0, 0, lean], ...GOLD }); x += w + lean * 0.3; }
    const gx = gap + 0.17; if (j === 0) add(lathe([[0, 0], [0.12, 0], [0.15, 0.1], [0.1, 0.22], [0.05, 0.26], [0.065, 0.3], [0, 0.29]], 20), { at: [gx, y + 0.026, 0], c: "#2f6f8f", r: 0.2 }); else if (j === 1) { add(ball(0.12, 22, 16), { at: [gx, y + 0.2, 0.02], paint: (a, b, c) => ({ c: noise(a * 14, b * 14, c * 14, 3) > 0.52 ? "#5f9e58" : "#3f7fb5", r: 0.3 }) }); add(lathe([[0, 0], [0.07, 0], [0.05, 0.03], [0.015, 0.06], [0, 0.08]], 14), { at: [gx, y + 0.026, 0.02], ...GOLD }); } else if (j === 2) { add(rbox(0.26, 0.32, 0.03, 0.01), { at: [gx, y + 0.19, 0.06], rot: [-0.12, 0, 0], ...GOLD }); add(rbox(0.2, 0.26, 0.01, 0.004, 1), { at: [gx, y + 0.19, 0.077], rot: [-0.12, 0, 0], paint: (a, b) => ({ c: mixc("#f3c9a0", "#7fb0c9", smooth(-0.1, 0.1, b)), r: 0.4 }) }); } else if (j === 3) candle(P, gx, y + 0.026, 0.04, 0.2, m); else { add(lathe([[0, 0], [0.07, 0], [0.09, 0.09], [0, 0.09]], 16), { at: [gx, y + 0.026, 0], c: "#e8d8b8", r: 0.7 }); foliage(P, gx, y + 0.12, 0.02, 0.17, m, "#c8142e", 9); }
  }
  garland(P, [[-W / 2 - 0.1, H + 0.1, 0.26], [-0.5, H + 0.02, 0.3], [0, H + 0.1, 0.3], [0.5, H + 0.02, 0.3], [W / 2 + 0.1, H + 0.1, 0.26]], { n: 60, len: 0.22, matrix: m, seed: 51 });
}

export function door(P) {
  const m = around(3.2, 7.8), add = (g, o) => P.add(g, { ...o, matrix: m }), RD = { c: "#9c1f2e", r: 0.45, f: 0.2 };
  add(rbox(1.3, 2.7, 0.1, 0.02), { at: [0, 1.36, 0], ...RD }); for (const s of [-1, 1]) add(rbox(0.17, 2.85, 0.18, 0.03), { at: [s * 0.74, 1.42, 0.02], ...CREAM }); add(rbox(1.8, 0.2, 0.22, 0.04), { at: [0, 2.86, 0.03], ...CREAM });
  for (const [x, y, w, h] of [[-0.31, 0.62, 0.44, 0.8], [0.31, 0.62, 0.44, 0.8], [-0.31, 1.95, 0.44, 1.05], [0.31, 1.95, 0.44, 1.05]]) for (const [a, b, ww, hh] of [[0, h / 2, w, 0.05], [0, -h / 2, w, 0.05], [-w / 2, 0, 0.05, h], [w / 2, 0, 0.05, h]]) add(rbox(ww, hh, 0.04, 0.014, 1), { at: [x + a, y + b, 0.06], c: "#b52a3b", r: 0.45, f: 0.2 });
  add(ball(0.045, 14, 10), { at: [0.52, 1.18, 0.12], ...GOLD }); wreath(P, 0.36, m.clone().multiply(M(0, 1.95, 0.14)), "#e0b13f", 15, 1.3);
  add(rbox(1.5, 0.03, 0.8, 0.012), { at: [0, 0.016, 0.62], paint: (x, y, z) => ({ c: Math.max(Math.abs(x) / 0.7, Math.abs(z) / 0.35) > 0.9 ? "#7b1630" : mixc("#a97c4a", "#8a6238", noise(x * 60, 0, z * 60)), r: 1, f: 0.4 }) });
}

export function lamp(P) { // lámpara de pie junto al sofá
  const m = around(-2.02, 7.1), add = (g, o) => P.add(g, { ...o, matrix: m });
  add(lathe([[0, 0], [0.18, 0], [0.19, 0.02], [0.12, 0.045], [0.03, 0.07], [0.022, 0.12], [0.03, 0.5], [0.018, 0.55], [0.018, 1.5], [0.035, 1.53], [0.018, 1.56], [0.015, 1.66], [0, 1.66]], 20), { ...GOLD });
  add(sheet(6, 48, (u, v) => { const a = v * PI * 2, R = (0.2 + 0.16 * u) * (1 + 0.012 * Math.cos(a * 24)); return [Math.cos(a) * R, 1.98 - u * 0.38, Math.sin(a) * R]; }, 0.01, false), { paint: (x, y) => ({ c: mixc("#ffdf9e", "#ffb95e", smooth(1.95, 1.62, y)), r: 0.9, e: 0.42 }) }); for (const [R, y] of [[0.205, 1.98], [0.363, 1.6]]) add(new THREE.TorusGeometry(R, 0.01, 6, 40), { at: [0, y, 0], rot: [PI / 2, 0, 0], ...GOLD });
}

export function basketAndPots(P) {
  // cesto con leña, macetas de flor de Pascua y ovillos
  const basket = (m, R, H) => P.add(lathe([[0, 0.01], [R * 0.86, 0.01], [R * 0.9, 0.03], [R, H * 0.5], [R * 1.02, H - 0.03], [R * 1.05, H], [R * 0.98, H], [R * 0.92, H * 0.6], [0, H * 0.55]], 40), { matrix: m, paint: (x, y, z) => { const a = Math.atan2(x, z); return { c: mixc("#7a4d28", "#d3a263", 0.5 + 0.5 * Math.sin(a * 22) * Math.sin(y * 95)), r: 0.9, f: 0.3 }; } });
  const b = around(0.36, 6.3), r = rng(2); basket(b, 0.32, 0.3); for (let i = 0; i < 7; i++) { const x = (i % 3 - 1) * 0.15 + (i > 5 ? 0.08 : 0), y = 0.27 + Math.floor(i / 3) * 0.11; P.add(drum(0.06, 0.06, 0.56, 0.01, 12), { at: [x, y + 0.08, (r() - 0.5) * 0.06], rot: [PI / 2 - 0.35 + r() * 0.2, 0, (r() - 0.5) * 0.4], matrix: b, paint: (a, h, c) => (Math.abs(h) > 0.27 ? { c: mixc("#e3b57c", "#a8693a", 0.5 + 0.5 * Math.sin(Math.hypot(a, c) * 190)), r: 0.9 } : { c: mixc("#3b2214", "#7d5230", noise(a * 40, h * 7, c * 40)), r: 0.95 }) }); }
  for (const [a, R, s, c] of [[-0.3, 6.35, 1, "#d3142f"], [0.27, 6.75, 0.8, "#e8d8c8"]]) { const m = around(a, R); P.add(lathe([[0, 0], [0.15, 0], [0.16, 0.02], [0.2, 0.26], [0.225, 0.28], [0.225, 0.33], [0.2, 0.33], [0, 0.3]], 26), { s, matrix: m, paint: (x, y, z) => ({ c: y > 0.27 ? "#e0b04a" : "#f3e6cd", r: 0.5 }) }); foliage(P, 0, 0.36 * s, 0, 0.42 * s, m, c, Math.round(a * 100) + 50); }
  const y = around(1.2, 5.55); basket(y, 0.24, 0.17); for (const [x, h, z, R, c] of [[-0.08, 0.19, 0.03, 0.105, "#c2142e"], [0.1, 0.18, -0.04, 0.095, "#e6b04a"], [0.03, 0.17, 0.12, 0.085, "#6b2fa0"], [-0.42, 0.075, 0.2, 0.075, "#1c6b45"]]) P.add(ball(R, 26, 20), { at: [x, h, z], matrix: y, paint: (a, b, d) => { const q = Math.sin((a * 1.2 + b) * 160) * 0.5 + Math.sin((b * 1.1 - d) * 150) * 0.5; return { c: mixc(c, "#1a0a0a", 0.22 - q * 0.22), r: 0.95, f: 0.8 }; } });
  P.add(tube([[-0.42, 0.01, 0.27], [-0.55, 0.008, 0.36], [-0.7, 0.008, 0.28], [-0.82, 0.008, 0.42]], 0.007, 22, 5), { matrix: y, c: "#1c6b45", r: 0.95 });
}

export function bunting(P) { // banderines entre la chimenea y las ventanas
  const R = 7.75; for (const [a0, a1] of [[-1.42, -0.98], [0.98, 1.95], [-2.05, -1.42]]) { const n = Math.round((a1 - a0) * 9.5), pts = Array.from({ length: 21 }, (_, i) => { const t = i / 20, a = a0 + (a1 - a0) * t; return [Math.sin(a) * R, 4.35 - 0.38 * Math.sin(PI * t), -Math.cos(a) * R]; }); P.add(tube(curve(pts), 0.012, 40, 5), { c: "#f3e6cd", r: 0.9 }); for (const q of [pts[0], pts[20]]) P.add(ball(0.045, 10, 8), { at: q, ...GOLD }); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = a0 + (a1 - a0) * t, y = 4.35 - 0.38 * Math.sin(PI * t), c = ["#c2142e", "#1c6b45", "#f3e6cd", "#6b2fa0"][i % 4], c2 = i % 4 === 2 ? "#c2142e" : "#fff6e4"; P.add(sheet(12, 12, (u, v) => { const w = 0.36 * (1 - 0.0 * u), cut = u > 0.72 ? (1 - Math.abs(v * 2 - 1)) : 1; return [(v - 0.5) * w, -u * 0.46 + (u > 0.75 ? (1 - Math.abs(v * 2 - 1)) * 0.0 + Math.abs(Math.abs(v * 2 - 1)) * 0.12 * ((u - 0.75) * 4) : 0), 0.03 + 0.015 * Math.sin(u * 3 + v * 4)]; }, 0.008), { matrix: around(a, R, y, 0), paint: (x, yy) => ({ c: flakeAt(x / 0.11, (yy + 0.21) / 0.11) > 0.3 ? c2 : c, r: 0.9, f: 0.6 }) }); } }
}

export function track(P) { // vía del trenecito
  const R = 4.15, n = 104; for (let i = 0; i < n; i++) P.add(rbox(0.36, 0.022, 0.075, 0.007, 1), { at: [0, 0.034, 0], matrix: around((i / n) * PI * 2, R, 0, PI / 2), paint: (x, y, z) => ({ c: mixc("#6b4024", "#8f5c38", noise(x * 9, i, z * 9)), r: 0.7 }) });
  for (const d of [-0.1, 0.1]) P.add(new THREE.TorusGeometry(R + d, 0.0125, 6, 168), { at: [0, 0.056, 0], rot: [PI / 2, 0, 0], c: "#c9b27a", r: 0.25, m: 0.8 });
}
const toy = (make, a, r, s) => (P) => P.merge(make().parts[0], around(a, r).multiply(M(0, 0, 0, 0, 0, 0, s)));

export const PIECES = { track, teddy: toy(teddy, -0.62, 4.75, 1.1), nutcracker: toy(nutcracker, 0.6, 4.85, 1.2), walls, fireplace, windowL: (P) => windowAt(P, -0.8), windowR: (P) => windowAt(P, 0.8), sofa, coffeeTable, tv, kitchen, clock, bookshelf, door, lamp, basketAndPots, bunting };
