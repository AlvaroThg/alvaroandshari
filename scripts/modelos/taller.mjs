// Taller: junta piezas en un modelo, lo simplifica, le hornea la sombra de contacto (AO) y lo guarda en .glb compacto.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { MeshBVH } from "three-mesh-bvh";
import { MeshoptSimplifier } from "meshoptimizer";
import { netize, clamp } from "./sdf.mjs";
await MeshoptSimplifier.ready;

export const rgb = (h) => { if (Array.isArray(h)) return h; const s = h.length === 4 ? h.replace(/[0-9a-f]/gi, "$&$&") : h; const n = parseInt(s.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export const mixc = (a, b, t) => { const A = rgb(a), B = rgb(b), k = clamp(t); return [0, 1, 2].map((i) => A[i] + (B[i] - A[i]) * k); };
const M4 = new THREE.Matrix4(), V3 = new THREE.Vector3(), N3 = new THREE.Matrix3();

export class Part {
  constructor(name, pivot = [0, 0, 0]) { this.name = name; this.pivot = pivot; this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; }
  // opt: c color · r rugosidad · m metal · e emisión · f pelusa (brillo suave en el borde) · paint(x,y,z,nx,ny,nz) → {c,r,m,e,f}
  push(P, N, I, opt = {}) {
    const base = this.p.length / 3, c0 = opt.c ? rgb(opt.c) : [255, 255, 255];
    for (let v = 0; v < P.length; v += 3) {
      const x = P[v], y = P[v + 1], z = P[v + 2], a = N[v], b = N[v + 1], c = N[v + 2];
      const q = opt.paint ? opt.paint(x, y, z, a, b, c) : null;
      this.p.push(x, y, z); this.n.push(a, b, c);
      this.c.push(...(q?.c ? rgb(q.c) : c0));
      this.m.push(q?.r ?? opt.r ?? 0.8, q?.m ?? opt.m ?? 0, q?.e ?? opt.e ?? 0, q?.f ?? opt.f ?? 0);
    }
    for (const k of I) this.i.push(base + k);
    return this;
  }
  add(geo, opt = {}) {
    const g = geo.index ? geo : geo.clone();
    M4.compose(new THREE.Vector3(...(opt.at ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(opt.rot ?? [0, 0, 0]))), typeof opt.s === "number" ? new THREE.Vector3(opt.s, opt.s, opt.s) : new THREE.Vector3(...(opt.s ?? [1, 1, 1])));
    if (opt.matrix) M4.premultiply(opt.matrix);
    N3.getNormalMatrix(M4);
    const p = g.getAttribute("position"), n = g.getAttribute("normal"), P = [], N = [];
    for (let i = 0; i < p.count; i++) {
      V3.fromBufferAttribute(p, i).applyMatrix4(M4); P.push(V3.x, V3.y, V3.z);
      V3.fromBufferAttribute(n, i).applyMatrix3(N3).normalize(); N.push(V3.x, V3.y, V3.z);
    }
    const I = g.index ? Array.from(g.index.array) : Array.from({ length: p.count }, (_, i) => i), gc = g.getAttribute("color"), gm = g.getAttribute("aMat");
    if (gc && gm && !opt.c && !opt.paint) { let k = 0; opt = { ...opt, paint: () => { const o = { c: [gc.getX(k) * 255, gc.getY(k) * 255, gc.getZ(k) * 255], r: gm.getX(k), m: gm.getY(k), e: gm.getZ(k), f: gm.getW(k) }; k++; return o; } }; }
    if (M4.determinant() < 0) for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]];
    return this.push(P, N, I, opt);
  }
  // esculpe un campo de distancia. tris = triángulos finales aproximados
  sdf(f, { min, max, h, tris = 4000, ...opt }) {
    const g = netize(f, min, max, h), nv = g.P.length / 3;
    if (!nv) throw new Error(`SDF vacío en ${this.name}`);
    const A = new Float32Array(nv * 6);
    for (let v = 0; v < nv; v++) {
      const q = opt.paint ? opt.paint(g.P[v * 3], g.P[v * 3 + 1], g.P[v * 3 + 2], g.N[v * 3], g.N[v * 3 + 1], g.N[v * 3 + 2]) : null;
      const c = q?.c ? rgb(q.c) : opt.c ? rgb(opt.c) : [255, 255, 255];
      A.set([g.N[v * 3], g.N[v * 3 + 1], g.N[v * 3 + 2], c[0] / 255, c[1] / 255, c[2] / 255], v * 6);
    }
    let I = g.I;
    if (I.length / 3 > tris) [I] = MeshoptSimplifier.simplifyWithAttributes(g.I, g.P, 3, A, 6, [0.35, 0.35, 0.35, 0.9, 0.9, 0.9], null, tris * 3, 0.05, []);
    const map = new Map(), P = [], N = [], J = [];
    for (const k of I) { let q = map.get(k); if (q === undefined) { q = map.size; map.set(k, q); P.push(g.P[k * 3], g.P[k * 3 + 1], g.P[k * 3 + 2]); N.push(g.N[k * 3], g.N[k * 3 + 1], g.N[k * 3 + 2]); } J.push(q); }
    return this.push(P, N, J, opt);
  }
  // mete otra parte ya hecha (p. ej. una escultura), movida
  merge(q, m = new THREE.Matrix4()) {
    const b = this.p.length / 3; N3.getNormalMatrix(m);
    for (let i = 0; i < q.p.length; i += 3) { V3.set(q.p[i], q.p[i + 1], q.p[i + 2]).applyMatrix4(m); this.p.push(V3.x, V3.y, V3.z); V3.set(q.n[i], q.n[i + 1], q.n[i + 2]).applyMatrix3(N3).normalize(); this.n.push(V3.x, V3.y, V3.z); }
    for (const v of q.c) this.c.push(v); for (const v of q.m) this.m.push(v); for (const v of q.i) this.i.push(b + v);
    return this;
  }
  get tris() { return this.i.length / 3; }
}

