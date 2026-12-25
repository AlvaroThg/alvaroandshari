// Mascotas y fauna. Frente = +z, arriba = +y, el suelo en y = 0.
import { S, U, sub, sph, ell, cap, chain, mirror, rot, squash, move, near, tuft, noise, fbm, rng, smooth, clamp, mix } from "./sdf.mjs";
import { Part, tube, eye, mixc, ball, lathe, rbox, curve } from "./taller.mjs";
import { fur, ringPts, brush, line, snap, normal } from "./pelaje.mjs";
import * as THREE from "three";
const PI = Math.PI;

// ================= GATOS =================
const COATS = {
  black: { iris: "#c99a12", iris2: "#ffe45c", nose: "#4a3a40", inner: "#6d4c54", whisk: "#d9d6e0", mouth: "#0d0b10",
    paint: (part) => (x, y, z, nx, ny, nz) => { const k = 0.5 + 0.5 * ny, s = noise(x * 60, y * 18, z * 60, 3); return { c: mixc("#221f29", "#474152", clamp(k * 0.55 + s * 0.35 - 0.12)), r: 0.62, f: 0.75 }; } },
  orange: { iris: "#8a7a1a", iris2: "#d9d058", nose: "#e58a86", inner: "#f3b7a0", whisk: "#fffaf0", mouth: "#7a3a1c",
    paint: (part) => (x, y, z, nx, ny, nz) => {
      const b = "#ec9640", d = "#bd5f1d", w = "#fbe3bd"; let light = 0, st = 0; const j = (noise(x * 14, y * 14, z * 14, 2) - 0.5) * 2;
      if (part === "head") { // coordenadas de la cabeza: marca en M, rayas de mejilla, hocico claro
        light = Math.max(smooth(0.075, 0.045, Math.hypot(x * 0.85, y + 0.055, z - 0.12)), smooth(-0.05, -0.085, y));
        const top = smooth(0.03, 0.06, y) * smooth(-0.11, 0.0, z); st = top * smooth(0.1, 0.5, Math.cos(x * 105 + j * 0.8));
        st = Math.max(st, smooth(0.075, 0.1, Math.abs(x)) * smooth(0.2, 0.55, Math.sin(y * 105 + Math.abs(x) * 60 + j)) * smooth(0.05, 0.02, y));
      } else if (part === "tail") { st = smooth(0.0, 0.45, Math.sin((x * 1.0 - z * 0.9) * 46 + j * 1.2)); light = 0; }
      else { light = clamp(smooth(0.25, 0.8, nz) * smooth(0.48, 0.3, y) * 0.9 + smooth(-0.35, -0.8, ny)); st = smooth(0.05, 0.5, Math.sin((Math.atan2(x, -z - 0.03) * 0.0 + y * 0.55 + Math.abs(x) * 0.5 + z * 0.9) * 62 + j * 1.9)) * smooth(0.5, -0.1, nz); }
      const c = mixc(mixc(b, d, st * 0.85), w, light); return { c: mixc(c, "#fff2dc", noise(x * 60, y * 20, z * 60, 9) * 0.14), r: 0.72, f: 0.9 };
    } },
  tortie: { iris: "#6f7d1c", iris2: "#d8d75a", nose: "#3a2a28", inner: "#a8715e", whisk: "#fff6ea", mouth: "#120c0a",
    paint: (part) => (x, y, z, nx, ny, nz) => {
      const o = part === "head" ? 40 : 0, a = fbm(x * 9 + o, y * 9, z * 9, 11, 2), b2 = fbm(x * 13 + o, y * 13 + 5, z * 13, 21, 2);
      let g = brush(a - 0.53, 0.02, x, y, z, 0.8), cr = brush(b2 - 0.66, 0.02, x, y, z, 0.8);
      if (part === "head") { g = Math.max(g * smooth(0.02, -0.04, x), brush(x - 0.004 - 0.01 * Math.sin(y * 60), 0.007, x, y, z, 0.6) * smooth(0.09, 0.07, Math.abs(x)) * smooth(-0.02, 0.05, z)); cr = Math.max(cr * 0.5, smooth(0.032, 0.018, Math.hypot(x + 0.012, y + 0.066, z - 0.115))); }
      const c = mixc(mixc("#2b211f", mixc("#c9702a", "#e6974a", noise(x * 40, y * 12, z * 40)), g), "#f5dcb4", cr); return { c, r: 0.7, f: 0.85 };
    } },
  siamese: { iris: "#1f6fd0", iris2: "#8fd6ff", nose: "#3b2620", inner: "#8d6a5b", whisk: "#fffdf6", mouth: "#1b110d",
    paint: (part) => (x, y, z, nx, ny, nz) => {
      const cream = mixc("#f6ead4", "#e3cdab", clamp(0.35 - ny * 0.5 + noise(x * 50, y * 15, z * 50) * 0.3)), dark = "#4b3327"; let k = 0, h = 0;
      if (part === "head") { const d = Math.hypot(x * 0.92, (y + 0.012) * 0.95, (z - 0.115) * 0.9); k = brush(0.074 - d, 0.007, x, y, z, 0.8); h = smooth(0.12, 0.07, d); if (y > 0.085) k = Math.max(k, smooth(0.085, 0.11, y)); }
      else if (part === "tail") k = 0.95; else { k = brush(0.085 - y, 0.014, x, y, z, 0.7) * smooth(0.02, 0.09, z); h = smooth(0.17, 0.06, y) * smooth(0.0, 0.1, z); }
      return { c: mixc(mixc(cream, "#b08c6c", h * 0.55), dark, k), r: 0.7, f: 0.85 };
    } },
};

