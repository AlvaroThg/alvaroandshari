import * as THREE from "three";

// Fragua: junta piezas en una sola geometría con color, brillo, metal y sombra por vértice (una sola llamada de dibujo).

export type RGB = [number, number, number];
export const rgb = (h: string | RGB): RGB => {
  if (Array.isArray(h)) return h;
  const n = parseInt(h.length === 4 ? h.slice(1).replace(/./g, "$&$&") : h.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
export const mixc = (a: string | RGB, b: string | RGB, t: number): RGB => {
  const A = rgb(a), B = rgb(b), k = Math.min(1, Math.max(0, t));
  return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k];
};
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

type Look = { c?: string | RGB; r?: number; m?: number; e?: number; f?: number; ao?: number };
export type ForgeOpt = Look & {
  at?: [number, number, number];
  rot?: [number, number, number];
  s?: number | [number, number, number];
  matrix?: THREE.Matrix4;
  paint?: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => Look; // en coordenadas de la pieza sin mover
};

const M = new THREE.Matrix4(), N3 = new THREE.Matrix3(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), P = new THREE.Vector3();

export class Forge {
  p: number[] = []; n: number[] = []; c: number[] = []; m: number[] = []; i: number[] = []; uv: number[] = [];
  add(g: THREE.BufferGeometry, o: ForgeOpt = {}) {
    const base = this.p.length / 3, p = g.getAttribute("position"), n = g.getAttribute("normal"), u = g.getAttribute("uv");
    M.compose(P.set(...(o.at ?? [0, 0, 0])), Q.setFromEuler(E.set(...(o.rot ?? [0, 0, 0]))), typeof o.s === "number" ? S.setScalar(o.s) : S.set(...(o.s ?? [1, 1, 1])));
    if (o.matrix) M.premultiply(o.matrix);
    N3.getNormalMatrix(M);
    const c0 = rgb(o.c ?? "#ffffff"), keep = !o.c && !o.paint ? g.getAttribute("color") : null, km = keep ? g.getAttribute("aMat") : null; // pieza ya pintada
    for (let i = 0; i < p.count; i++) {
      if (keep && km) {
        this.p.push(...V.fromBufferAttribute(p, i).applyMatrix4(M).toArray()); this.n.push(...V.fromBufferAttribute(n, i).applyMatrix3(N3).normalize().toArray());
        this.c.push(keep.getX(i), keep.getY(i), keep.getZ(i), keep.getW(i)); this.m.push(km.getX(i), km.getY(i), km.getZ(i), km.getW(i)); this.uv.push(0, 0);
        continue;
      }
      const q = o.paint?.(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i));
      V.fromBufferAttribute(p, i).applyMatrix4(M); this.p.push(V.x, V.y, V.z);
      V.fromBufferAttribute(n, i).applyMatrix3(N3).normalize(); this.n.push(V.x, V.y, V.z);
      const c = q?.c ? rgb(q.c) : c0;
      this.c.push(c[0], c[1], c[2], q?.ao ?? o.ao ?? 1);
      this.m.push(q?.r ?? o.r ?? 0.8, q?.m ?? o.m ?? 0, q?.e ?? o.e ?? 0, q?.f ?? o.f ?? 0);
      if (u) this.uv.push(u.getX(i), u.getY(i)); else this.uv.push(0, 0);
    }
    const flip = M.determinant() < 0, k = g.index ? Array.from(g.index.array) : Array.from({ length: p.count }, (_, i) => i);
    for (let i = 0; i < k.length; i += 3) this.i.push(base + k[i], base + k[i + (flip ? 2 : 1)], base + k[i + (flip ? 1 : 2)]);
    return this;
  }
  // añade otra fragua entera, movida
  addAll(o: Forge, m?: THREE.Matrix4) {
    const base = this.p.length / 3;
    if (m) N3.getNormalMatrix(m);
    for (let i = 0; i < o.p.length; i += 3) {
      V.set(o.p[i], o.p[i + 1], o.p[i + 2]); if (m) V.applyMatrix4(m); this.p.push(V.x, V.y, V.z);
      V.set(o.n[i], o.n[i + 1], o.n[i + 2]); if (m) V.applyMatrix3(N3).normalize(); this.n.push(V.x, V.y, V.z);
    }
    for (const v of o.c) this.c.push(v);
    for (const v of o.m) this.m.push(v);
    for (const v of o.uv) this.uv.push(v);
    for (const v of o.i) this.i.push(base + v);
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), u8 = (a: number[]) => new Uint8Array(a.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255)));
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.BufferAttribute(u8(this.c), 4, true));
    g.setAttribute("aMat", new THREE.BufferAttribute(u8(this.m), 4, true));
    g.setIndex(this.i);
    return g;
  }
}

// Lámina con grosor a partir de una función (u, v) → punto. Sirve para cintas, telas y papeles.
export function sheet(nu: number, nv: number, f: (u: number, v: number) => [number, number, number], thick = 0.004, closed = false) {
  const pos: number[] = [], idx: number[] = [], uv: number[] = [], w = nv + 1;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * w + j, b = a + w; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n = g.getAttribute("normal") as THREE.BufferAttribute;
  if (closed) for (let j = 0; j <= nv; j++) { const a = j, b = nu * w + j; V.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, V.x, V.y, V.z); n.setXYZ(b, V.x, V.y, V.z); }
  const cnt = pos.length / 3, P2: number[] = [], N2: number[] = [], h = thick / 2;
  for (const s of [1, -1]) for (let i = 0; i < cnt; i++) { P2.push(pos[i * 3] + n.getX(i) * h * s, pos[i * 3 + 1] + n.getY(i) * h * s, pos[i * 3 + 2] + n.getZ(i) * h * s); N2.push(n.getX(i) * s, n.getY(i) * s, n.getZ(i) * s); }
  const I2 = [...idx];
  for (let i = 0; i < idx.length; i += 3) I2.push(cnt + idx[i], cnt + idx[i + 2], cnt + idx[i + 1]);
  const o = new THREE.BufferGeometry();
  o.setAttribute("position", new THREE.Float32BufferAttribute(P2, 3));
  o.setAttribute("normal", new THREE.Float32BufferAttribute(N2, 3));
  o.setAttribute("uv", new THREE.Float32BufferAttribute([...uv, ...uv], 2));
  o.setIndex(I2);
  return o;
}