// ---- formas de carpintería: todo con canto redondeado ----
export const rbox = (w, h, d, r = 0.02, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const ball = (r, a = 20, b = 14) => new THREE.SphereGeometry(r, a, b);
export const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y)), seg);
// cilindro con cantos biselados (perfil torneado)
export const drum = (r1, r2, h, b = 0.01, seg = 28) => { const y = h / 2; return lathe([[0, -y], [r2 - b, -y], [r2 - b * 0.3, -y + b * 0.3], [r2, -y + b], [r1, y - b], [r1 - b * 0.3, y - b * 0.3], [r1 - b, y], [0, y]], seg); };
export const curve = (pts, closed = false) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, "catmullrom", 0.5);
// tubo de grosor variable
export const tube = (pts, rad, seg = 24, sides = 8, closed = false) => {
  const c = pts.getPointAt ? pts : curve(pts, closed), g = new THREE.TubeGeometry(c, seg, 1, sides, closed), p = g.getAttribute("position"), q = new THREE.Vector3(), f = typeof rad === "function" ? rad : () => rad;
  for (let i = 0; i <= seg; i++) { c.getPointAt(Math.min(1, i / seg), q); const r = f(i / seg); for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j; p.setXYZ(k, q.x + (p.getX(k) - q.x) * r, q.y + (p.getY(k) - q.y) * r, q.z + (p.getZ(k) - q.z) * r); } }
  return g;
};
export const shape = (fn) => { const s = new THREE.Shape(); fn(s); return s; };
export const extrude = (s, depth, bevel = 0.01, seg = 3, curveSeg = 16) => { const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: seg, curveSegments: curveSeg }); return g; };

