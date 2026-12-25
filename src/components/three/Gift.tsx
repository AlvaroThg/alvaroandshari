"use client";
import { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Forge, bowGeometry, curve, lathe, mixc, rgb, sheet, smooth, tube } from "./forge";
import { Ink, clay, dress } from "./look";
import { rng, wrapTexture } from "./textures";
import { GIFTS, type GiftSpec } from "@/lib/gifts";

// Un regalo: caja con cantos suaves, tapa que sobresale, cinta ancha y gran lazo con etiqueta.
// Abierto: caja hueca con papel de seda, la tapa (con su lazo) apoyada a un lado y la polaroid asomando.

const T = 0.35; // tamaño del dibujo del papel, en metros
const papers = new Map<string, THREE.MeshStandardMaterial>();
function paperMat(s: GiftSpec) {
  const k = `${s.paper}|${s.bg}|${s.fg}`;
  let m = papers.get(k);
  if (!m) {
    const t = wrapTexture(s.paper, s.bg, s.fg);
    t.anisotropy = 8;
    m = dress(new THREE.MeshStandardMaterial({ map: t, roughness: 1, metalness: 1 }), { attrs: true, key: "papel" });
    papers.set(k, m);
  }
  return m;
}
// dibujo del papel a escala real en cada cara (según hacia dónde mira)
function wrapUV(g: THREE.BufferGeometry, w: number, round: boolean) {
  const p = g.getAttribute("position"), n = g.getAttribute("normal"), uv = new Float32Array(p.count * 2);
  const reps = Math.max(2, Math.round((Math.PI * w) / T));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    if (round) { if (ay > 0.8) { uv[i * 2] = x / T; uv[i * 2 + 1] = z / T; } else { uv[i * 2] = uv[i * 2] = (g.getAttribute("uv").getX(i)) * reps; uv[i * 2 + 1] = y / T; } }
    else if (ay >= ax && ay >= az) { uv[i * 2] = x / T; uv[i * 2 + 1] = z / T; }
    else if (ax >= az) { uv[i * 2] = z / T; uv[i * 2 + 1] = y / T; }
    else { uv[i * 2] = x / T; uv[i * 2 + 1] = y / T; }
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}
const rbox = (w: number, h: number, d: number, r: number, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.05, h / 2.05, d / 2.05));

// Todo el regalo cabe en dos dibujos (papel y resto), más la foto.
type Parts = { paper: THREE.BufferGeometry; trim: THREE.BufferGeometry; line: THREE.BufferGeometry; bodyH: number };
const cache = new Map<string, Parts>();

// Hacia qué lado cae la tapa: el que tenga más sitio libre entre los regalos vecinos.
function lidTurn(s: GiftSpec) {
  let best = 0, score = -1e9;
  for (let k = 0; k < 4; k++) {
    const a = s.rot + (k * Math.PI) / 2, reach = (k % 2 ? s.d : s.w) * 0.5 + 0.3, x = s.x + Math.cos(a) * reach, z = s.z - Math.sin(a) * reach;
    let free = Math.min(1.2, Math.hypot(x, z) - 1.55);
    for (const g of GIFTS) if (g.day !== s.day) free = Math.min(free, Math.hypot(g.x - x, g.z - z) - Math.max(g.w, g.d) * 0.6);
    if (z < s.z) free -= 0.05; // mejor que no quede escondida detrás
    if (free > score) { score = free; best = k; }
  }
  return best;
}

