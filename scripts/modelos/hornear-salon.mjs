// Construye el salón y le hornea la luz: lámpara del techo, luna por las ventanas, velas y lámpara de pie (base),
// y por separado chimenea, lucecitas del árbol y tele, para poder animarlas y cambiarles el color en la web.
// Uso: node --experimental-strip-types --no-warnings scripts/modelos/hornear-salon.mjs
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import path from "node:path";
const PI = Math.PI, CH = 6; // canales de luz: base RGB, fuego, árbol, tele
const around = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];

// ---------- luces ----------
function lights(FL) {
  const S = [], add = (g, c, x, y, z, w, n = null, skip = 0.02) => S.push({ g, c, x, y, z, w, n, skip });
  const KEY = [1, 0.8, 0.58], SKY = [0.34, 0.5, 1.0], LAMP = [1, 0.66, 0.34];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; add(0, KEY, Math.cos(a) * 2.6, 5.35, Math.sin(a) * 2.6, 0.8); }
  for (const a of [-0.8, 0.8]) for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const [cx, cz] = around(a, 7.8), u = (i - 1) * 0.62, v = (j - 1.5) * 0.62; add(0, SKY, cx + Math.cos(a) * u, 2.55 + v, cz + Math.sin(a) * u, (0.62 * 5.1) / PI / 12, [-Math.sin(a), 0, Math.cos(a)]); }
  { const [x, z] = around(-2.02, 7.1); for (const y of [1.72, 1.9]) add(0, LAMP, x, y, z, 0.42, "lamp", 0.4); }
  for (const [x, y, z] of FL) add(0, [1, 0.62, 0.26], x, y, z, 0.016, "vela");
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) add(3, null, (i - 1.5) * 0.24, 0.32 + j * 0.22, -6.42 + j * 0.02, (15 * 0.6) / PI / 12, [0, -0.1, 0.99]);
  for (let i = 0; i < 30; i++) { const h = (i + 0.5) / 30, k = 1 - Math.sqrt(1 - h * 0.94), a = i * 2.39996, y = 0.55 + k * 2.75, r = 1.5 * (1 - (y - 0.45) / 3.15) + 0.12; add(4, null, Math.cos(a) * r, y, Math.sin(a) * r, (0.34 * 12) / PI / 30, [Math.cos(a) * 0.93, 0.36, Math.sin(a) * 0.93]); }
  { const a = 1.45, [cx, cz] = around(a, 7.24); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) add(5, null, cx + Math.cos(a) * (i - 1.5) * 0.46, 1.1 + j * 0.5, cz + Math.sin(a) * (i - 1.5) * 0.46, (1.7 * 2) / PI / 8, [-Math.sin(a), 0, Math.cos(a)]); }
  return S;
}
const MOON = new THREE.Vector3(0.1, 0.74, -1).normalize(), MOONC = [0.62, 0.82, 1.25];