function catHeadSDF() {
  const core = S(0.045, ell(0, 0.004, 0, 0.13, 0.11, 0.112), mirror(ell(0.062, -0.042, 0.042, 0.064, 0.05, 0.06)), mirror(ell(0.021, -0.045, 0.104, 0.028, 0.024, 0.03)), ell(0, -0.068, 0.088, 0.024, 0.018, 0.026), ell(0, -0.006, 0.088, 0.026, 0.04, 0.036), mirror(ell(0.052, 0.046, 0.082, 0.036, 0.016, 0.024)));
  const eyes = sub(0.018, core, mirror(ell(0.054, 0.002, 0.121, 0.0325, 0.034, 0.023)));
  const earL = sub(0.012, squash(cap(0, -0.02, 0, 0, 0.118, 0, 0.06, 0.007), [0, 0, 0], 1, 1, 0.42), squash(cap(0, 0.0, 0.03, 0, 0.098, 0.022, 0.04, 0.004), [0, 0, 0.02], 1, 1, 0.75));
  const ears = mirror(move(rot(earL, [0, 0, 0], -0.12, 0.42, -0.3), 0.079, 0.082, -0.012));
  const t = [];
  for (const s of [-1, 1]) {
    t.push(tuft([s * 0.1, -0.03, 0.028], [s, -0.42, -0.05], 0.066, 0.02, [0, -0.1, 0]), tuft([s * 0.094, -0.055, 0.034], [s * 0.95, -0.85, 0], 0.062, 0.021, [0, -0.05, 0]), tuft([s * 0.075, -0.075, 0.04], [s * 0.6, -1.1, 0.05], 0.052, 0.02, [0, 0, 0]), tuft([s * 0.11, 0.0, 0.01], [s, -0.12, -0.25], 0.05, 0.018, [0, -0.12, 0]));
  }
  t.push(tuft([0.0, 0.1, 0.03], [0.1, 1, 0.55], 0.032, 0.014), tuft([-0.02, 0.1, 0.02], [-0.35, 1, 0.4], 0.028, 0.012));
  return { f: S(0.022, eyes, ears, ...t), core: eyes };
}