// ojo de caricatura: iris con degradado, pupila, borde oscuro y dos brillos. Casquete abombado mirando a +z
export function eye(part, { at, r, ry = r * 1.1, rot: ro = [0, 0, 0], iris = "#8a5a2a", iris2 = "#e0b060", pupil = "#0c0908", slit = 1, bulge = 0.45, rim = "#150f0d", look = [0, 0], shine = true, white = null }) {
  const rings = white ? [[0, 0.3, pupil, pupil], [0.3, 0.62, iris, iris2], [0.62, 0.7, rim, rim], [0.7, 0.94, white, white], [0.94, 1.1, rim, rim]] : [[0, 0.46, pupil, pupil], [0.46, 0.9, iris, iris2], [0.9, 1.14, rim, rim]];
  const seg = 28, mat = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...ro)), new THREE.Vector3(1, 1, 1));
  const put = (P, N, I, o) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); part.add(g, { ...o, matrix: mat }); };
  const z = (u, v) => bulge * r * Math.sqrt(Math.max(0, 1.3 - (u * u + v * v)));
  rings.forEach(([a, b, c1, c2], ri) => {
    const P = [], N = [], I = [], steps = 3, pts = [];
    for (let s = 0; s <= steps; s++) for (let k = 0; k <= seg; k++) {
      const t = a + ((b - a) * s) / steps, an = (k / seg) * Math.PI * 2, narrow = ri === 0 || (ri === 1 && s === 0) ? slit : 1;
      const inner = white ? ri <= 2 : ri <= 1, u = Math.cos(an) * t * narrow + (inner ? look[0] : 0), v = Math.sin(an) * t + (inner ? look[1] : 0);
      P.push(u * r, v * ry, z(u, v) + (inner && white ? 0.0006 : 0)); const l = Math.hypot(u, v, 1.1); N.push(u / l, v / l, 1.1 / l); pts.push(v);
      if (s < steps && k < seg) { const q = s * (seg + 1) + k; if (s === 0 && a === 0) I.push(q + seg + 1, q + seg + 2, q); else I.push(q, q + seg + 1, q + 1, q + seg + 1, q + seg + 2, q + 1); }
    }
    put(P, N, I, { r: 0.12, e: 0, f: 0, paint: (x, y, zz) => { const inv = V3.set(x, y, zz).applyMatrix4(mat.clone().invert()); const k = clamp(0.5 - inv.y / (ry * 1.7)); return { c: mixc(c1, c2, k), r: 0.14, e: ri === 1 ? 0.1 : 0 }; } });
  });
  if (shine) for (const [u, v, s] of [[-0.3, 0.42, 0.24], [0.34, -0.34, 0.12]]) {
    const g = new THREE.CircleGeometry(s * r, 14); g.scale(1, ry / r, 1);
    part.add(g, { at: [u * r, v * ry, z(u, v) + r * 0.05], c: "#ffffff", r: 0.3, e: 0.55, matrix: mat });
  }
  return part;
}