export const lathe = (pts: [number, number][], seg = 24) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y)), seg);
export const curve = (pts: [number, number, number][], closed = false) => new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed);
// tubo de grosor variable
export function tube(c: THREE.Curve<THREE.Vector3>, rad: number | ((t: number) => number), seg = 24, sides = 6, closed = false) {
  const g = new THREE.TubeGeometry(c, seg, 1, sides, closed), p = g.getAttribute("position"), f = typeof rad === "number" ? () => rad : rad, q = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) { c.getPointAt(Math.min(1, i / seg), q); const r = f(i / seg); for (let j = 0; j <= sides; j++) { const k = i * (sides + 1) + j; p.setXYZ(k, q.x + (p.getX(k) - q.x) * r, q.y + (p.getY(k) - q.y) * r, q.z + (p.getZ(k) - q.z) * r); } }
  return g;
}

// ---------- Lazo de cinta ancha: bucles que nacen fruncidos del nudo y puntas con corte en V ----------
// Mira a +z; mide ~2 de ancho. «full» añade un segundo par de bucles (para el regalo grande).
const bows = new Map<string, THREE.BufferGeometry>();
export function bowGeometry(color: string, full = false, tails = 1, fine = true): THREE.BufferGeometry {
  const key = `${color}|${full}|${tails}|${fine}`, hit = bows.get(key);
  if (hit) return hit;
  const F = new Forge(), c = rgb(color), dark = mixc(c, [c[0] * 0.35, c[1] * 0.3, c[2] * 0.4], 1), lite = mixc(c, "#ffffff", 0.18);
  const loop = (L: number, W: number, D: number, rot: [number, number, number], flip: number, z = 0) => {
    const g = sheet(fine ? 20 : 12, fine ? 8 : 4, (u, v) => {
      const t = u * Math.PI * 2, k = (1 - Math.cos(t)) / 2, vv = v * 2 - 1, open = 0.2 + 0.8 * Math.pow(smooth(0, 0.85, k), 0.8);
      const crease = Math.cos(vv * Math.PI * 2.5) * 0.05 * Math.pow(1 - k, 1.4) * (Math.sin(t) >= 0 ? 1 : -1);
      return [flip * (L * k + 0.02), vv * W * open * (1 + 0.1 * k) + L * 0.16 * k * k - Math.abs(vv) * 0.02, D * Math.sin(t) * Math.pow(k, 0.35) + crease + 0.03 * (1 - vv * vv) * k];
    }, 0.02);
    F.add(g, { rot, at: [0, 0, z], s: 1, paint: (x, y, zz, nx, ny, nz) => { const k = Math.min(1, Math.abs(x) / L); return { c: mixc(mixc(dark, c, smooth(0, 0.45, k)), lite, smooth(0.55, 1, k) * 0.8), r: 0.42, f: 0.5, ao: 0.35 + 0.65 * smooth(0, 0.5, k) * (zz < 0.02 && nz > 0 ? 0.55 : 1) }; } });
  };
  for (const s of [-1, 1]) loop(0.96, 0.4, 0.26, [0, 0, s * 0.1], s, 0.04);
  if (full) for (const s of [-1, 1]) { loop(0.72, 0.34, 0.24, [-0.5, 0, s * 0.75], s, 0.1); loop(0.55, 0.28, 0.22, [0.15, 0, s * 0.32], s, 0.2); }
  if (tails > 0) for (const s of [-1, 1]) {
    const g = sheet(fine ? 12 : 6, fine ? 4 : 2, (u, v) => {
      const vv = v * 2 - 1, w = 0.09 + 0.17 * smooth(0, 0.7, u), cut = u > 0.92 ? (1 - Math.abs(vv)) * 0.17 * ((u - 0.92) / 0.08) : 0, t = u * (1.12 * tails) - cut;
      return [s * (0.06 + t * 0.62) + vv * w * 0.82, -t * 0.86 + vv * w * s * 0.5, 0.05 + 0.1 * Math.sin(u * 5.2 + s) * u - u * 0.05];
    }, 0.02);
    F.add(g, { paint: (x, y) => { const k = Math.min(1, -y); return { c: mixc(mixc(dark, c, smooth(0, 0.3, k)), lite, smooth(0.5, 1, k) * 0.6), r: 0.42, f: 0.5, ao: 0.45 + 0.55 * smooth(0, 0.35, k) }; } });
  }
  const knot = new THREE.SphereGeometry(1, fine ? 18 : 9, fine ? 12 : 6);
  F.add(knot, { s: [0.15, 0.19, 0.15], at: [0, 0, full ? 0.2 : 0.12], paint: (x, y) => ({ c: mixc(c, dark, 0.25 + 0.3 * Math.abs(Math.sin(x * 9))), r: 0.4, f: 0.5, ao: 0.75 + 0.25 * y }) });
  const g = F.build();
  bows.set(key, g);
  return g;
}