function catHead(coatName, at, { eyes = "open", turn = [0, 0, 0] } = {}) {
  const C = COATS[coatName], P = new Part("head", at), { f, core } = catHeadSDF(), fg = rot(f, [0, 0, 0], ...turn), paint = C.paint("head");
  const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)), inv = M.clone().invert(), v = new THREE.Vector3(), q = new THREE.Vector3();
  P.sdf(fg, { min: [-0.24, -0.19, -0.2], max: [0.24, 0.25, 0.22], h: 0.0046, tris: 4200, paint: (x, y, z, a, b, c) => {
    v.set(x, y, z).applyMatrix4(inv); q.set(a, b, c).transformDirection(inv); const r = paint(v.x, v.y, v.z, q.x, q.y, q.z);
    const ax = Math.abs(v.x); if (v.y > 0.088 && q.z > 0.25 && v.z > -0.012) { const e = smooth(0.036, 0.018, Math.abs(ax - 0.092 - (v.y - 0.1) * 0.28)) * smooth(0.19, 0.15, v.y); r.c = mixc(r.c, C.inner, e * 0.85); }
    return r; } });
  const add = (g, o) => P.add(g, { ...o, matrix: M });
  const E = new Part("eyes", at), W = new Part("whiskers", at); // ojos y bigotes van sin línea de tinta
  for (const s of [-1, 1]) {
    const ro = [-0.06, s * 0.4, 0];
    if (eyes === "closed") add(tube([[s * 0.028, -0.004, 0.1], [s * 0.042, -0.014, 0.104], [s * 0.06, -0.014, 0.097], [s * 0.078, -0.001, 0.084]].map((p) => snap(core, p, 0.001)), (t) => 0.0042 * Math.sin(PI * (0.12 + t * 0.76)), 14, 6), { c: C.mouth, r: 0.6 });
    else { const tmp = new Part("e"); eye(tmp, { at: [s * 0.0535, 0.002, 0.0985], r: 0.031, ry: eyes === "half" ? 0.0185 : 0.0335, rot: ro, iris: C.iris, iris2: C.iris2, slit: 0.55, rim: "#120d0c", bulge: 0.5 }); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(tmp.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(tmp.n, 3)); g.setIndex(tmp.i); g.applyMatrix4(M); const b = E.p.length / 3; E.p.push(...g.getAttribute("position").array); E.n.push(...g.getAttribute("normal").array); E.c.push(...tmp.c); E.m.push(...tmp.m); E.i.push(...tmp.i.map((k) => k + b)); }
  }
  const nose = S(0.008, ell(0, -0.026, 0.1345, 0.0135, 0.0085, 0.009), ell(0, -0.034, 0.1335, 0.005, 0.006, 0.006));
  const np = new Part("n").sdf(nose, { min: [-0.02, -0.046, 0.115], max: [0.02, -0.01, 0.152], h: 0.0016, tris: 220 }); const ng = new THREE.BufferGeometry(); ng.setAttribute("position", new THREE.Float32BufferAttribute(np.p, 3)); ng.setAttribute("normal", new THREE.Float32BufferAttribute(np.n, 3)); ng.setIndex(np.i); add(ng, { c: C.nose, r: 0.32 });
  const ml = (pts, r) => add(tube(pts.map((p) => snap(core, p, 0.0006)), (t) => r * (0.4 + 0.6 * Math.sin(PI * t)), 12, 5), { c: C.mouth, r: 0.8 });
  ml([[0, -0.038, 0.135], [0, -0.05, 0.134], [0, -0.056, 0.13]], 0.0026);
  for (const s of [-1, 1]) {
    ml([[0, -0.055, 0.132], [s * 0.01, -0.0615, 0.13], [s * 0.024, -0.062, 0.124], [s * 0.036, -0.054, 0.113]], 0.0028);
    for (let i = 0; i < 4; i++) W.add(tube([[s * 0.036, -0.042 - i * 0.0065, 0.118], [s * (0.1 + i * 0.004), -0.03 - i * 0.017, 0.125], [s * (0.185 - i * 0.008), -0.02 - i * 0.034, 0.085]], (t) => 0.0021 * (1 - t * 0.85), 8, 4), { c: C.whisk, r: 0.5, e: 0.12, matrix: M });
  }
  return [P, ...(E.p.length ? [E] : []), W];
}