// ---- sombra de contacto horneada ----
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
export function bakeAO(parts, { rays = 96, dist = 0.4, ground = 0, power = 1.15, occluders = [] } = {}) {
  const all = [...parts, ...occluders]; let nv = 0, ni = 0;
  for (const q of all) { nv += q.p.length; ni += q.i.length; }
  const P = new Float32Array(nv), I = new Uint32Array(ni); let a = 0, b = 0;
  for (const q of all) { const o = a / 3, [x, y, z] = q.pivot; for (let k = 0; k < q.p.length; k += 3) { P[a++] = q.p[k] + x; P[a++] = q.p[k + 1] + y; P[a++] = q.p[k + 2] + z; } for (const k of q.i) I[b++] = o + k; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
  const bvh = new MeshBVH(g, { maxLeafTris: 6 }), ray = new THREE.Ray(), D = [];
  for (let i = 0; i < rays; i++) { const u = halton(i + 1, 2), v = halton(i + 1, 3), r = Math.sqrt(u), t = v * Math.PI * 2; D.push([r * Math.cos(t), r * Math.sin(t), Math.sqrt(1 - u)]); }
  const T = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3();
  for (const q of parts) {
    q.ao = new Float32Array(q.p.length / 3); const [ox, oy, oz] = q.pivot;
    for (let v = 0; v < q.ao.length; v++) {
      N.set(q.n[v * 3], q.n[v * 3 + 1], q.n[v * 3 + 2]); T.set(Math.abs(N.x) > 0.8 ? 0 : 1, Math.abs(N.x) > 0.8 ? 1 : 0, 0); B.crossVectors(N, T).normalize(); T.crossVectors(B, N);
      const x = q.p[v * 3] + ox + N.x * dist * 0.012, y = q.p[v * 3 + 1] + oy + N.y * dist * 0.012, z = q.p[v * 3 + 2] + oz + N.z * dist * 0.012;
      let occ = 0; const spin = (v * 0.61803) % 1 * 6.283, cs = Math.cos(spin), sn = Math.sin(spin);
      for (const [dx, dy, dz] of D) {
        const ex = dx * cs - dy * sn, ey = dx * sn + dy * cs;
        ray.direction.set(T.x * ex + B.x * ey + N.x * dz, T.y * ex + B.y * ey + N.y * dz, T.z * ex + B.z * ey + N.z * dz); ray.origin.set(x, y, z);
        let t = dist; const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, dist); if (h) t = h.distance;
        if (ground !== null && ray.direction.y < -0.01) { const tg = (ground - y) / ray.direction.y; if (tg >= 0 && tg < t) t = mix2(tg, dist, 0.25); }
        occ += 1 - t / dist;
      }
      q.ao[v] = Math.pow(1 - (occ / D.length) * 0.92, power);
    }
  }
}
const mix2 = (a, b, t) => a + (b - a) * t;

// Suelda vértices iguales y quita los triángulos que no cambian la forma (err en metros)
export function lighten(q, tris, err = 0.0012, aw = 2.2) {
  const map = new Map(), P = [], N = [], C = [], K = [], re = new Uint32Array(q.p.length / 3);
  for (let v = 0; v < re.length; v++) {
    const k = [0, 1, 2].map((d) => Math.round(q.p[v * 3 + d] * 2e4)).join() + "|" + [0, 1, 2].map((d) => Math.round(q.n[v * 3 + d] * 20)).join() + "|" + [0, 1, 2].map((d) => Math.round(q.c[v * 3 + d] / 5)).join() + "|" + Math.round(q.m[v * 4 + 2] * 20);
    let i = map.get(k); if (i === undefined) { i = map.size; map.set(k, i); for (let d = 0; d < 3; d++) { P.push(q.p[v * 3 + d]); N.push(q.n[v * 3 + d]); C.push(q.c[v * 3 + d]); } for (let d = 0; d < 4; d++) K.push(q.m[v * 4 + d]); } re[v] = i;
  }
  let I = []; for (let t = 0; t < q.i.length; t += 3) { const a = re[q.i[t]], b = re[q.i[t + 1]], c = re[q.i[t + 2]]; if (a !== b && b !== c && a !== c) I.push(a, b, c); }
  if (I.length / 3 > tris) { const nv = P.length / 3, A = new Float32Array(nv * 7); for (let v = 0; v < nv; v++) A.set([N[v * 3], N[v * 3 + 1], N[v * 3 + 2], C[v * 3] / 255, C[v * 3 + 1] / 255, C[v * 3 + 2] / 255, K[v * 4 + 2]], v * 7); const w = err * aw; [I] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(I), new Float32Array(P), 3, A, 7, [w, w, w, w * 2.4, w * 2.4, w * 2.4, w * 2.4], null, Math.round(tris) * 3, err, ["ErrorAbsolute"]); }
  const re2 = new Map(), o = { p: [], n: [], c: [], m: [], i: [] }; for (const v of I) { let k = re2.get(v); if (k === undefined) { k = re2.size; re2.set(v, k); for (let d = 0; d < 3; d++) { o.p.push(P[v * 3 + d]); o.n.push(N[v * 3 + d]); o.c.push(C[v * 3 + d]); } for (let d = 0; d < 4; d++) o.m.push(K[v * 4 + d]); } o.i.push(k); }
  return Object.assign(q, o);
}

