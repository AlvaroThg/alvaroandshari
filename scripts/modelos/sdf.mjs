// Escultor de formas orgánicas con campos de distancia (SDF): las piezas se funden suavemente entre sí,
// en vez de quedar como esferas y conos pegados. Aquí solo hay matemáticas; los modelos están en los otros archivos.

const { hypot: H, max: mx, min: mn, abs: ab, sin, cos, sqrt, floor } = Math;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- primitivas ----
export const sph = (x, y, z, r) => (a, b, c) => H(a - x, b - y, c - z) - r;
export const ell = (x, y, z, rx, ry, rz) => (a, b, c) => {
  const px = a - x, py = b - y, pz = c - z;
  const k0 = H(px / rx, py / ry, pz / rz), k1 = H(px / (rx * rx), py / (ry * ry), pz / (rz * rz));
  return k1 < 1e-9 ? -mn(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
};
// cápsula con dos radios (sirve para patas, cuellos, colas y mechones)
export const cap = (ax, ay, az, bx, by, bz, ra, rb = ra) => {
  const ux = bx - ax, uy = by - ay, uz = bz - az, L = ux * ux + uy * uy + uz * uz || 1e-9;
  return (a, b, c) => {
    const px = a - ax, py = b - ay, pz = c - az;
    const t = clamp((px * ux + py * uy + pz * uz) / L);
    return H(px - ux * t, py - uy * t, pz - uz * t) - (ra + (rb - ra) * t);
  };
};
export const box = (x, y, z, hx, hy, hz, r = 0) => (a, b, c) => {
  const qx = ab(a - x) - hx + r, qy = ab(b - y) - hy + r, qz = ab(c - z) - hz + r;
  return H(mx(qx, 0), mx(qy, 0), mx(qz, 0)) + mn(mx(qx, mx(qy, qz)), 0) - r;
};
export const cyl = (x, y, z, r, h, rd = 0) => (a, b, c) => {
  const d = H(a - x, c - z) - r + rd, e = ab(b - y) - h + rd;
  return mn(mx(d, e), 0) + H(mx(d, 0), mx(e, 0)) - rd;
};
export const tor = (x, y, z, R, r) => (a, b, c) => H(H(a - x, c - z) - R, b - y) - r; // acostado (eje y)
export const chain = (pts, radii, k = 0.01) => {
  const fs = [];
  for (let i = 0; i < pts.length - 1; i++) fs.push(cap(...pts[i], ...pts[i + 1], radii[i], radii[i + 1]));
  return S(k, ...fs);
};

// ---- operaciones ----
export const U = (...fs) => (a, b, c) => { let d = 1e9; for (const f of fs) { const e = f(a, b, c); if (e < d) d = e; } return d; };
const smin = (a, b, k) => { const h = mx(k - ab(a - b), 0) / k; return mn(a, b) - h * h * k * 0.25; };
export const S = (k, ...fs) => (a, b, c) => { let d = 1e9; for (const f of fs) d = smin(d, f(a, b, c), k); return d; };
export const sub = (k, f, g) => (a, b, c) => -smin(-f(a, b, c), g(a, b, c), k);
export const inter = (k, f, g) => (a, b, c) => -smin(-f(a, b, c), -g(a, b, c), k);
export const mirror = (f) => (a, b, c) => f(ab(a), b, c); // simétrico izquierda-derecha
export const grow = (f, r) => (a, b, c) => f(a, b, c) - r;
export const move = (f, x, y, z) => (a, b, c) => f(a - x, b - y, c - z);
// giro alrededor de un punto (orden x, y, z)
export const rot = (f, [px, py, pz], rx = 0, ry = 0, rz = 0) => {
  const cx = cos(-rx), sx = sin(-rx), cy = cos(-ry), sy = sin(-ry), cz = cos(-rz), sz = sin(-rz);
  return (a, b, c) => {
    let x = a - px, y = b - py, z = c - pz, t;
    t = x * cz - y * sz; y = x * sz + y * cz; x = t;
    t = x * cy + z * sy; z = -x * sy + z * cy; x = t;
    t = y * cx - z * sx; z = y * sx + z * cx; y = t;
    return f(x + px, y + py, z + pz);
  };
};
// aplasta/estira alrededor de un punto
export const squash = (f, [px, py, pz], kx, ky, kz) => { const m = mn(kx, ky, kz); return (a, b, c) => f(px + (a - px) / kx, py + (b - py) / ky, pz + (c - pz) / kz) * m; };
// acelera: fuera de la esfera (con margen) no se evalúa el detalle
export const near = (f, x, y, z, r, m = 0.06) => (a, b, c) => { const d = H(a - x, b - y, c - z) - r; return d > m ? d : f(a, b, c); };

// mechón de pelo: gota afilada y curvada. dir = hacia dónde apunta, bend = cuánto cae la punta
export const tuft = (p, dir, len, r, bend = [0, -0.3, 0]) => {
  const L = H(...dir) || 1, d = dir.map((v) => v / L);
  const at = (t) => [0, 1, 2].map((i) => p[i] + d[i] * len * t + bend[i] * len * t * t);
  const a = at(-0.25), b = at(0.3), c = at(0.68), e = at(1);
  const f = S(r * 0.5, cap(...a, ...b, r * 0.8, r), cap(...b, ...c, r, r * 0.55), cap(...c, ...e, r * 0.55, r * 0.06));
  const m = at(0.4);
  return near(f, ...m, len * 0.85 + r, r);
};

// ---- ruido (para manchas, rayas irregulares y pinceladas) ----
const hash = (x, y, z, s) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y, z, s = 0) => {
  const X = floor(x), Y = floor(y), Z = floor(z), u = x - X, v = y - Y, w = z - Z;
  const f = (t) => t * t * (3 - 2 * t), a = f(u), b = f(v), c = f(w);
  let r = 0;
  for (let i = 0; i < 8; i++) { const dx = i & 1, dy = (i >> 1) & 1, dz = i >> 2; r += hash(X + dx, Y + dy, Z + dz, s) * (dx ? a : 1 - a) * (dy ? b : 1 - b) * (dz ? c : 1 - c); }
  return r;
};
export const fbm = (x, y, z, s = 0, o = 3) => { let a = 0.5, r = 0, t = 0; for (let i = 0; i < o; i++) { r += a * noise(x, y, z, s + i); t += a; a *= 0.5; x *= 2.03; y *= 2.03; z *= 2.03; } return r / t; };
export const rng = (seed) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