const pawToes = (x, z, y = 0.024) => [sph(x - 0.021, y, z + 0.036, 0.0165), sph(x, y + 0.002, z + 0.043, 0.0175), sph(x + 0.021, y, z + 0.036, 0.0165)];
const furDown = (x, y, z) => [x * 0.9, -1, z * 0.35];

function catSit(coat, o = {}) {
  const C = COATS[coat], B = new Part("body"), T = new Part("tail", [0, 0.07, -0.17]);
  const base = S(0.085, ell(0, 0.165, -0.06, 0.148, 0.165, 0.17), ell(0, 0.3, 0.015, 0.108, 0.17, 0.112), ell(0, 0.345, 0.062, 0.09, 0.12, 0.08), ell(0, 0.435, 0.045, 0.082, 0.08, 0.075), mirror(ell(0.103, 0.122, 0.0, 0.07, 0.112, 0.12)));
  const legs = mirror(S(0.03, cap(0.05, 0.27, 0.09, 0.05, 0.05, 0.142, 0.046, 0.034), ell(0.05, 0.03, 0.155, 0.04, 0.03, 0.05), ...pawToes(0.05, 0.155)));
  const hind = mirror(S(0.02, ell(0.122, 0.032, 0.105, 0.042, 0.032, 0.072), ...pawToes(0.124, 0.135)));
  const all = S(0.035, base, legs, hind);
  const tf = [
    ...fur(base, ringPts(0, 0.4, 0.05, 0.1, 0.1, 9, -2, 2, 0.02, 4), { len: 0.095, r: 0.027, lift: 0.4, flow: furDown, seed: 2 }),
    ...fur(base, ringPts(0, 0.335, 0.06, 0.1, 0.1, 7, -1.25, 1.25, 0.03, 5), { len: 0.09, r: 0.026, lift: 0.34, flow: furDown, seed: 5 }),
    ...fur(base, ringPts(0, 0.27, 0.05, 0.1, 0.1, 4, -0.7, 0.7, 0.02, 6), { len: 0.075, r: 0.023, lift: 0.28, flow: furDown, seed: 6 }),
    ...fur(base, [...ringPts(0, 0.3, 0, 0.13, 0.13, 6, 1.7, 4.58, 0.08, 7), ...ringPts(0, 0.17, -0.05, 0.18, 0.2, 8, 1.35, 4.93, 0.1, 8)], { len: 0.072, r: 0.026, lift: 0.2, flow: furDown, seed: 9 }),
  ];
  const f = S(0.028, all, ...tf);
  B.sdf(sub(0.01, f, box0()), { min: [-0.24, -0.02, -0.29], max: [0.24, 0.54, 0.24], h: 0.0062, tris: 4600, paint: C.paint("body") });
  const tp = [[0, 0.07, -0.17], [0.1, 0.045, -0.225], [0.2, 0.043, -0.13], [0.228, 0.045, 0.02], [0.185, 0.05, 0.14], [0.1, 0.05, 0.2]].map(([x, y, z]) => [x, y - 0.07, z + 0.17]);
  const cv = curve(tp).getPoints(12).map((v) => v.toArray()), rr = cv.map((_, i) => [0.03, 0.036, 0.04, 0.042, 0.043, 0.044, 0.044, 0.044, 0.043, 0.041, 0.037, 0.03, 0.012][i]);
  const tail = S(0.03, chain(cv, rr, 0.03), tuft(cv[11], [-0.8, 0.1, 0.7], 0.07, 0.02), tuft(cv[9], [0.6, 0.25, 0.8], 0.07, 0.022), tuft(cv[7], [0.95, 0.35, 0.4], 0.065, 0.022), tuft(cv[5], [0.8, 0.6, 0.3], 0.06, 0.02));
  const pt = C.paint("tail");
  T.sdf(tail, { min: [-0.06, -0.075, -0.13], max: [0.31, 0.1, 0.45], h: 0.0068, tris: 1100, paint: (x, y, z, a, b, c) => pt(x, y + 0.07, z - 0.17, a, b, c) });
  return { parts: [B, T, ...catHead(coat, [0, 0.505, 0.075], o)], tris: 7600, err: 0.0016, ao: { dist: 0.3, rays: 110 } };
}
const box0 = () => (x, y) => y + 0.0015; // recorta lo que baja del suelo