// ---- .glb compacto (posiciones de 16 bits, normales y colores de 8) ----
export function glb(parts, extraAttrs = [], info = () => ({})) {
  const bin = [], views = [], acc = [], meshes = [], nodes = []; let off = 0;
  const view = (arr, target, stride) => { const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength), pad = (4 - (buf.length % 4)) % 4; bin.push(buf, Buffer.alloc(pad)); views.push({ buffer: 0, byteOffset: off, byteLength: buf.length, ...(stride ? { byteStride: stride } : {}), target }); off += buf.length + pad; return views.length - 1; };
  for (const q of parts) {
    const n = q.p.length / 3; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < q.p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], q.p[i]); hi[i % 3] = Math.max(hi[i % 3], q.p[i]); }
    const s = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1, P = new Uint16Array(n * 4), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), M = new Uint8Array(n * 4);
    for (let v = 0; v < n; v++) for (let k = 0; k < 3; k++) { P[v * 4 + k] = Math.round(((q.p[v * 3 + k] - lo[k]) / s) * 65535); N[v * 4 + k] = Math.round(clamp(q.n[v * 3 + k], -1, 1) * 127); C[v * 4 + k] = Math.round(clamp(q.c[v * 3 + k], 0, 255)); }
    for (let v = 0; v < n; v++) { C[v * 4 + 3] = Math.round(clamp(q.ao ? q.ao[v] : 1) * 255); for (let k = 0; k < 4; k++) M[v * 4 + k] = Math.round(clamp(q.m[v * 4 + k]) * 255); }
    const I = n < 65536 ? new Uint16Array(q.i) : new Uint32Array(q.i), at = {};
    const add = (arr, type, comp, stride, extra) => { acc.push({ bufferView: view(arr, 34962, stride), componentType: comp, count: n, type, ...extra }); return acc.length - 1; };
    at.POSITION = add(P, "VEC3", 5123, 8, { normalized: true, min: [0, 0, 0], max: lo.map((l, k) => (hi[k] - l) / s) });
    at.NORMAL = add(N, "VEC3", 5120, 4, { normalized: true });
    at.COLOR_0 = add(C, "VEC4", 5121, 4, { normalized: true });
    at._MAT = add(M, "VEC4", 5121, 4, { normalized: true });
    for (const e of extraAttrs) if (q[e]) at["_" + e.toUpperCase()] = add(q[e], "VEC4", 5121, 4, { normalized: true });
    acc.push({ bufferView: view(I, 34963), componentType: n < 65536 ? 5123 : 5125, count: I.length, type: "SCALAR" });
    meshes.push({ name: q.name, primitives: [{ attributes: at, indices: acc.length - 1 }] });
    nodes.push({ name: q.name, mesh: meshes.length - 1, translation: lo.map((l, k) => +(l + q.pivot[k]).toFixed(5)), scale: [s, s, s], extras: { pivot: q.pivot, ...info(q) } });
  }
  const json = { asset: { version: "2.0", generator: "taller alvaroandshari" }, extensionsUsed: ["KHR_mesh_quantization"], extensionsRequired: ["KHR_mesh_quantization"], scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, accessors: acc, bufferViews: views, buffers: [{ byteLength: off }] };
  let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 32)]);
  const head = Buffer.alloc(12), h1 = Buffer.alloc(8), h2 = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + js.length + off, 8);
  h1.writeUInt32LE(js.length, 0); h1.writeUInt32LE(0x4e4f534a, 4); h2.writeUInt32LE(off, 0); h2.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, h1, js, h2, ...bin]);
}