// ---- de campo a malla (surface nets) ----
export function netize(f, min, max, h) {
  const nx = Math.ceil((max[0] - min[0]) / h) + 1, ny = Math.ceil((max[1] - min[1]) / h) + 1, nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const V = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  const B = 4, R = B * h * 0.87 * 1.9;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = f(min[0] + (i + 1.5) * h, min[1] + (j + 1.5) * h, min[2] + (k + 1.5) * h);
    const far = ab(d) > R;
    for (let c = k; c < mn(k + B, nz); c++) for (let b = j; b < mn(j + B, ny); b++) for (let a = i; a < mn(i + B, nx); a++) V[id(a, b, c)] = far ? d : f(min[0] + a * h, min[1] + b * h, min[2] + c * h);
  }
  const map = new Int32Array(V.length).fill(-1), pos = [], idx = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const co = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0;
    for (let q = 0; q < 8; q++) { co[q] = V[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (co[q] < 0) m |= 1 << q; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) {
      if ((co[a] < 0) === (co[b] < 0)) continue;
      const t = co[a] / (co[a] - co[b]);
      sx += mix(a & 1, b & 1, t); sy += mix((a >> 1) & 1, (b >> 1) & 1, t); sz += mix(a >> 2, b >> 2, t); n++;
    }
    map[id(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + sx / n) * h, min[1] + (j + sy / n) * h, min[2] + (k + sz / n) * h);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = V[id(i, j, k)] < 0;
    if (s !== V[id(i + 1, j, k)] < 0) quad(map[id(i, j - 1, k - 1)], map[id(i, j, k - 1)], map[id(i, j, k)], map[id(i, j - 1, k)], !s);
    if (s !== V[id(i, j + 1, k)] < 0) quad(map[id(i - 1, j, k - 1)], map[id(i, j, k - 1)], map[id(i, j, k)], map[id(i - 1, j, k)], s);
    if (s !== V[id(i, j, k + 1)] < 0) quad(map[id(i - 1, j - 1, k)], map[id(i, j - 1, k)], map[id(i, j, k)], map[id(i - 1, j, k)], !s);
  }
  const P = new Float32Array(pos), N = new Float32Array(P.length), e = h * 0.6;
  const g = (x, y, z) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = H(a, b, c) || 1; return [a / l, b / l, c / l]; };
  for (let v = 0; v < P.length; v += 3) {
    let x = P[v], y = P[v + 1], z = P[v + 2], n = g(x, y, z);
    for (let q = 0; q < 2; q++) { const d = clamp(f(x, y, z), -h, h) * 0.8; x -= n[0] * d; y -= n[1] * d; z -= n[2] * d; }
    n = g(x, y, z); P[v] = x; P[v + 1] = y; P[v + 2] = z; N[v] = n[0]; N[v + 1] = n[1]; N[v + 2] = n[2];
  }
  return { P, N, I: new Uint32Array(idx) };
}