function build(s: GiftSpec, opened: boolean, fine: boolean): Parts {
  const key = `${s.day}|${opened}|${fine}`, hit = cache.get(key);
  if (hit) return hit;
  const { w, h, d } = s, round = s.shape === "redonda", big = s.day === 25, r = rng(s.day * 31 + 7), lidH = Math.min(0.1, Math.max(0.055, h * 0.24)), bodyH = h - lidH * 0.55, over = 0.018, rib = Math.min(w, d) * (big ? 0.15 : 0.19), t = 0.012;
  const paperLook = (y0: number, y1: number, lo = 0.5) => ({ paint: (x: number, y: number) => ({ c: "#ffffff", r: s.paper === "liso" ? 0.34 : 0.5, f: 0.3, ao: lo + (1 - lo) * smooth(y0, y0 + (y1 - y0) * 0.75, y) }) });
  // --- caja ---
  const P = new Forge(), I = opened ? new Forge() : null;
  if (round) {
    const R = w / 2, prof: [number, number][] = opened ? [[0, 0], [R - 0.012, 0], [R, 0.012], [R, bodyH - 0.005], [R - 0.005, bodyH], [R - t, bodyH]] : [[0, 0], [R - 0.012, 0], [R, 0.012], [R, bodyH]];
    P.add(wrapUV(lathe(prof, 44), w, true), paperLook(0, bodyH));
    I?.add(lathe([[R - t, bodyH], [R - t, 0.03], [0, 0.03]], 36), { paint: (x, y) => ({ c: mixc(s.bg, "#fff4e2", 0.72), r: 0.85, ao: 0.25 + 0.6 * smooth(0, bodyH, y) }) });
  } else if (opened) {
    const S = new THREE.Shape(), q = 0.014, box = (c: THREE.Path, a: number, b: number, e: number) => { c.moveTo(-a + e, -b); c.lineTo(a - e, -b); c.quadraticCurveTo(a, -b, a, -b + e); c.lineTo(a, b - e); c.quadraticCurveTo(a, b, a - e, b); c.lineTo(-a + e, b); c.quadraticCurveTo(-a, b, -a, b - e); c.lineTo(-a, -b + e); c.quadraticCurveTo(-a, -b, -a + e, -b); };
    box(S, w / 2, d / 2, q); const H = new THREE.Path(); box(H, w / 2 - t, d / 2 - t, q * 0.6); S.holes.push(H);
    const g = new THREE.ExtrudeGeometry(S, { depth: bodyH, bevelEnabled: false, curveSegments: 3 }); g.rotateX(-Math.PI / 2);
    P.add(wrapUV(g, w, false), paperLook(0, bodyH));
    I!.add(rbox(w - 0.004, 0.02, d - 0.004, 0.004), { at: [0, 0.012, 0], c: mixc(s.bg, "#fff4e2", 0.6), r: 0.9, ao: 0.3 });
  } else P.add(wrapUV(rbox(w, bodyH, d, 0.016), w, false), { at: [0, bodyH / 2, 0], ...paperLook(-bodyH / 2, bodyH / 2) });
  // --- cinta y adornos de la caja ---
  const R = new Forge(), band = (g: THREE.BufferGeometry, at: [number, number, number], lo: number, hi: number) => R.add(g, { at, paint: (x, y) => ({ c: mixc(mixc(s.ribbon, "#1a0708", 0.35), s.ribbon, 0.35 + 0.65 * smooth(lo, hi, y)), r: 0.4, f: 0.5, m: big ? 0.25 : 0.05, ao: 0.55 + 0.45 * smooth(lo, lo + (hi - lo) * 0.7, y) }) });
  if (round) { const g = lathe([[w / 2 + 0.001, -rib / 2], [w / 2 + 0.007, -rib / 2 + 0.004], [w / 2 + 0.007, rib / 2 - 0.004], [w / 2 + 0.001, rib / 2]], 44); band(g, [0, bodyH * 0.42, 0], -rib, rib); }
  else { const o = 0.006; for (const z of [-1, 1]) band(rbox(rib, bodyH - 0.004, 0.01, 0.004, 1), [0, bodyH / 2, z * (d / 2 + o - 0.004)], -bodyH / 2, bodyH / 2); for (const x of [-1, 1]) band(rbox(0.01, bodyH - 0.004, rib, 0.004, 1), [x * (w / 2 + o - 0.004), bodyH / 2, 0], -bodyH / 2, bodyH / 2); }
  // --- tapa (centrada en su base) ---
  const LP = new Forge(), LT = new Forge(), W = w + over * 2, D = d + over * 2;
  if (round) LP.add(wrapUV(lathe([[W / 2 - 0.004, 0], [W / 2, 0.005], [W / 2, lidH - 0.016], [W / 2 - 0.014, lidH - 0.002], [0, lidH]], 44), W, true), paperLook(-lidH, lidH, 0.6));
  else LP.add(wrapUV(rbox(W, lidH, D, 0.015), W, false), { at: [0, lidH / 2, 0], ...paperLook(-lidH, lidH / 2, 0.6) });
  const lb = (g: THREE.BufferGeometry, at: [number, number, number]) => LT.add(g, { at, c: s.ribbon, r: 0.4, f: 0.5, m: big ? 0.25 : 0.05, ao: 0.95 });
  if (round) { lb(rbox(W * 0.985, 0.008, rib, 0.003), [0, lidH, 0]); lb(rbox(rib, 0.008, W * 0.985, 0.003), [0, lidH, 0]); }
  else { lb(rbox(W + 0.01, lidH + 0.01, rib, 0.006, 1), [0, lidH / 2, 0]); lb(rbox(rib, lidH + 0.0105, D + 0.01, 0.006, 1), [0, lidH / 2, 0]); }
  const bs = Math.min(w, d) * (big ? 0.58 : 0.56), tilt = -1.3;
  LT.add(bowGeometry(s.ribbon, true, 0.85, fine || big), { at: [0, lidH + bs * 0.24, bs * 0.05], rot: [tilt, 0, 0], s: bs });
  // etiqueta con cordel, ramita de abeto y bayas
  const tag = new THREE.Shape(); tag.moveTo(-0.05, -0.035); tag.lineTo(0.03, -0.035); tag.lineTo(0.052, -0.015); tag.lineTo(0.052, 0.015); tag.lineTo(0.03, 0.035); tag.lineTo(-0.05, 0.035); tag.closePath();
  const tg = new THREE.ExtrudeGeometry(tag, { depth: 0.002, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.0015, bevelSegments: 1 });
  const k = Math.min(1.25, bs * 3.4), side = r() > 0.5 ? 1 : -1;
  LT.add(tg, { at: [side * bs * 0.42, lidH + 0.012, bs * 0.62], rot: [-Math.PI / 2 + 0.1, 0, side * 0.5], s: k, paint: (x) => ({ c: x > 0.036 && x < 0.044 ? "#8a5a35" : "#fbeccb", r: 0.8, f: 0.2 }) });
  LT.add(tube(curve([[0, lidH + bs * 0.15, bs * 0.1], [side * bs * 0.25, lidH + 0.03, bs * 0.4], [side * (bs * 0.42 + 0.03), lidH + 0.016, bs * 0.6]]), 0.0028, 12, 4), { c: "#c49a63", r: 0.8 });
  if (s.day % 3 !== 0) for (const [a, l] of [[2.2, 1], [2.75, 0.85], [1.65, 0.8]] as const) {
    const L = bs * 0.62 * l;
    for (let i = 0; i < 9; i++) for (const q of [-1, 1]) { const u = 0.15 + (i / 8) * 0.8, nl = L * 0.3 * (1.1 - u * 0.6), ang = a + q * 0.75, x = Math.sin(a) * L * u, z = -Math.cos(a) * -L * u; const g = new THREE.ConeGeometry(0.0055, nl, 4); g.translate(0, nl / 2, 0); LT.add(g, { at: [-side * x, lidH + 0.014, z * -0.6], rot: [Math.PI / 2, 0, side * ang], c: mixc("#174f33", "#5fa653", u), r: 0.7, f: 0.3 }); }
    LT.add(new THREE.SphereGeometry(0.014, 10, 8), { at: [-side * (0.03 + l * 0.02), lidH + 0.018 + l * 0.004, bs * 0.3 * l], c: "#d3142f", r: 0.2, f: 0.3 });
  }
  // --- interior: papel de seda arrugado ---
  if (I) {
    const cols = [mixc("#ffffff", s.ribbon, 0.12), rgb("#fffaf0"), mixc("#ffffff", s.bg, 0.2)], n = 13, rw = w / 2 - t * 1.6, rd = round ? rw : d / 2 - t * 1.6;
    for (let q = 0; q < 2; q++) for (let i = 0; i < n; i++) {
      const a = ((i + q * 0.5 + (r() - 0.5) * 0.4) / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), e = round ? 1 : Math.min(1 / Math.max(Math.abs(ca), 1e-3), 1 / Math.max(Math.abs(sa), 1e-3)), bx = ca * e * rw * (q ? 0.62 : 0.94), bz = sa * e * rd * (q ? 0.62 : 0.94), up = (q ? 0.075 : 0.06) + r() * 0.05, half = 0.075 + r() * 0.035, lean = q ? -0.02 : 0.03 + r() * 0.035, tw = (r() - 0.5) * 0.05, ph = r() * 6;
      const g = sheet(5, 4, (u, v) => { const y = u * up, k2 = half * (1 - u * 0.86), vv = v * 2 - 1, wr = 0.012 * Math.sin(vv * 7 + ph + u * 4) * (0.4 + u); return [bx + -sa * (vv * k2 + tw * u) + ca * (lean * u + wr), bodyH - 0.035 + y, bz + ca * (vv * k2 + tw * u) + sa * (lean * u + wr)]; }, 0.002);
      I.add(g, { paint: (x, y) => ({ c: cols[i % 3], r: 0.8, f: 0.5, ao: 0.42 + 0.58 * smooth(bodyH - 0.035, bodyH + 0.05, y) }) });
    }
  }
  // --- montaje: la tapa va puesta, o apoyada entre el suelo y el canto de la caja ---
  const M = new THREE.Matrix4();
  if (opened) {
    const k = lidTurn(s), side = k % 2 ? d : w, L = side + over * 2, th = Math.min(1.12, Math.asin(Math.min(0.9, (bodyH + 0.05) / (L * 0.74)))), short = Math.sin(th) * L <= bodyH;
    const x = short ? side / 2 + 0.012 + Math.cos(th) * (L / 2) + lidH * 0.35 : side / 2 + bodyH / Math.tan(th) - Math.cos(th) * (L / 2) + 0.03;
    M.makeRotationY((k * Math.PI) / 2).multiply(new THREE.Matrix4().makeTranslation(x, Math.sin(th) * (L / 2) + 0.004, 0)).multiply(new THREE.Matrix4().makeRotationZ(-th)).multiply(new THREE.Matrix4().makeRotationY((-k * Math.PI) / 2));
  } else M.makeTranslation(0, h - lidH, 0);
  const paper = P.addAll(LP, M).build(), line = R.addAll(LT, M);
  if (opened) line.addAll(polaroid(s), photoPose(s, bodyH));
  const trim = (I ? new Forge().addAll(line).addAll(I) : line).build(), lineGeo = new Forge().addAll(line).addAll(P).build();
  const out: Parts = { paper, trim, line: lineGeo, bodyH };
  cache.set(key, out);
  return out;
}