if (!isMainThread) {
  // ---------- obreros ----------
  const D = workerData, g = new THREE.BufferGeometry(), idx = new Uint32Array(D.I);
  g.setAttribute("position", new THREE.BufferAttribute(D.P, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const bvh = new MeshBVH(g, { maxLeafTris: 6, strategy: 2 }), ray = new THREE.Ray();
  const cast = (x, y, z, dx, dy, dz, far) => { ray.origin.set(x, y, z); ray.direction.set(dx, dy, dz); return bvh.raycastFirst(ray, THREE.DoubleSide, 0, far); };
  const L = D.FL ? lights(D.FL) : [], WIN = [-0.8, 0.8].map((a) => { const [x, z] = around(a, 7.86); return { x, y: 2.55, z, nx: -Math.sin(a), nz: Math.cos(a), tx: Math.cos(a), tz: Math.sin(a) }; });
  const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const dirs = (n) => Array.from({ length: n }, (_, i) => { const u = (i + 0.5) / n, v = hal(i + 1, 2), r = Math.sqrt(u), t = v * PI * 2; return [r * Math.cos(t), r * Math.sin(t), Math.sqrt(1 - u)]; });
  function direct(px, py, pz, nx, ny, nz, out, o) {
    const x = px + nx * 0.005, y = py + ny * 0.005, z = pz + nz * 0.005;
    for (const l of L) {
      const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2), c = (nx * dx + ny * dy + nz * dz) / d;
      if (l.n === "vela") { if (d < 1.6) { const e = (l.w * (c * 0.7 + 0.3)) / (d2 + 0.012); if (e > 0) for (let k = 0; k < 3; k++) out[o + k] += e * l.c[k]; } continue; }
      if (c <= 0) continue;
      let e = (l.w * c) / Math.max(d2, 0.02);
      if (l.n === "lamp") { const u = Math.abs(dy) / d; e *= 0.35 + 1.5 * Math.max(0, Math.min(1, (u - 0.55) / 0.3)); } else if (l.n) e *= Math.max(0, -(l.n[0] * dx + l.n[1] * dy + l.n[2] * dz) / d);
      if (e < 3e-4) continue;
      if (cast(x, y, z, dx / d, dy / d, dz / d, Math.max(0.001, d - l.skip))) continue;
      if (l.g === 0) for (let k = 0; k < 3; k++) out[o + k] += e * l.c[k]; else out[o + l.g] += e;
    }
    const cm = nx * MOON.x + ny * MOON.y + nz * MOON.z;
    if (cm > 0) for (const w of WIN) {
      const den = MOON.x * w.nx + MOON.z * w.nz, t = ((w.x - x) * w.nx + (w.z - z) * w.nz) / den; if (!(t > 0)) continue;
      const qx = x + MOON.x * t - w.x, qy = y + MOON.y * t - w.y, qz = z + MOON.z * t - w.z, u = qx * w.tx + qz * w.tz; if (Math.abs(u) > 1.0 || Math.abs(qy) > 1.27) continue;
      if (cast(x, y, z, MOON.x, MOON.y, MOON.z, t + 0.06)) continue;
      for (let k = 0; k < 3; k++) out[o + k] += cm * MOONC[k];
    }
  }
  const nT = new THREE.Vector3(), nB = new THREE.Vector3(), nN = new THREE.Vector3();
  function gather(px, py, pz, nx, ny, nz, R, src, out, o) {
    nN.set(nx, ny, nz); if (Math.abs(ny) > 0.9) nT.set(1, 0, 0); else nT.set(0, 1, 0); nB.crossVectors(nN, nT).normalize(); nT.crossVectors(nB, nN);
    const x = px + nx * 0.006, y = py + ny * 0.006, z = pz + nz * 0.006, k0 = 1 / R.length;
    for (const [a, b, c] of R) {
      const h = cast(x, y, z, nT.x * a + nB.x * b + nx * c, nT.y * a + nB.y * b + ny * c, nT.z * a + nB.z * b + nz * c, 25); if (!h) continue;
      const f = h.faceIndex * 3;
      for (let q = 0; q < 3; q++) { const v = idx[f + q], w = k0 / 3; for (let k = 0; k < 3; k++) out[o + k] += w * D.A[v * 3 + k] * (src[v * CH + k] + D.EM[v] * (k === 0 ? 1 : k === 1 ? 0.62 : 0.3)); const al = D.A[v * 3] * 0.5 + D.A[v * 3 + 1] * 0.4 + D.A[v * 3 + 2] * 0.1; for (let k = 3; k < 6; k++) out[o + k] += w * al * src[v * CH + k]; }
    }
  }
  const R1 = dirs(D.rays ?? 96), R2 = dirs(D.rays2 ?? 72);
  const jobs = {
    vis(t) { // ¿se ve este triángulo desde alguna posición posible de la cámara?
      const i = D.I0[t * 3], j = D.I0[t * 3 + 1], k = D.I0[t * 3 + 2], P = D.P, a = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], b = [P[j * 3], P[j * 3 + 1], P[j * 3 + 2]], c = [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return; nx /= l; ny /= l; nz /= l;
      const m = [0, 1, 2].map((q) => (a[q] + b[q] + c[q]) / 3), pl = D.plane[D.piece[t]], pts = l < 0.0006 ? [m] : [m, ...[a, b, c].map((v) => v.map((q, w) => q * 0.86 + m[w] * 0.14))];
      for (let e = 0; e < D.cams.length; e += 3) {
        const cx = D.cams[e], cy = D.cams[e + 1], cz = D.cams[e + 2];
        if (pl ? cx * pl[0] + cz * pl[1] > pl[2] : (cx - m[0]) * m[0] + (cz - m[2]) * m[2] > 0) continue; // ese mueble se desvanece visto desde detrás
        for (const p of pts) { const dx = cx - p[0], dy = cy - p[1], dz = cz - p[2], d = Math.hypot(dx, dy, dz); if (nx * dx + ny * dy + nz * dz < 0.01 * d) break; if (!cast(p[0] + nx * 0.002, p[1] + ny * 0.002, p[2] + nz * 0.002, dx / d, dy / d, dz / d, d)) { D.out[t] = 1; return; } }
      }
    },
    direct(v) { direct(D.P[v * 3], D.P[v * 3 + 1], D.P[v * 3 + 2], D.N[v * 3], D.N[v * 3 + 1], D.N[v * 3 + 2], D.E0, v * CH); },
    bounce1(v) { gather(D.P[v * 3], D.P[v * 3 + 1], D.P[v * 3 + 2], D.N[v * 3], D.N[v * 3 + 1], D.N[v * 3 + 2], R1, D.E0, D.E1, v * CH); },
    sum(v) { for (let k = 0; k < CH; k++) D.E2[v * CH + k] = D.E0[v * CH + k] + D.E1[v * CH + k] * 1.45; }, // 1.45 ≈ los rebotes siguientes
    floor(t) { const n = D.FN, i = t % n, j = Math.floor(t / n), x0 = ((i + 0.5) / n - 0.5) * 16.2, z0 = ((j + 0.5) / n - 0.5) * 16.2, r = Math.hypot(x0, z0), q = Math.min(1, 7.95 / r), x = x0 * q, z = z0 * q; if (r > 8.4) return; const y = r < 3.72 ? 0.032 : 0.004; direct(x, y, z, 0, 1, 0, D.FE, t * CH); gather(x, y, z, 0, 1, 0, R2, D.E2, D.FE, t * CH); },
    wall(t) { const n = D.WW, i = t % n, j = Math.floor(t / n), a = ((i + 0.5) / n) * PI * 2, y = ((j + 0.5) / D.WH) * 6, x = Math.sin(a) * 7.985, z = -Math.cos(a) * 7.985; direct(x, y, z, -Math.sin(a), 0, Math.cos(a), D.WE, t * CH); gather(x, y, z, -Math.sin(a), 0, Math.cos(a), R2, D.E2, D.WE, t * CH); },
  };
  parentPort.on("message", ({ job, n, chunk }) => { for (;;) { const s = Atomics.add(D.next, 0, chunk); if (s >= n) break; for (let i = s; i < Math.min(n, s + chunk); i++) jobs[job](i); } parentPort.postMessage("ok"); });
  parentPort.postMessage("listo");
} else {
  // ---------- jefe de obra ----------
  const { Part, glb, rgb } = await import("./taller.mjs"), { PIECES } = await import("./salon-piezas.mjs"), { FLAMES } = await import("./decoracion.mjs"), { MeshoptSimplifier } = await import("meshoptimizer"), sharp = (await import("sharp")).default, { writeFileSync, mkdirSync } = await import("node:fs"), { gzipSync } = await import("node:zlib");
  await MeshoptSimplifier.ready;
  const fast = process.argv.includes("rapido"), here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, "../../public/models"); mkdirSync(out, { recursive: true });
  const t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);
  const share = (T, n) => new T(new SharedArrayBuffer(n * T.BYTES_PER_ELEMENT)), copy = (T, a) => { const b = share(T, a.length); b.set(a); return b; };
  async function crew(data, n = 10) {
    const next = new Int32Array(new SharedArrayBuffer(4)), ws = await Promise.all(Array.from({ length: n }, () => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { ...data, next }, execArgv: ["--no-warnings"] }); w.once("message", () => ok(w)); w.once("error", no); })));
    return { run: (job, count, chunk = 256) => { Atomics.store(next, 0, 0); return Promise.all(ws.map((w) => new Promise((ok, no) => { w.once("message", ok); w.once("error", no); w.postMessage({ job, n: count, chunk }); }))); }, end: () => Promise.all(ws.map((w) => w.terminate())) };
  }
  // plano a partir del cual cada mueble se desvanece (la cámara está detrás de él)
  const META = { fireplace: [0, 6.6], windowL: [-0.8, 7.3], windowR: [0.8, 7.3], sofa: [-1.5, 6.0], coffeeTable: [-1.5, 4.6], tv: [1.45, 6.9], kitchen: [2.45, 6.5], clock: [-0.44, 7.2], bookshelf: [-2.62, 7.2], door: [3.2, 7.3], lamp: [-2.02, 6.7], teddy: "siempre", nutcracker: "siempre", basketAndPots: "siempre", track: "siempre" };
  const parts = Object.entries(PIECES).map(([k, f]) => { const p = new Part(k); f(p); return p; });
  log("piezas", parts.reduce((a, p) => a + p.tris, 0), "triángulos");
  // 1. soldar vértices iguales
  for (const q of parts) {
    const map = new Map(), P = [], N = [], C = [], M = [], re = new Uint32Array(q.p.length / 3);
    for (let v = 0; v < re.length; v++) {
      const k = `${Math.round(q.p[v * 3] * 5e3)},${Math.round(q.p[v * 3 + 1] * 5e3)},${Math.round(q.p[v * 3 + 2] * 5e3)},${Math.round(q.n[v * 3] * 24)},${Math.round(q.n[v * 3 + 1] * 24)},${Math.round(q.n[v * 3 + 2] * 24)},${Math.round(q.c[v * 3] / 6)},${Math.round(q.c[v * 3 + 1] / 6)},${Math.round(q.c[v * 3 + 2] / 6)},${Math.round(q.m[v * 4 + 2] * 20)}`;
      let i = map.get(k); if (i === undefined) { i = map.size; map.set(k, i); for (let d = 0; d < 3; d++) { P.push(q.p[v * 3 + d]); N.push(q.n[v * 3 + d]); C.push(q.c[v * 3 + d]); } for (let d = 0; d < 4; d++) M.push(q.m[v * 4 + d]); } re[v] = i;
    }
    const I = []; for (let t = 0; t < q.i.length; t += 3) { const a = re[q.i[t]], b = re[q.i[t + 1]], c = re[q.i[t + 2]]; if (a !== b && b !== c && a !== c) I.push(a, b, c); }
    Object.assign(q, { p: P, n: N, c: C, m: M, i: I });
  }
  log("soldado", parts.reduce((a, p) => a + p.tris, 0), "tri", parts.reduce((a, p) => a + p.p.length / 3, 0), "v");
  const soup = (list) => { let nv = 0, ni = 0; for (const q of list) { q.base = nv; nv += q.p.length / 3; ni += q.i.length; } const P = share(Float32Array, nv * 3), N = share(Float32Array, nv * 3), I = share(Uint32Array, ni); let a = 0, b = 0; for (const q of list) { P.set(q.p, a); N.set(q.n, a); for (const k of q.i) I[b++] = k + q.base; a += q.p.length; } return { P, N, I, nv, nt: ni / 3 }; };
  // 2. quitar lo que nunca se ve
  {
    const cams = []; for (let i = 0; i < 28; i++) for (const el of [0.22, 0.33, 0.42, 0.47]) for (const d of [4.4, 10.2, 15.5]) { const a = (i / 28) * PI * 2, s = Math.sin(el * PI) * d; cams.push(Math.sin(a) * s, 2.05 + Math.cos(el * PI) * d, Math.cos(a) * s); }
    const S = soup(parts), piece = share(Uint8Array, S.nt); let t = 0; parts.forEach((q, i) => { for (let k = 0; k < q.tris; k++) piece[t++] = i; });
    const plane = parts.map((q) => (META[q.name] === "siempre" ? [0, 0, 1e9] : META[q.name] ? [...around(META[q.name][0], 1), META[q.name][1]] : null)), keep = share(Uint8Array, S.nt), W = await crew({ P: S.P, I: S.I, I0: S.I, piece, plane, cams, out: keep });
    await W.run("vis", S.nt, 200); await W.end(); t = 0; for (const q of parts) { const I = []; for (let k = 0; k < q.i.length; k += 3) if (keep[t++]) I.push(q.i[k], q.i[k + 1], q.i[k + 2]); q.i = I; }
    log("visible", parts.map((q) => `${q.name} ${q.tris}`).join(", "));
  }
  // 3. simplificar lo que no cambia la silueta, y compactar
  const compact = (q) => { const re = new Map(), P = [], N = [], C = [], M = [], I = []; for (const v of q.i) { let k = re.get(v); if (k === undefined) { k = re.size; re.set(v, k); for (let d = 0; d < 3; d++) { P.push(q.p[v * 3 + d]); N.push(q.n[v * 3 + d]); C.push(q.c[v * 3 + d]); } for (let d = 0; d < 4; d++) M.push(q.m[v * 4 + d]); } I.push(k); } Object.assign(q, { p: P, n: N, c: C, m: M, i: I }); };
  for (const q of parts) {
    compact(q); const nv = q.p.length / 3, A = new Float32Array(nv * 7); for (let v = 0; v < nv; v++) A.set([q.n[v * 3], q.n[v * 3 + 1], q.n[v * 3 + 2], q.c[v * 3] / 255, q.c[v * 3 + 1] / 255, q.c[v * 3 + 2] / 255, q.m[v * 4 + 2]], v * 7);
    const [I] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(q.i), new Float32Array(q.p), 3, A, 7, [0.012, 0.012, 0.012, 0.03, 0.03, 0.03, 0.03], null, Math.round(q.i.length * 0.42 / 3) * 3, 0.0045, ["ErrorAbsolute"]);
    q.i = Array.from(I); compact(q);
  }
  log("simplificado", parts.map((q) => `${q.name} ${q.tris}`).join(", "), "=", parts.reduce((a, p) => a + p.tris, 0));
  // 4. partir los triángulos grandes para que la luz tenga detalle
  for (const q of parts) for (let pass = 0; pass < 6; pass++) {
    const max = q.name === "walls" || q.name === "bunting" ? 0.6 : 0.36, mid = new Map(), len = (a, b) => Math.hypot(q.p[a * 3] - q.p[b * 3], q.p[a * 3 + 1] - q.p[b * 3 + 1], q.p[a * 3 + 2] - q.p[b * 3 + 2]); let split = 0;
    const m = (a, b) => { if (len(a, b) <= max) return -1; const k = a < b ? a * 1e6 + b : b * 1e6 + a; let v = mid.get(k); if (v === undefined) { v = q.p.length / 3; mid.set(k, v); const n = [0, 1, 2].map((d) => q.n[a * 3 + d] + q.n[b * 3 + d]), l = Math.hypot(...n) || 1; for (let d = 0; d < 3; d++) { q.p.push((q.p[a * 3 + d] + q.p[b * 3 + d]) / 2); q.n.push(n[d] / l); q.c.push((q.c[a * 3 + d] + q.c[b * 3 + d]) / 2); } for (let d = 0; d < 4; d++) q.m.push((q.m[a * 4 + d] + q.m[b * 4 + d]) / 2); split++; } return v; };
    const J = []; for (let t = 0; t < q.i.length; t += 3) { const [a, b, c] = [q.i[t], q.i[t + 1], q.i[t + 2]], x = m(a, b), y = m(b, c), z = m(c, a), n = (x >= 0) + (y >= 0) + (z >= 0); if (!n) J.push(a, b, c); else if (n === 3) J.push(a, x, z, x, b, y, z, y, c, x, y, z); else if (n === 1) { if (x >= 0) J.push(a, x, c, x, b, c); else if (y >= 0) J.push(b, y, a, y, c, a); else J.push(c, z, b, z, a, b); } else { if (x < 0) J.push(c, z, y, z, a, b, z, b, y); else if (y < 0) J.push(a, x, z, x, b, c, x, c, z); else J.push(b, y, x, y, c, a, y, a, x); } }
    q.i = J; if (!split) break;
  }
  log("listo para hornear", parts.reduce((a, p) => a + p.tris, 0), "tri", parts.reduce((a, p) => a + p.p.length / 3, 0), "v");
  // 5. paredes, suelo, techo y árbol de mentira para los rebotes
  const lin = (c) => rgb(c).map((v) => Math.pow(v / 255, 2.2)), shell = [];
  const grid = (name, nu, nv, f, col) => { const q = { name, p: [], n: [], c: [], m: [], i: [], a: [] }; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const r = f(i / nu, j / nv); q.p.push(...r.p); q.n.push(...r.n); q.a.push(...col(...r.p)); q.m.push(0, 0, 0, 0); if (i < nu && j < nv) { const k = i * (nv + 1) + j; q.i.push(k, k + 1, k + nv + 1, k + 1, k + nv + 2, k + nv + 1); } } shell.push(q); };
  grid("suelo", 30, 96, (u, v) => { const r = 0.05 + u * 7.95, a = v * PI * 2; return { p: [Math.sin(a) * r, r < 3.72 ? 0.025 : 0, -Math.cos(a) * r], n: [0, 1, 0] }; }, (x, y, z) => lin(Math.hypot(x, z) < 3.72 ? "#a8203a" : "#9a6238"));
  grid("pared", 180, 22, (u, v) => { const a = u * PI * 2; return { p: [Math.sin(a) * 8, v * 6, -Math.cos(a) * 8], n: [-Math.sin(a), 0, Math.cos(a)] }; }, (x, y, z) => { const a = Math.atan2(x, -z); return Math.abs(Math.abs(a) - 0.8) < 0.13 && Math.abs(y - 2.55) < 1.3 ? [0.01, 0.012, 0.02] : lin(y < 1.3 ? "#efe0c4" : "#2c6348"); });
  grid("techo", 12, 48, (u, v) => { const r = 0.05 + u * 7.95, a = v * PI * 2; return { p: [Math.sin(a) * r, 6, -Math.cos(a) * r], n: [0, -1, 0] }; }, () => lin("#f3e4c8"));
  grid("arbol", 14, 24, (u, v) => { const a = v * PI * 2, y = 0.45 + u * 3.05, r = Math.max(0.03, 1.46 * (1 - u)); return { p: [Math.sin(a) * r, y, -Math.cos(a) * r], n: [Math.sin(a) * 0.9, 0.42, -Math.cos(a) * 0.9] }; }, () => lin("#1d5a37"));
  const all = [...parts, ...shell], S = soup(all), A = share(Float32Array, S.nv * 3), EM = share(Float32Array, S.nv);
  for (const q of all) for (let v = 0; v < q.p.length / 3; v++) { const k = q.base + v; if (q.a) A.set(q.a.slice(v * 3, v * 3 + 3), k * 3); else for (let d = 0; d < 3; d++) A[k * 3 + d] = Math.min(0.85, Math.pow(q.c[v * 3 + d] / 255, 2.2)); EM[k] = q.m[v * 4 + 2] * 2.2; }
  const FN = fast ? 320 : 896, WW = fast ? 768 : 2048, WH = fast ? 96 : 256, E0 = share(Float32Array, S.nv * CH), E1 = share(Float32Array, S.nv * CH), E2 = share(Float32Array, S.nv * CH), FE = share(Float32Array, FN * FN * CH), WE = share(Float32Array, WW * WH * CH);
  const W = await crew({ ...S, A, EM, E0, E1, E2, FE, WE, FN, WW, WH, FL: FLAMES, rays: fast ? 48 : 110, rays2: fast ? 32 : 80 });
  await W.run("direct", S.nv); log("luz directa"); await W.run("bounce1", S.nv); await W.run("sum", S.nv, 4096); log("rebotes"); await W.run("floor", FN * FN, 512); log("suelo"); await W.run("wall", WW * WH, 512); log("paredes"); await W.end();
  // 6. guardar: 0..MAX en 8 bits con curva (más precisión en lo oscuro)
  const MAX = 3, enc = (e) => Math.round(Math.pow(Math.min(1, Math.max(0, e) / MAX), 1 / 2.2) * 255);
  const save = async (E, w, h, name, wrap) => {
    for (const [suf, ch] of [["a", [0, 1, 2]], ["b", [3, 4, 5]]]) {
      const B = Buffer.alloc(w * h * 3); // desenfoque pequeño contra el ruido
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) { let s = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = wrap ? (x + dx + w) % w : x + dx; if (yy < 0 || yy >= h || xx < 0 || xx >= w) continue; const g = dx && dy ? 1 : dx || dy ? 2 : 4; s += g * E[(yy * w + xx) * CH + ch[k]]; n += g; } B[(y * w + x) * 3 + k] = enc(s / n); }
      const f = path.join(out, `${name}-${suf}.webp`), r = await sharp(B, { raw: { width: w, height: h, channels: 3 } }).webp({ quality: suf === "a" ? 88 : 80, smartSubsample: true }).toFile(f); log(name, suf, (r.size / 1024).toFixed(0), "KB");
    }
  };
  await save(FE, FN, FN, "salon-suelo", false); await save(WE, WW, WH, "salon-pared", true);
  for (const q of parts) { const n = q.p.length / 3; q.pivot = [0, 0, 0]; q.l1 = new Uint8Array(n * 4); q.l2 = new Uint8Array(n * 4); for (let v = 0; v < n; v++) { const k = (q.base + v) * CH; for (let d = 0; d < 4; d++) q.l1[v * 4 + d] = enc(E2[k + d]); q.l2[v * 4] = enc(E2[k + 4]); q.l2[v * 4 + 1] = enc(E2[k + 5]); } }
  const b = glb(parts, ["l1", "l2"], (q) => ({ plane: META[q.name] ?? null, ...(q.name === "walls" ? { velas: FLAMES.map((v) => v.map((x) => +x.toFixed(3))) } : {}) })); writeFileSync(path.join(out, "salon.glb"), b);
  log("salon.glb", (b.length / 1024).toFixed(0), "KB,", (gzipSync(b).length / 1024).toFixed(0), "KB comprimido"); process.exit(0);
}