function catLoaf(coat, o = {}) {
  const C = COATS[coat], B = new Part("body"), T = new Part("tail", [0.08, 0.06, -0.25]);
  const base = S(0.08, ell(0, 0.135, -0.07, 0.15, 0.135, 0.215), ell(0, 0.165, 0.1, 0.115, 0.13, 0.12), ell(0, 0.24, 0.155, 0.078, 0.075, 0.07), mirror(ell(0.108, 0.1, -0.125, 0.07, 0.1, 0.115)));
  const legs = mirror(S(0.02, cap(0.062, 0.05, 0.12, 0.052, 0.034, 0.225, 0.04, 0.034), ell(0.05, 0.031, 0.24, 0.038, 0.03, 0.045), ...pawToes(0.05, 0.24)));
  const tf = [
    ...fur(base, ringPts(0, 0.2, 0.12, 0.12, 0.14, 7, -1.3, 1.3, 0.03, 4), { len: 0.085, r: 0.026, lift: 0.36, flow: furDown, seed: 2 }),
    ...fur(base, ringPts(0, 0.15, 0.1, 0.13, 0.15, 6, -1.5, 1.5, 0.03, 5), { len: 0.075, r: 0.025, lift: 0.3, flow: furDown, seed: 4 }),
    ...fur(base, ringPts(0, 0.14, -0.07, 0.17, 0.24, 11, 1.2, 5.1, 0.12, 7), { len: 0.075, r: 0.026, lift: 0.2, flow: (x, y, z) => [x, -0.8, z * 0.6 - 0.35], seed: 8 }),
    ...fur(base, [[0, 0.27, 0.0], [0.05, 0.25, -0.1], [-0.05, 0.25, -0.07], [0.01, 0.26, -0.18]], { len: 0.06, r: 0.022, lift: 0.12, flow: () => [0, 0, -1], seed: 3 }),
  ];
  B.sdf(sub(0.01, S(0.028, S(0.035, base, legs), ...tf), box0()), { min: [-0.25, -0.02, -0.36], max: [0.25, 0.36, 0.33], h: 0.0064, tris: 4400, paint: C.paint("body") });
  const tp = [[0.08, 0.06, -0.25], [0.185, 0.045, -0.2], [0.232, 0.043, -0.06], [0.222, 0.045, 0.09], [0.16, 0.048, 0.2]].map(([x, y, z]) => [x - 0.08, y - 0.06, z + 0.25]);
  const cv = curve(tp).getPoints(10).map((v) => v.toArray()), rr = [0.032, 0.037, 0.04, 0.042, 0.043, 0.044, 0.043, 0.042, 0.038, 0.03, 0.012], pt = C.paint("tail");
  T.sdf(S(0.03, chain(cv, rr, 0.03), tuft(cv[9], [-0.6, 0.15, 0.8], 0.07, 0.02), tuft(cv[7], [0.6, 0.3, 0.8], 0.065, 0.022), tuft(cv[5], [0.95, 0.4, 0.3], 0.06, 0.02)), { min: [-0.06, -0.065, -0.06], max: [0.24, 0.1, 0.55], h: 0.0068, tris: 950, paint: (x, y, z, a, b, c) => pt(x + 0.08, y + 0.06, z - 0.25, a, b, c) });
  return { parts: [B, T, ...catHead(coat, [0, 0.305, 0.205], o)], tris: 7600, err: 0.0016, ao: { dist: 0.3, rays: 110 } };
}