// polaroid que asoma de la caja
const photoSize = (s: GiftSpec) => Math.min(0.32, Math.max(0.25, s.w * 0.8));
const bend = (x: number, y: number) => 0.35 * (x * x + y * y * 0.3);
const photoPose = (s: GiftSpec, bodyH: number) => new THREE.Matrix4().compose(new THREE.Vector3(-s.w * 0.03, bodyH + photoSize(s) * 0.45, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.14, 0.05, s.day % 2 ? 0.09 : -0.08)), new THREE.Vector3(1, 1, 1));
const polaroid = (s: GiftSpec) => { const w = photoSize(s), h = w * 1.2; return new Forge().add(sheet(6, 6, (u, v) => { const x = (u - 0.5) * w, y = (v - 0.5) * h; return [x, y, bend(x, y)]; }, 0.008), { c: "#fffdf8", r: 0.6, f: 0.25 }); };
const planes = new Map<string, THREE.BufferGeometry>();
function photoPlane(s: GiftSpec, bodyH: number) {
  const k = `${s.day}`, hit = planes.get(k);
  if (hit) return hit;
  const w = photoSize(s), g = new THREE.PlaneGeometry(w * 0.86, w * 0.86, 6, 6), p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) + w * 0.078; p.setXYZ(i, p.getX(i), y, bend(p.getX(i), y) + 0.0055); }
  g.applyMatrix4(photoPose(s, bodyH));
  planes.set(k, g);
  return g;
}

export default function GiftMesh({ spec, ink, opened, photoUrl, fine = false }: { spec: GiftSpec; ink: boolean; opened: boolean; photoUrl?: string | null; fine?: boolean }) {
  const g = useMemo(() => build(spec, opened, fine), [spec, opened, fine]), paper = useMemo(() => paperMat(spec), [spec]);
  const photo = useMemo(() => {
    if (!opened || !photoUrl) return null;
    const t = new THREE.TextureLoader().load(photoUrl);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [opened, photoUrl]);
  return (
    <group>
      <mesh geometry={g.paper} material={paper} />
      <mesh geometry={g.trim} material={clay()} />
      {ink && <Ink geometry={g.line} px={1.35} />}
      {opened && <mesh geometry={photoPlane(spec, g.bodyH)}>{photo ? <meshBasicMaterial map={photo} toneMapped={false} /> : <meshBasicMaterial color="#e8d6c0" />}</mesh>}
    </group>
  );
}
