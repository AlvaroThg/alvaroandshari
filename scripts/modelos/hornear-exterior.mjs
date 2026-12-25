// Construye un escenario al aire libre (bosque o ciudad) y le hornea la luz: sol o luna con sombras, cielo, farolas y un rebote.
// Uso: node --experimental-strip-types --no-warnings scripts/modelos/hornear-exterior.mjs <bosque|ciudad> [rapido]
import * as THREE from "three";
import { MeshBVH } from "three-mesh-bvh";
import { Worker, isMainThread, workerData, parentPort } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { LUZ, groundN } from "./luz-exterior.mjs";
const PI = Math.PI, MAX = 3;

if (!isMainThread) {
  const D = workerData, L = LUZ[D.scene], g = new THREE.BufferGeometry(), idx = new Uint32Array(D.I);
  g.setAttribute("position", new THREE.BufferAttribute(D.P, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  const bvh = new MeshBVH(g, { maxLeafTris: 6, strategy: 2 }), ray = new THREE.Ray();
  const cast = (x, y, z, dx, dy, dz, far) => { ray.origin.set(x, y, z); ray.direction.set(dx, dy, dz); return bvh.raycastFirst(ray, THREE.DoubleSide, 0, far); };
  const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const dirs = (n) => Array.from({ length: n }, (_, i) => { const u = (i + 0.5) / n, r = Math.sqrt(u), t = hal(i + 1, 2) * PI * 2; return [r * Math.cos(t), r * Math.sin(t), Math.sqrt(1 - u)]; });
  // el sol es un disco pequeño: sombras nítidas al pie y suaves a lo lejos
  const S = L.sun, sT = new THREE.Vector3(), sB = new THREE.Vector3(), sN = new THREE.Vector3(...S.dir); sT.crossVectors(sN, new THREE.Vector3(0, 1, 0)).normalize(); sB.crossVectors(sN, sT);
  const NS = D.suns, SD = Array.from({ length: NS }, (_, i) => { const r = Math.sqrt((i + 0.5) / NS) * S.size, t = i * 2.4; return new THREE.Vector3().copy(sN).addScaledVector(sT, Math.cos(t) * r).addScaledVector(sB, Math.sin(t) * r).normalize(); });
  function direct(px, py, pz, nx, ny, nz, out, o) {
    const x = px + nx * 0.012, y = py + ny * 0.012, z = pz + nz * 0.012; let k = 0;
    for (const d of SD) { const c = nx * d.x + ny * d.y + nz * d.z; if (c > 0 && !cast(x, y, z, d.x, d.y, d.z, 90)) k += c; }
    k /= NS; for (let q = 0; q < 3; q++) out[o + q] += k * S.color[q];
    for (const l of D.lamps) { // [x, y, z, potencia, r, g, b, alcance, nx, ny, nz]
      const dx = l[0] - x, dy = l[1] - y, dz = l[2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l[7] * l[7]) continue;
      const d = Math.sqrt(d2), c = (nx * dx + ny * dy + nz * dz) / d; if (c <= 0) continue; let e = (l[3] * c) / Math.max(d2, 0.06); const f = 1 - d / l[7]; e *= f * f * (3 - 2 * f);
      if (l[8] !== undefined) e *= Math.max(0, -(l[8] * dx + l[9] * dy + l[10] * dz) / d); if (e < 0.002) continue;
      if (cast(x, y, z, dx / d, dy / d, dz / d, Math.max(0.001, d - 0.3))) continue; for (let q = 0; q < 3; q++) out[o + q] += e * l[4 + q];
    }
  }
  const nT = new THREE.Vector3(), nB = new THREE.Vector3(), nN = new THREE.Vector3();
  function gather(px, py, pz, nx, ny, nz, R, out, o) {
    nN.set(nx, ny, nz); if (Math.abs(ny) > 0.9) nT.set(1, 0, 0); else nT.set(0, 1, 0); nB.crossVectors(nN, nT).normalize(); nT.crossVectors(nB, nN);
    const x = px + nx * 0.014, y = py + ny * 0.014, z = pz + nz * 0.014, k0 = 1 / R.length;
    for (const [a, b, c] of R) {
      const dx = nT.x * a + nB.x * b + nx * c, dy = nT.y * a + nB.y * b + ny * c, dz = nT.z * a + nB.z * b + nz * c, h = cast(x, y, z, dx, dy, dz, 40);
      if (!h) { const s = L.sky(dx, Math.max(0.02, dy), dz), m = dy < 0 ? 0.75 : 1; for (let q = 0; q < 3; q++) out[o + q] += k0 * s[q] * m; continue; }
      const f = h.faceIndex * 3; for (let q = 0; q < 3; q++) { const v = idx[f + q]; for (let e = 0; e < 3; e++) out[o + e] += (k0 / 3) * D.A[v * 3 + e] * (D.E0[v * 3 + e] + L.amb[e] + D.EM[v]); }
    }
  }
  const R1 = dirs(D.rays), R2 = dirs(D.rays2);
  const jobs = {
    vis(t) { // ¿se ve desde alguna posición posible de la cámara?
      const i = D.I0[t * 3], j = D.I0[t * 3 + 1], k = D.I0[t * 3 + 2], P = D.P, a = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], b = [P[j * 3], P[j * 3 + 1], P[j * 3 + 2]], c = [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]];
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return; nx /= l; ny /= l; nz /= l;
      const m = [0, 1, 2].map((q) => (a[q] + b[q] + c[q]) / 3), pl = D.plane[D.piece[t]], pts = l < 0.002 ? [m] : [m, ...[a, b, c].map((v) => v.map((q, w) => q * 0.86 + m[w] * 0.14))];
      for (let e = 0; e < D.cams.length; e += 3) { const cx = D.cams[e], cy = D.cams[e + 1], cz = D.cams[e + 2]; if (cx * pl[0] + cz * pl[1] > pl[2]) continue; for (const p of pts) { const dx = cx - p[0], dy = cy - p[1], dz = cz - p[2], d = Math.hypot(dx, dy, dz); if (nx * dx + ny * dy + nz * dz < 0.004 * d) break; if (!cast(p[0] + nx * 0.004, p[1] + ny * 0.004, p[2] + nz * 0.004, dx / d, dy / d, dz / d, d)) { D.out[t] = 1; return; } } }
    },
    direct(v) { direct(D.P[v * 3], D.P[v * 3 + 1], D.P[v * 3 + 2], D.N[v * 3], D.N[v * 3 + 1], D.N[v * 3 + 2], D.E0, v * 3); },
    bounce(v) { const o = v * 3; gather(D.P[o], D.P[o + 1], D.P[o + 2], D.N[o], D.N[o + 1], D.N[o + 2], R1, D.E1, o); for (let q = 0; q < 3; q++) D.E1[o + q] += D.E0[o + q]; },
    floor(t) { const n = D.FN, i = t % n, j = Math.floor(t / n), x = ((i + 0.5) / n - 0.5) * 2 * L.R, z = ((j + 0.5) / n - 0.5) * 2 * L.R; if (Math.hypot(x, z) > L.R * 1.42) return; const y = L.ground(x, z) + 0.004, N = groundN(L, x, z, (L.R * 2) / n * 0.8); direct(x, y, z, ...N, D.FE, t * 3); gather(x, y, z, ...N, R2, D.FE, t * 3); },
    paint(t) { const n = D.PN, x = (((t % n) + 0.5) / n - 0.5) * 2 * L.R, z = ((Math.floor(t / n) + 0.5) / n - 0.5) * 2 * L.R, c = L.paint(x, z); for (let q = 0; q < 3; q++) D.PC[t * 3 + q] = Math.max(0, Math.min(255, Math.round(c[q]))); },
  };
  parentPort.on("message", ({ job, n, chunk }) => { for (;;) { const s = Atomics.add(D.next, 0, chunk); if (s >= n) break; for (let i = s; i < Math.min(n, s + chunk); i++) jobs[job](i); } parentPort.postMessage("ok"); });
  parentPort.postMessage("listo");
} else {
  const scene = process.argv[2], fast = process.argv.includes("rapido"), L = LUZ[scene]; if (!L) { console.error("Escenario: bosque o ciudad"); process.exit(1); }
  const { Part, glb, lighten } = await import("./taller.mjs"), S0 = await import(`./${scene}-piezas.mjs`), sharp = (await import("sharp")).default, { writeFileSync } = await import("node:fs"), { gzipSync } = await import("node:zlib"), { MeshoptSimplifier } = await import("meshoptimizer"); await MeshoptSimplifier.ready;
  const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, "../../public/models"), t0 = Date.now(), log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);
  const share = (T, n) => new T(new SharedArrayBuffer(n * T.BYTES_PER_ELEMENT)), around = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];
  async function crew(data, n = 10) { const next = new Int32Array(new SharedArrayBuffer(4)), ws = await Promise.all(Array.from({ length: n }, () => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { ...data, scene, next }, execArgv: ["--no-warnings"] }); w.once("message", () => ok(w)); w.once("error", no); }))); return { run: (job, count, chunk = 256) => { Atomics.store(next, 0, 0); return Promise.all(ws.map((w) => new Promise((ok, no) => { w.once("message", ok); w.once("error", no); w.postMessage({ job, n: count, chunk }); }))); }, end: () => Promise.all(ws.map((w) => w.terminate())) }; }
  const parts = Object.entries(S0.PIECES).map(([k, f]) => { const p = new Part(k); f(p); p.meta = S0.META[k] ?? "siempre"; return p; }), lamps = S0.LIGHTS ?? [];
  // árboles y objetos repetidos: se hornean una sola vez y se colocan muchas veces
  const inst = Object.entries(S0.INSTANCES ?? {}).map(([k, o], i) => { const p = new Part(k); o.build(p); lighten(p, o.tris, o.err ?? 0.1, 0.5); p.inst = o.at; p.far = [400 + i * 60, 0]; return p; });
  log("piezas", parts.map((p) => `${p.name} ${p.tris}`).join(", "), "| repetidos", inst.map((p) => `${p.name} ${p.tris}×${p.inst.length}`).join(", "));
  const soup = (list) => { let nv = 0, ni = 0; for (const q of list) { q.base = nv; nv += q.p.length / 3; ni += q.i.length; } const P = share(Float32Array, nv * 3), N = share(Float32Array, nv * 3), I = share(Uint32Array, ni); let a = 0, b = 0; for (const q of list) { P.set(q.p, a); N.set(q.n, a); for (const k of q.i) I[b++] = k + q.base; a += q.p.length; } return { P, N, I, nv, nt: ni / 3 }; };
  for (const q of parts) lighten(q, 1e9);
  { // quitar lo que nunca se ve
    const [na, els, ds] = S0.CAMS ?? [24, [0.22, 0.34, 0.42, 0.47], [4.4, 10.2, 15.8]], cams = []; for (let i = 0; i < na; i++) for (const el of els) for (const d of ds) { const a = (i / na) * PI * 2, s = Math.sin(el * PI) * d; cams.push(Math.sin(a) * s, 2.05 + Math.cos(el * PI) * d, Math.cos(a) * s); }
    const S = soup(parts), piece = share(Uint8Array, S.nt), keep = share(Uint8Array, S.nt); let t = 0; parts.forEach((q, i) => { for (let k = 0; k < q.tris; k++) piece[t++] = i; });
    const plane = parts.map((q) => (Array.isArray(q.meta) ? [...around(q.meta[0], 1), q.meta[1]] : [0, 0, 1e9])), W = await crew({ P: S.P, I: S.I, I0: S.I, piece, plane, cams, out: keep, lamps: [], suns: 1, rays: 1, rays2: 1 });
    await W.run("vis", S.nt, 200); await W.end(); t = 0; for (const q of parts) { const I = []; for (let k = 0; k < q.i.length; k += 3) if (keep[t++]) I.push(q.i[k], q.i[k + 1], q.i[k + 2]); q.i = I; }
    log("visible", parts.map((q) => `${q.name} ${q.tris}`).join(", "));
  }
  for (const q of parts) if (q.i.length) lighten(q, Math.max(200, q.tris * (S0.KEEP?.[q.name] ?? 0.45)), S0.ERR?.[q.name] ?? 0.007);
  log("simplificado", parts.map((q) => `${q.name} ${q.tris}`).join(", "), "=", parts.reduce((a, p) => a + p.tris, 0));
  for (const q of parts) for (let pass = 0; pass < 7; pass++) { // partir triángulos grandes: más detalle de luz
    const max = S0.CUT?.[q.name] ?? 0.5, mid = new Map(), len = (a, b) => Math.hypot(q.p[a * 3] - q.p[b * 3], q.p[a * 3 + 1] - q.p[b * 3 + 1], q.p[a * 3 + 2] - q.p[b * 3 + 2]); let split = 0;
    const m = (a, b) => { if (len(a, b) <= max) return -1; const k = a < b ? a * 1e6 + b : b * 1e6 + a; let v = mid.get(k); if (v === undefined) { v = q.p.length / 3; mid.set(k, v); const n = [0, 1, 2].map((d) => q.n[a * 3 + d] + q.n[b * 3 + d]), l = Math.hypot(...n) || 1; for (let d = 0; d < 3; d++) { q.p.push((q.p[a * 3 + d] + q.p[b * 3 + d]) / 2); q.n.push(n[d] / l); q.c.push((q.c[a * 3 + d] + q.c[b * 3 + d]) / 2); } for (let d = 0; d < 4; d++) q.m.push((q.m[a * 4 + d] + q.m[b * 4 + d]) / 2); split++; } return v; };
    const J = []; for (let t = 0; t < q.i.length; t += 3) { const [a, b, c] = [q.i[t], q.i[t + 1], q.i[t + 2]], x = m(a, b), y = m(b, c), z = m(c, a), n = (x >= 0) + (y >= 0) + (z >= 0); if (!n) J.push(a, b, c); else if (n === 3) J.push(a, x, z, x, b, y, z, y, c, x, y, z); else if (n === 1) { if (x >= 0) J.push(a, x, c, x, b, c); else if (y >= 0) J.push(b, y, a, y, c, a); else J.push(c, z, b, z, a, b); } else { if (x < 0) J.push(c, z, y, z, a, b, z, b, y); else if (y < 0) J.push(a, x, z, x, b, c, x, c, z); else J.push(b, y, x, y, c, a, y, a, x); } }
    q.i = J; if (!split) break;
  }
  // terreno: anillos finos cerca y gruesos a lo lejos (también se dibuja)
  const lin = (r, g, b) => [r, g, b].map((v) => Math.pow(v, 1 / 2.2) * 255), G = new Part("suelo"), rings = [0.01, 1.5, 3, 4.4]; for (let r = 4.4, s = 0.36; r < S0.GROUND.far; s *= 1.055) { r += s; rings.push(r); } if (S0.GROUND.rings) rings.splice(0, rings.length, ...S0.GROUND.rings);
  { const NA = S0.GROUND.seg ?? 144, P = [], N = [], I = []; rings.forEach((r, i) => { for (let j = 0; j <= NA; j++) { const a = (j / NA) * PI * 2, x = Math.sin(a) * r, z = -Math.cos(a) * r, e = Math.max(0.12, r * 0.02), nx = L.ground(x - e, z) - L.ground(x + e, z), nz = L.ground(x, z - e) - L.ground(x, z + e), l = Math.hypot(nx, 2 * e, nz); P.push(x, L.ground(x, z), z); N.push(nx / l, (2 * e) / l, nz / l); if (i < rings.length - 1 && j < NA) { const k = i * (NA + 1) + j; I.push(k, k + 1, k + NA + 1, k + 1, k + NA + 2, k + NA + 1); } } }); G.push(P, N, I, { paint: (x, y, z) => ({ c: lin(...L.albedo(x, z)), r: 0.9 }) }); G.meta = "siempre"; }
  // copias de los repetidos + árbol y regalos, solo para dar sombra
  const shade = [], M = new THREE.Matrix4(), V = new THREE.Vector3(); for (const q of inst) { q.home = { ...q, p: q.p.map((v, i) => (i % 3 === 0 ? v + q.far[0] : v)) }; for (const [x, y, z, ry, s] of q.inst) { if (Math.hypot(x, z) > (S0.GROUND.shade ?? 30)) continue; M.makeRotationY(ry).scale(new THREE.Vector3(s, s, s)).setPosition(x, y, z); const p = []; for (let i = 0; i < q.p.length; i += 3) { V.set(q.p[i], q.p[i + 1], q.p[i + 2]).applyMatrix4(M); p.push(V.x, V.y, V.z); } shade.push({ p, n: q.n, c: q.c, m: q.m, i: q.i }); } }
  const pads = inst.map((q) => { const [x] = q.far, p = [], i = [0, 1, 2, 0, 2, 3]; for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) p.push(x + a * 12, 0, b * 12); return { p, n: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], c: Array.from({ length: 4 }, () => lin(...L.albedo(18, 14))).flat(), m: Array(16).fill(0), i }; });
  const T = new Part("arbol"); { const { lathe } = await import("./taller.mjs"); for (let i = 0; i < 6; i++) { const y = 0.45 + i * 0.46, r = 1.5 - i * 0.208; T.add(lathe([[0.02, y - 0.03], [r, y - 0.05], [r * 0.45, y + 0.42], [0.02, y + 0.8]], 24), { c: "#1d5a37" }); } }
  const { GIFTS } = await import("../../src/lib/gifts.ts"), { rbox } = await import("./taller.mjs"); for (const q of GIFTS) T.add(rbox(q.w, q.h, q.d, 0.02, 1), { at: [q.x, q.h / 2, q.z], rot: [0, q.rot, 0], c: q.bg });
  const spots = {}; { const { ball } = await import("./taller.mjs"); for (const [k, [x, z, rot, s2, dy, ...els]] of Object.entries(S0.SPOTS ?? {})) { const y = L.ground(x, z) + (dy ?? 0); spots[k] = [x, y, z, rot, s2].map((v) => +v.toFixed(3)); const mm = new THREE.Matrix4().makeRotationY(rot).scale(new THREE.Vector3(s2, s2, s2)).setPosition(x, y, z); for (const [a, b, c, rx, ry, rz] of els) T.add(ball(1, 14, 10), { at: [a, b, c], s: [rx, ry, rz], matrix: mm, c: "#a0744c" }); } }
  const all = [...parts, G, ...inst.map((q) => q.home), ...shade, ...pads, T], S = soup(all), A = share(Float32Array, S.nv * 3), EM = share(Float32Array, S.nv);
  for (const q of all) for (let v = 0; v < q.p.length / 3; v++) { const k = q.base + v; for (let d = 0; d < 3; d++) A[k * 3 + d] = Math.min(0.88, Math.pow(q.c[v * 3 + d] / 255, 2.2)); EM[k] = q.m[v * 4 + 2] * 1.6; }
  const FN = fast ? 384 : S0.GROUND.map ?? 1024, E0 = share(Float32Array, S.nv * 3), E1 = share(Float32Array, S.nv * 3), FE = share(Float32Array, FN * FN * 3);
  const PN = S0.GROUND.paint ?? 0, PC = share(Uint8Array, PN * PN * 3);
  log("listo para hornear", S.nt, "tri en total;", parts.reduce((a, p) => a + p.tris, 0) + G.tris, "dibujados +", inst.reduce((a, q) => a + q.tris * q.inst.length, 0), "repetidos");
  const W = await crew({ ...S, A, EM, E0, E1, FE, FN, PN, PC, lamps, suns: fast ? 3 : 8, rays: fast ? 40 : 96, rays2: fast ? 24 : 56 });
  await W.run("direct", S.nv); log("luz directa"); await W.run("bounce", S.nv); log("cielo y rebotes"); await W.run("floor", FN * FN, 512); log("suelo"); if (PN) { await W.run("paint", PN * PN, 4096); const o = await sharp(Buffer.from(PC), { raw: { width: PN, height: PN, channels: 3 } }).webp({ quality: 80, smartSubsample: true }).toFile(path.join(out, `${scene}-suelo-c.webp`)); log("color del suelo", (o.size / 1024).toFixed(0), "KB"); } await W.end();
  const enc = (e) => Math.round(Math.pow(Math.min(1, Math.max(0, e) / MAX), 1 / 2.2) * 255), B = Buffer.alloc(FN * FN * 3);
  for (let y = 0; y < FN; y++) for (let x = 0; x < FN; x++) for (let k = 0; k < 3; k++) { let s = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy, xx = x + dx; if (yy < 0 || yy >= FN || xx < 0 || xx >= FN) continue; const w = dx && dy ? 0.5 : dx || dy ? 1.4 : 5; s += w * FE[(yy * FN + xx) * 3 + k]; n += w; } B[(y * FN + x) * 3 + k] = enc(s / n); }
  const r = await sharp(B, { raw: { width: FN, height: FN, channels: 3 } }).webp({ quality: 88, smartSubsample: true }).toFile(path.join(out, `${scene}-suelo.webp`)); log("suelo", (r.size / 1024).toFixed(0), "KB");
  for (const q of [...parts, G, ...inst]) { const base = (q.home ?? q).base, n = q.p.length / 3; q.pivot = [0, 0, 0]; q.l1 = new Uint8Array(n * 4); for (let v = 0; v < n; v++) for (let d = 0; d < 3; d++) q.l1[v * 4 + d] = enc(E1[(base + v) * 3 + d]); }
  const b = glb([...parts, G, ...inst].filter((q) => q.i.length), ["l1"], (q) => ({ plane: q.meta ?? "siempre", ...(q === G ? { spots } : {}), ...(q.inst ? { at: q.inst.map((v) => v.map((x) => +x.toFixed(3))) } : {}) })); writeFileSync(path.join(out, `${scene}.glb`), b);
  log(`${scene}.glb`, (b.length / 1024).toFixed(0), "KB,", (gzipSync(b).length / 1024).toFixed(0), "KB comprimido"); process.exit(0);
}