// enroscado, dormido
function catCurl(coat) {
  const C = COATS[coat], B = new Part("body"), T = new Part("tail", [0.24, 0.06, 0.06]);
  const base = S(0.08, chain([[-0.17, 0.12, 0.03], [-0.14, 0.135, -0.11], [0.0, 0.145, -0.17], [0.14, 0.14, -0.12], [0.19, 0.125, 0.0]], [0.105, 0.125, 0.135, 0.135, 0.125], 0.08), ell(0.17, 0.115, 0.06, 0.1, 0.112, 0.115), ell(0, 0.07, -0.02, 0.17, 0.07, 0.15));
  const legs = S(0.025, ell(0.07, 0.036, 0.165, 0.075, 0.034, 0.042), sph(0.0, 0.03, 0.172, 0.022), sph(0.004, 0.03, 0.148, 0.02), ell(-0.05, 0.04, 0.17, 0.075, 0.036, 0.045));
  const tf = [
    ...fur(base, ringPts(0, 0.17, -0.05, 0.27, 0.27, 16, 1.0, 5.3, 0.12, 7), { len: 0.075, r: 0.027, lift: 0.2, flow: (x, y, z) => [z * 3 + x, -0.7, -x * 3 + z], seed: 8 }),
    ...fur(base, [[0.12, 0.26, -0.1], [0.02, 0.27, -0.15], [-0.08, 0.26, -0.13], [0.17, 0.24, 0.02], [0.2, 0.22, 0.1], [0.08, 0.26, -0.2]], { len: 0.07, r: 0.026, lift: 0.14, flow: (x, y, z) => [1, 0, 0.5], seed: 3 }),
  ];
  B.sdf(sub(0.01, S(0.028, S(0.04, base, legs), ...tf), box0()), { min: [-0.36, -0.02, -0.38], max: [0.36, 0.34, 0.27], h: 0.0072, tris: 4600, paint: C.paint("body") });
  const tp = [[0.24, 0.06, 0.06], [0.25, 0.05, 0.17], [0.14, 0.048, 0.245], [0.0, 0.048, 0.25], [-0.13, 0.05, 0.235], [-0.2, 0.052, 0.19]].map(([x, y, z]) => [x - 0.24, y - 0.06, z - 0.06]);
  const cv = curve(tp).getPoints(12).map((v) => v.toArray()), rr = [0.036, 0.04, 0.043, 0.045, 0.046, 0.046, 0.046, 0.046, 0.045, 0.043, 0.038, 0.03, 0.012], pt = C.paint("tail");
  T.sdf(S(0.03, chain(cv, rr, 0.03), tuft(cv[11], [-0.8, 0.2, -0.6], 0.07, 0.02), tuft(cv[9], [-0.9, 0.3, 0.4], 0.065, 0.022), tuft(cv[6], [-0.5, 0.35, 0.9], 0.06, 0.022)), { min: [-0.56, -0.06, -0.07], max: [0.08, 0.1, 0.27], h: 0.0072, tris: 1100, paint: (x, y, z, a, b, c) => pt(x + 0.24, y + 0.06, z + 0.06, a, b, c) });
  return { parts: [B, T, ...catHead(coat, [-0.12, 0.155, 0.145], { eyes: "closed", turn: [0.28, 0.42, 0.2] })], tris: 7000, err: 0.0016, ao: { dist: 0.32, rays: 110 } };
}

export const models = {
  "gato-negro": () => catSit("black"),
  "gata-carey": () => catLoaf("tortie"),
  "gato-naranja": () => catCurl("orange"),
  "siames-sentado": () => catSit("siamese"),
  "siames-echado": () => catLoaf("siamese", { eyes: "half" }),
};
