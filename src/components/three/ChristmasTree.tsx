"use client";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { Forge, bowGeometry, curve, lathe, mixc, rgb, sheet, smooth, tube, type RGB } from "./forge";
import { INK, Ink, clay, dress, inkMaterial } from "./look";
import { glowTexture, rng } from "./textures";
import { LIGHTS, PALETTES, RIBBONS, type TreeConfig } from "@/lib/tree";

// Árbol de Navidad de ilustración: seis pisos de ramas de abeto (cada una con sus hojas curvadas),
// adornos con capuchón, cinta ondulada, guirnalda de luces y estrella facetada.

// ---------- silueta ----------
type Tier = { y: number; r: number };
const TIERS: Tier[] = Array.from({ length: 6 }, (_, i) => ({ y: 0.45 + (i / 5) * 2.3, r: 1.44 - (i / 5) * 1.04 }));
export const TREE_TOP = 3.5;
// radio del cono que une las puntas de los pisos (por ahí pasan luces, cinta y fotos)
const hull = (y: number) => {
  if (y <= TIERS[0].y) return TIERS[0].r;
  for (let i = 0; i < 5; i++) { const a = TIERS[i], b = TIERS[i + 1]; if (y <= b.y) return a.r + ((b.r - a.r) * (y - a.y)) / (b.y - a.y); }
  return Math.max(0.03, TIERS[5].r * (1 - (y - TIERS[5].y) / (TREE_TOP - TIERS[5].y)));
};
const polar = (r: number, y: number, a: number) => new THREE.Vector3(Math.cos(a) * r, y, -Math.sin(a) * r);
const facing = (p: THREE.Vector3) => Math.atan2(p.x, p.z);

// en móviles, ramas con menos agujas (algo más anchas)
const LITE = typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

// ---------- una rama ----------
type Pal = { deep: string; mid: string; tip: string };
const GREEN: Pal = { deep: "#07291f", mid: "#1b6a42", tip: "#74bb5c" };
const SNOW: Pal = { deep: "#b9cfe6", mid: "#eaf2fb", tip: "#ffffff" };

// Rama de largo 1 hacia +z: agujas anchas a ambos lados y una fila encima. Normales mezcladas con la forma general para que la luz sea suave.
// Devuelve también una versión plana, muy ligera, para la línea de tinta.
function branch(pal: Pal, snow = false) {
  const F = new Forge(), r = rng(7), LP: number[] = [], LN: number[] = [], LI: number[] = [];
  const spine = (t: number) => new THREE.Vector3(0, 0.2 * Math.sin(Math.PI * Math.min(1, t * 1.05)) - 0.05 * t + (t > 0.72 ? (t - 0.72) ** 2 * 1.9 : 0), t);
  const leaf = (t: number, ang: number, len: number, wid: number, up: number, thick: number) => {
    const b = spine(t), dir = new THREE.Vector3(Math.sin(ang), up, Math.cos(ang)).normalize(), side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dir).normalize(), top = new THREE.Vector3().crossVectors(dir, side).normalize();
    const P: number[] = [], N: number[] = [], C: number[] = [];
    [[0, 0.6], [0.42, 1]].forEach(([s, w]) => {
      const c = b.clone().addScaledVector(dir, len * s); c.y -= 0.16 * s * len;
      for (const [k, h] of [[-1, 0], [0, 1], [1, 0]]) {
        const v = c.clone().addScaledVector(side, k * wid * w).addScaledVector(top, h * thick * w); P.push(v.x, v.y, v.z); C.push(s);
        const n = side.clone().multiplyScalar(k * 0.8).addScaledVector(top, h ? 1 : 0.35).normalize().multiplyScalar(0.62).add(new THREE.Vector3(0, 0.4, 0.32)).normalize(); N.push(n.x, n.y, n.z);
      }
    });
    const e = b.clone().addScaledVector(dir, len); e.y -= 0.03 * len; P.push(e.x, e.y, e.z); N.push(0, 0.75, 0.66); C.push(1);
    const I: number[] = [];
    for (let k = 0; k < 3; k++) { const a2 = (k + 1) % 3; I.push(k, a2, 3 + k, a2, 3 + a2, 3 + k, 3 + k, 3 + a2, 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
    let k = 0; const warm = (r() - 0.5) * 0.4;
    F.add(g, { paint: () => { const s = C[k], isTop = k % 3 === 1; k++; const c = mixc(mixc(pal.deep, pal.mid, smooth(0, 0.6, s * 0.55 + t * 0.55)), pal.tip, Math.min(1, smooth(0.4, 1.35, s * 0.8 + t * 0.55) * (0.8 + warm) + (isTop ? 0.1 : 0))); return { c, r: snow ? 0.7 : 0.6, f: snow ? 0.5 : 0.35, ao: Math.min(1, 0.22 + 0.55 * t + 0.42 * s) }; } });
    const q = LP.length / 3; LP.push(b.x, b.y, b.z, P[9], P[10], P[11], P[15], P[16], P[17], e.x, e.y, e.z); LN.push(-dir.x, -dir.y, -dir.z, -side.x, -side.y, -side.z, side.x, side.y, side.z, dir.x, dir.y, dir.z); LI.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
  };
  const n = snow ? 6 : LITE ? 10 : 13, fat = LITE ? 1.22 : 1;
  for (let i = 0; i < n; i++) {
    const t = (snow ? 0.36 : 0.05) + ((snow ? 0.5 : 0.83) * i) / (n - 1), len = (snow ? 0.24 : 0.35) * (0.6 + 0.52 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.18))) * (1 - 0.34 * t), wid = snow ? 0.075 * (1 - 0.25 * t) : 0.034 * fat * (1 - 0.2 * t);
    for (const s of [-1, 1]) leaf(t, s * (1.0 - 0.45 * t + (r() - 0.5) * 0.2), len * (0.88 + r() * 0.24), wid, (snow ? 0.02 : -0.02) + r() * 0.12, snow ? 0.055 : 0.022);
  }
  leaf(0.88, 0, 0.18, snow ? 0.05 : 0.03, 0.14, snow ? 0.05 : 0.02);
  if (!snow) for (let i = 0; i < (LITE ? 5 : 8); i++) leaf(0.08 + i * (LITE ? 0.165 : 0.105), (i % 2 ? 1 : -1) * (0.38 + r() * 0.2), 0.23, 0.03, 0.42, 0.02);
  const line = new THREE.BufferGeometry(); line.setAttribute("position", new THREE.Float32BufferAttribute(LP, 3)); line.setAttribute("normal", new THREE.Float32BufferAttribute(LN, 3)); line.setIndex(LI);
  return { geo: F.build(), line };
}

type Twig = { p: THREE.Vector3; tip: THREE.Vector3; m: THREE.Matrix4; tint: number; row: number; tier: number; a: number };
// Coloca las ramas: tres filas por piso, que se solapan como tejas, y un penacho en la punta.
function buildTwigs(): Twig[] {
  const r = rng(12), out: Twig[] = [];
  const put = (base: THREE.Vector3, tip: THREE.Vector3, row: number, tier: number, a: number, wide = 1) => {
    const z = tip.clone().sub(base), L = z.length(); z.normalize();
    const x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), roll = (r() - 0.5) * 0.35;
    const m = new THREE.Matrix4().makeBasis(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(roll)).scale(new THREE.Vector3(L * wide, L, L)).setPosition(base);
    out.push({ p: base, tip, m, tint: r(), row, tier, a });
  };
  TIERS.forEach((t, i) => {
    const next = TIERS[i + 1]?.r ?? 0.12, step = i === 5 ? 0.42 : 0.46;
    [[1.1, 0, 0.32, 0.34], [0.82, 0.12, 0.18, 0.38], [0.56, 0.26, 0.08, 0.34]].forEach(([k, dy, inner, rise], row) => {
      const R = Math.max(t.r * k, next * (row === 2 ? 0.7 : 0.4)), n = Math.max(5, Math.round((Math.PI * 2 * R) / (0.25 + 0.02 * row))), a0 = r() * 6;
      for (let j = 0; j < n; j++) {
        const a = a0 + ((j + (r() - 0.5) * 0.35) / n) * Math.PI * 2, rr = R * (0.92 + r() * 0.15), y = t.y + dy * (step / 0.46) + (r() - 0.5) * 0.07;
        put(polar(rr * inner, y + rise * (0.75 + 0.25 * t.r), a), polar(rr, y - 0.03, a), row, i, a, 0.62 + 0.42 / Math.max(0.55, rr));
      }
    });
  });
  // remate: anillos cada vez más cerrados, para que la punta sea un cono lleno y no un paraguas
  ([[2.93, 0.33, 11], [3.07, 0.24, 9], [3.19, 0.165, 8], [3.3, 0.1, 6]] as const).forEach(([y, rad, n], q) => { for (let j = 0; j < n; j++) { const a = ((j + q * 0.5) / n) * Math.PI * 2 + r() * 0.25, rr = rad * (0.92 + r() * 0.16); put(polar(0.02, y + 0.2 - q * 0.012, a), polar(rr, y - 0.03 + r() * 0.04, a), 1, 5, a, 1.05 + q * 0.12); } });
  for (let j = 0; j < 4; j++) { const a = j * 1.57 + 0.4; put(polar(0.01, 3.24, a), polar(0.045, 3.52, a), 1, 5, a, 0.9); }
  return out;
}
let twigs: Twig[] | null = null;
const getTwigs = () => (twigs ??= buildTwigs());

function Inst({ geometry, mats, tints, ink = 0, bias = 0, line: flat, hull: shell }: { geometry: THREE.BufferGeometry; mats: THREE.Matrix4[]; tints?: RGB[]; ink?: number; bias?: number; line?: THREE.BufferGeometry; hull?: THREE.BufferGeometry }) {
  const ref = useRef<THREE.InstancedMesh>(null), line = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    mats.forEach((q, i) => { m.setMatrixAt(i, q); if (tints) m.setColorAt(i, new THREE.Color().setRGB(...tints[i], THREE.LinearSRGBColorSpace)); });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    if (line.current) { line.current.instanceMatrix = m.instanceMatrix; }
    m.computeBoundingSphere();
  }, [mats, tints, ink]);
  return (
    <>
      <instancedMesh ref={ref} args={[geometry, tints ? tintClay() : clay(), mats.length]} />
      {ink > 0 && <instancedMesh ref={line} args={[flat ?? shell ?? geometry, inkMaterial(ink, bias, INK, !!flat), mats.length]} raycast={() => null} frustumCulled={false} />}
    </>
  );
}
// como «clay», pero el color de cada copia tiñe la pieza salvo donde aMat.w = 1 (capuchones dorados, etc.)
let tintMat: THREE.MeshStandardMaterial | null = null;
const tintClay = () =>
  (tintMat ??= dress(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }), {
    attrs: true,
    key: "tint",
    extra: (s) => {
      s.vertexShader = s.vertexShader.replace("#include <color_vertex>", "vColor = color;\n#ifdef USE_INSTANCING_COLOR\nvColor.rgb *= mix( instanceColor.rgb, vec3( 1.0 ), step( 0.98, aMat.w ) );\n#endif");
    },
  }));

function Foliage({ snow, ink }: { snow: boolean; ink: boolean }) {
  const green = useMemo(() => branch(GREEN), []), white = useMemo(() => branch(SNOW, true), []);
  const tw = getTwigs(), mats = useMemo(() => tw.map((t) => t.m), [tw]);
  const tints = useMemo(() => tw.map((t): RGB => { const k = 0.9 + t.tint * 0.18, low = [1.07, 0.84, 0.6][t.row]; return [k * low * (0.94 + t.tint * 0.1), k * low, k * low * (1.02 - t.tint * 0.1)]; }), [tw]);
  const snowy = useMemo(() => tw.filter((t, i) => t.row < 2 && i % 5 !== 3).map((t) => t.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.035, 0.02))), [tw]);
  const core = useMemo(() => {
    const pts: [number, number][] = [[0.02, 0.5]];
    TIERS.forEach((t, i) => { pts.push([t.r * 0.62, t.y + 0.06], [Math.max(0.05, (TIERS[i + 1]?.r ?? 0.1) * 0.55), t.y + 0.44]); });
    pts.push([0.02, 3.35]);
    const F = new Forge().add(lathe(pts, 22), { c: "#0a2a1f", r: 0.95, ao: 0.5 });
    return F.build();
  }, []);
  return (
    <>
      <mesh geometry={core} material={clay()} />
      <Inst geometry={green.geo} line={green.line} mats={mats} tints={tints} ink={ink ? 1.4 : 0} bias={0.16} />
      {snow && <Inst geometry={white.geo} line={white.line} mats={snowy} ink={ink ? 1.1 : 0} bias={0.05} />}
    </>
  );
}

// ---------- adornos ----------
const GOLD = "#e8b23c";
const cap = (F: Forge, y: number, s = 1) => F
  .add(lathe([[0, 0.17], [0.19, 0.14], [0.205, 0.03], [0.23, -0.05]], 8), { at: [0, y, 0], s, c: GOLD, r: 0.28, m: 0.85, f: 1 })
  .add(new THREE.TorusGeometry(0.1, 0.03, 3, 8), { at: [0, y + 0.25 * s, 0], s, c: GOLD, r: 0.25, m: 0.9, f: 1 });
// trozo de esfera entre dos alturas: cada franja es una pieza, así el borde del color queda limpio
const zone = (y0: number, y1: number, n: number, k = 1) => lathe(Array.from({ length: n + 1 }, (_, i): [number, number] => { const a = Math.asin(y0) + ((Math.asin(y1) - Math.asin(y0)) * i) / n; return [Math.cos(a) * k, Math.sin(a) * k]; }), 16);
function bauble(kind: number, shiny: boolean) {
  const F = new Forge(), r = shiny ? 0.13 : 0.55, m = shiny ? 0.35 : 0.05, ao = (y: number) => 0.72 + 0.28 * smooth(-1, 0.4, y);
  const put = (g: THREE.BufferGeometry, c = "#ffffff", own = false) => F.add(g, { paint: (x, y) => ({ c, r: own ? 0.3 : r, m: own ? (c === GOLD ? 0.75 : 0.05) : m, f: own ? 1 : 0, ao: ao(y) }) });
  if (kind === 0) put(new THREE.SphereGeometry(1, 16, 11));
  if (kind === 1) {
    put(zone(-1, -0.46, 4)); put(zone(-0.46, -0.36, 1, 1.012), GOLD, true); put(zone(-0.36, -0.2, 1)); put(zone(-0.2, 0.2, 3, 1.012), "#fff3da", true); put(zone(0.2, 0.36, 1)); put(zone(0.36, 0.46, 1, 1.012), GOLD, true); put(zone(0.46, 1, 4));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; F.add(new THREE.OctahedronGeometry(0.1, 0), { at: [Math.sin(a) * 1.0, 0, Math.cos(a) * 1.0], rot: [0, a, 0], s: [0.8, 1.15, 0.3], c: GOLD, r: 0.3, m: 0.75, f: 1 }); }
  }
  if (kind === 2) { put(lathe([[0, -1.75], [0.05, -1.6], [0.14, -1.25], [0.42, -0.8], [0.8, -0.35], [0.9, -0.1]], 14)); put(lathe([[0.91, -0.1], [0.94, 0.02], [0.9, 0.14]], 14), "#fff0c8", true); put(lathe([[0.89, 0.14], [0.8, 0.42], [0.5, 0.75], [0.26, 0.95], [0.2, 1]], 14)); }
  if (kind === 3) { const g = new THREE.SphereGeometry(1, 30, 8), p = g.getAttribute("position"); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - 0.07 * (0.5 - 0.5 * Math.cos(Math.atan2(x, z) * 10)) * Math.sqrt(Math.max(0, 1 - y * y)); p.setXYZ(i, x * k, y * 0.92, z * k); } g.computeVertexNormals(); F.add(g, { paint: (x, y, z) => { const v = 0.5 - 0.5 * Math.cos(Math.atan2(x, z) * 10); return { c: mixc("#ffffff", "#8a8a8a", v * 0.55), r: r + 0.08, m, ao: ao(y) }; } }); }
  return cap(F, kind === 3 ? 0.94 : 1).build();
}
const baubleHull = (kind: number) => new Forge().add(kind === 2 ? lathe([[0, -1.75], [0.14, -1.25], [0.8, -0.35], [0.94, 0.02], [0.8, 0.42], [0.2, 1]], 10) : new THREE.SphereGeometry(1, 12, 8)).add(lathe([[0, 1.17], [0.2, 1.12], [0.23, 0.95]], 6)).build();

function Ornaments({ cfg, ink, avoid }: { cfg: TreeConfig; ink: boolean; avoid: THREE.Vector3[] }) {
  const groups = useMemo(() => {
    const r = rng(5), colors = PALETTES[cfg.palette].colors, map = new Map<string, { kind: number; shiny: boolean; mats: THREE.Matrix4[]; tints: RGB[] }>(), used: THREE.Vector3[] = [];
    const tw = getTwigs().filter((t) => t.row < 2 && t.tip.y < 3.0).map((t) => ({ t, k: r() })).sort((a, b) => a.k - b.k);
    for (const { t } of tw) {
      if (used.length >= 104) break;
      const s = 0.07 + r() * 0.034 - t.tier * 0.005, p = polar(Math.hypot(t.tip.x, t.tip.z) + s * 0.75, t.tip.y - s * 1.2, t.a);
      if (used.some((q) => q.distanceTo(p) < 0.235 - t.tier * 0.012) || avoid.some((q) => q.distanceTo(p) < 0.25)) continue;
      used.push(p);
      const kind = [0, 0, 1, 2, 3, 0, 1][Math.floor(r() * 7)], shiny = cfg.finish === "brillo" || (cfg.finish === "mixto" && r() > 0.35), key = `${kind}${shiny}`;
      if (!map.has(key)) map.set(key, { kind, shiny, mats: [], tints: [] });
      const g = map.get(key)!;
      g.mats.push(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler((r() - 0.5) * 0.25, facing(p) + (r() - 0.5), (r() - 0.5) * 0.25)), new THREE.Vector3(s, s, s)));
      g.tints.push(rgb(colors[Math.floor(r() * colors.length)]));
    }
    return [...map.entries()].map(([key, g]) => ({ key, ...g, geo: bauble(g.kind, g.shiny), hull: baubleHull(g.kind) }));
  }, [cfg.palette, cfg.finish, avoid]);
  return <>{groups.map((g) => <Inst key={`${cfg.palette}${cfg.finish}${g.key}${g.mats.length}`} geometry={g.geo} hull={g.hull} mats={g.mats} tints={g.tints} ink={ink ? 1.4 : 0} />)}</>;
}

// Recorrido en espiral que cuelga entre punta y punta.
const spiral = (turns: number, phase: number, y0: number, y1: number, out: number, sag: number, every: number, n = 420) => {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < n; i++) { const t = i / (n - 1), a = phase + t * turns * Math.PI * 2, dip = Math.pow(Math.sin(a * every), 2), y = y0 + t * (y1 - y0) - dip * sag * (1 - t * 0.5); pts.push(polar(hull(y) * 1.02 + out + dip * 0.015, y, a)); }
  return pts;
};

// ---------- luces ----------
function TreeLights({ mode }: { mode: TreeConfig["lights"] }) {
  const colors = LIGHTS[mode].colors;
  const { bulbs, wire } = useMemo(() => {
    const path = spiral(6.6, 0.9, 0.42, 2.98, 0.015, 0.09, 4.5, 700), c = new THREE.CatmullRomCurve3(path);
    return { bulbs: c.getSpacedPoints(150), wire: new Forge().add(tube(c, 0.0075, 620, 3), { c: "#153a28", r: 0.6 }).build() };
  }, []);
  const { geo, base, phase, mats, tints } = useMemo(() => {
    const r = rng(17), g = new THREE.BufferGeometry().setFromPoints(bulbs.map((p) => p.clone().add(new THREE.Vector3(p.x, 0, p.z).normalize().multiplyScalar(0.03)))), base = new Float32Array(bulbs.length * 3), c = new THREE.Color(), tints: RGB[] = [];
    bulbs.forEach((_, i) => { const h = colors[i % Math.max(1, colors.length)] ?? "#fff"; c.set(h); base.set([c.r, c.g, c.b], i * 3); tints.push(rgb(h)); });
    g.setAttribute("color", new THREE.BufferAttribute(base.slice(), 3));
    const mats = bulbs.map((p) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5 + (r() - 0.5) * 0.7, facing(p) + (r() - 0.5) * 0.8, 0, "YXZ")), new THREE.Vector3().setScalar(1.35)));
    return { geo: g, base, phase: bulbs.map(() => r() * Math.PI * 2), mats, tints };
  }, [bulbs, colors]);
  const bulb = useMemo(() => new Forge()
    .add(lathe([[0, 0.052], [0.014, 0.04], [0.022, 0.018], [0.012, -0.004]], 7), { c: "#ffffff", r: 0.25, e: 0.3 })
    .add(lathe([[0.013, 0.002], [0.013, -0.018], [0, -0.02]], 5), { c: "#1c3d2a", r: 0.6, f: 1 }).build(), []);
  const glow = useMemo(() => new THREE.PointsMaterial({ size: 0.34, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), []);
  useFrame(({ clock }) => {
    const a = geo.getAttribute("color") as THREE.BufferAttribute, t = clock.elapsedTime;
    for (let i = 0; i < bulbs.length; i++) { const k = 0.46 + 0.36 * Math.sin(t * 1.7 + phase[i]); a.setXYZ(i, base[i * 3] * k, base[i * 3 + 1] * k, base[i * 3 + 2] * k); }
    a.needsUpdate = true;
  });
  if (!colors.length) return null;
  return (
    <>
      <mesh geometry={wire} material={clay()} />
      <Inst geometry={bulb} mats={mats} tints={tints} />
      <points geometry={geo} material={glow} />
    </>
  );
}

// ---------- cinta ancha en espiral ----------
function Garland({ ink, color }: { ink: boolean; color: string }) {
  const geo = useMemo(() => {
    const path = new THREE.CatmullRomCurve3(spiral(3.1, 2.4, 0.62, 2.95, 0.085, 0.1, 2.5, 320)), c = rgb(color), dark = mixc(c, "#3a1408", 0.32), lite = mixc(c, "#fff6d8", 0.55), up = new THREE.Vector3(0, 1, 0), N = 330;
    const pts = path.getSpacedPoints(N), out = new THREE.Vector3(), w = new THREE.Vector3(), tan = new THREE.Vector3(), q = new THREE.Quaternion();
    const g = sheet(N, 4, (u, v) => {
      const i = Math.min(N, Math.round(u * N)), p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)], vv = v * 2 - 1;
      tan.copy(b).sub(a).normalize(); out.set(p.x, 0, p.z).normalize();
      w.copy(up).addScaledVector(tan, -up.dot(tan)).normalize().applyQuaternion(q.setFromAxisAngle(tan, 0.75 * Math.sin(u * 96) + 0.2));
      const puff = 0.026 * Math.sin(u * 96 + 1), W = 0.054 * (1 - 0.3 * u) * (u < 0.01 || u > 0.99 ? 0.4 : 1);
      return [p.x + w.x * vv * W + out.x * (puff - vv * vv * 0.01), p.y + w.y * vv * W, p.z + w.z * vv * W + out.z * (puff - vv * vv * 0.01)];
    }, 0.006);
    let k = 0; const per = 5;
    return new Forge().add(g, { paint: () => { const v = (k % per) / 4, u = Math.floor((k % ((N + 1) * per)) / per) / N; k++; const edge = Math.abs(v - 0.5) > 0.45, fold = 0.5 + 0.5 * Math.sin(u * 96 + 0.6); return { c: edge ? lite : mixc(dark, mixc(c, lite, 0.55 * fold), 0.35 + 0.65 * fold), r: 0.3, m: 0.3, f: 0.7, ao: 0.6 + 0.4 * fold }; } }).build();
  }, [color]);
  return <><mesh geometry={geo} material={clay()} />{ink && <Ink geometry={geo} px={1.3} />}</>;
}

// Sitios repartidos sobre las ramas para lazos, bastones y piñas.
function spots(seed: number, n: number, minDist: number, out = 0.03, dy = 0) {
  const r = rng(seed), tw = getTwigs().filter((t) => t.row > 0 && t.tier < 5).map((t) => ({ t, k: r() })).sort((a, b) => a.k - b.k), pts: THREE.Vector3[] = [];
  for (const { t } of tw) { const p = polar(Math.max(Math.hypot(t.tip.x, t.tip.z), hull(t.tip.y)) + out, t.tip.y + dy, t.a); if (pts.length < n && pts.every((q) => q.distanceTo(p) > minDist)) pts.push(p); }
  return pts;
}

function Bows({ ink, color, avoid }: { ink: boolean; color: string; avoid: THREE.Vector3[] }) {
  const mats = useMemo(() => spots(23, 16, 0.5, 0.11).map((p, i) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, facing(p), (i % 2 ? 1 : -1) * 0.1, "YXZ")), new THREE.Vector3().setScalar(0.125))).filter(clearOf(avoid, 0.27)), [avoid]);
  return <Inst key={`${color}${mats.length}`} geometry={bowGeometry(color, true, 1, false)} mats={mats} ink={ink ? 1.3 : 0} />;
}

function CandyCanes({ ink, avoid }: { ink: boolean; avoid: THREE.Vector3[] }) {
  const mats = useMemo(() => spots(31, 13, 0.52, 0.1, -0.02).map((p, i) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, facing(p) + 0.35, (i % 2 ? 1 : -1) * 0.14, "YXZ")), new THREE.Vector3().setScalar(1.05))).filter(clearOf(avoid, 0.24)), [avoid]);
  const geo = useMemo(() => {
    const c = curve([[0, -0.2, 0], [0, -0.08, 0], [0, 0.03, 0], [0.012, 0.072, 0], [0.045, 0.095, 0], [0.082, 0.08, 0], [0.097, 0.045, 0], [0.096, 0.015, 0]]), seg = 36, sides = 7, g = tube(c, (t) => 0.0185 * Math.min(1, 0.55 + 8 * t, 0.55 + 8 * (1 - t)), seg, sides);
    let k = 0;
    const F = new Forge().add(g, { paint: () => { const i = Math.floor(k / (sides + 1)), j = k % (sides + 1); k++; const s = ((i / seg) * 6.2 + j / sides) % 1; return { c: s < 0.42 ? "#d01232" : s > 0.62 && s < 0.7 ? "#2f8a4c" : "#fffaf2", r: 0.22, f: 0.3 }; } });
    F.add(bowGeometry("#1f7a4a", false, 1, false), { at: [0, -0.02, 0.018], s: 0.05 });
    return F.build();
  }, []);
  return <Inst key={mats.length} geometry={geo} mats={mats} ink={ink ? 1.3 : 0} />;
}

function PineCones({ ink, avoid }: { ink: boolean; avoid: THREE.Vector3[] }) {
  const mats = useMemo(() => spots(57, 13, 0.52, 0.09, -0.05).map((p, i) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, facing(p) + i, 0)), new THREE.Vector3().setScalar(1.12))).filter(clearOf(avoid, 0.24)), [avoid]);
  const geo = useMemo(() => {
    const F = new Forge().add(new THREE.SphereGeometry(0.036, 10, 8), { s: [1, 1.7, 1], at: [0, -0.06, 0], c: "#4b2a17", r: 0.9, ao: 0.4 });
    const scale = lathe([[0, 0.004], [0.014, 0.004], [0.0225, -0.002], [0, -0.004]], 5);
    for (let i = 0; i < 38; i++) { const t = i / 37, a = i * 2.399, r0 = 0.012 + 0.034 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.12)), k = 0.65 + 0.6 * Math.sin(Math.PI * (t * 0.8 + 0.12)); F.add(scale, { at: [Math.sin(a) * r0, 0.002 - t * 0.128, Math.cos(a) * r0], rot: [0.55 - t * 0.35, a, 0], s: [k * 0.85, 1.3, k * 1.25], paint: (x, y, z) => ({ c: mixc("#6b3f22", z > 0.006 ? "#f6efe2" : "#b27a48", smooth(0, 0.02, Math.hypot(x, z)) * (z > 0.006 ? 0.8 : 1)), r: 0.75, f: 0.3, ao: 0.45 + 0.55 * smooth(0, 0.018, Math.hypot(x, z)) }) }); }
    F.add(bowGeometry("#c8102e", false, 1, false), { at: [0, 0.012, 0.022], s: 0.05 });
    return F.build();
  }, []);
  const hull = useMemo(() => new Forge().add(new THREE.SphereGeometry(0.06, 9, 7), { s: [1, 1.4, 1], at: [0, -0.06, 0] }).build(), []);
  return <Inst key={mats.length} geometry={geo} hull={hull} mats={mats} ink={ink ? 1.2 : 0} />;
}

// ---------- fotos colgadas ----------
// Reparte n fotos entre pisos según su capacidad (resto mayor), y dentro de cada piso a la misma distancia.
export function allocatePhotos(n: number, caps: number[]) {
  const total = caps.reduce((x, y) => x + y, 0), k = Math.min(n, total), raw = caps.map((c) => (k * c) / total), out = raw.map(Math.floor);
  let left = k - out.reduce((x, y) => x + y, 0);
  raw.map((r, i) => [r - Math.floor(r), i] as const).sort((p, q) => q[0] - p[0]).forEach(([, i]) => { if (left > 0 && out[i] < caps[i]) { out[i]++; left--; } });
  return out;
}
export const dayFromUrl = (u: string) => Number(u.match(/\/api\/days\/(\d+)\//)?.[1] ?? 0);

const PHOTO_CAPS = [9, 7, 5, 4];
// el hilo cuelga entre pinza y pinza
const onString = (ti: number, a: number, n: number, a0: number) => { const t = TIERS[ti], s = Math.pow(Math.sin(((a - a0) * n) / 2), 2); return polar(t.r * 1.1 + 0.11 - s * 0.12, t.y + 0.1 - s * 0.075, a); };
const firstClip = (ti: number) => -Math.PI / 2 + (ti % 2 ? 0.35 : -0.35);
const photoSpots = (n: number) => allocatePhotos(n, PHOTO_CAPS).flatMap((c, ti) => Array.from({ length: c }, (_, j) => onString(ti, firstClip(ti) + (j / c) * Math.PI * 2, c, firstClip(ti)).add(new THREE.Vector3(0, -0.2, 0))));
const clearOf = (avoid: THREE.Vector3[], d: number) => (m: THREE.Matrix4) => { const e = m.elements; return avoid.every((q) => Math.hypot(q.x - e[12], q.y - e[13], q.z - e[14]) > d); };
function PhotoRings({ photos, ink, onPhoto }: { photos: string[]; ink: boolean; onPhoto?: (day: number) => void }) {
  const { gl } = useThree();
  const counts = useMemo(() => allocatePhotos(photos.length, PHOTO_CAPS), [photos.length]);
  const textures = useMemo(() => {
    const loader = new THREE.TextureLoader(), aniso = gl.capabilities.getMaxAnisotropy();
    return photos.slice(0, 25).map((u) => { const t = loader.load(u); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.minFilter = THREE.LinearMipmapLinearFilter; return t; });
  }, [photos, gl]);
  const at = onString, start = firstClip;
  const strings = useMemo(() => {
    const F = new Forge();
    counts.forEach((c, ti) => { if (c > 0) F.add(tube(new THREE.CatmullRomCurve3(Array.from({ length: 144 }, (_, i) => at(ti, start(ti) + (i / 144) * Math.PI * 2, c, start(ti))), true), 0.0085, 220, 5, true), { c: "#c49a63", r: 0.85, f: 0.4 }); });
    return F.build();
  }, [counts]);
  const { frame, plane } = useMemo(() => {
    const curl = (x: number, y: number) => 0.028 * (x / 0.17) ** 2 + 0.014 * (y / 0.2) ** 2; // papel apenas curvado
    const F = new Forge().add(sheet(8, 8, (u, v) => { const x = (u - 0.5) * 0.335, y = (v - 0.5) * 0.4; return [x, y, curl(x, y)]; }, 0.009), { rot: [0, 0, 0], c: "#fffdf8", r: 0.55, f: 0.25 });
    const wood = new THREE.BoxGeometry(0.016, 0.085, 0.013);
    F.add(wood, { at: [-0.004, 0.2, 0.03], rot: [-0.12, 0, 0], c: "#d9a566", r: 0.7 }).add(wood, { at: [-0.004, 0.2, 0.012], rot: [0.12, 0, 0], c: "#b98246", r: 0.7 }).add(new THREE.TorusGeometry(0.011, 0.0035, 6, 10), { at: [-0.004, 0.196, 0.022], rot: [0, Math.PI / 2, 0], c: "#b9bfc8", r: 0.3, m: 0.9 });
    const g = new THREE.PlaneGeometry(0.29, 0.29, 8, 8), p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setZ(i, curl(p.getX(i), p.getY(i) + 0.028) + 0.0062);
    return { frame: F.build(), plane: g };
  }, []);
  const shots = useMemo(() => {
    let i = 0;
    return counts.flatMap((c, ti) => Array.from({ length: c }, (_, j) => {
      const a = start(ti) + (j / c) * Math.PI * 2, p = at(ti, a, c, start(ti));
      return { i: i++, day: 0, base: new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.12, facing(p), (j % 2 ? 1 : -1) * 0.06, "YXZ")), new THREE.Vector3(1, 1, 1)) };
    })).map((q) => ({ ...q, day: dayFromUrl(photos[q.i]) }));
  }, [counts, photos]);
  // se mecen un poco: marcos en una sola malla repetida; cada foto lleva su textura
  const frames = useRef<THREE.InstancedMesh>(null), line = useRef<THREE.InstancedMesh>(null), planes = useRef<(THREE.Mesh | null)[]>([]);
  const m = useMemo(() => ({ q: new THREE.Matrix4(), r: new THREE.Matrix4(), t: new THREE.Matrix4().makeTranslation(0, -0.2, 0.012), u: new THREE.Matrix4().makeTranslation(0, 0.028, 0) }), []);
  const place = (time: number) => {
    const f = frames.current;
    if (!f) return;
    shots.forEach((s, k) => {
      m.q.copy(s.base).multiply(m.r.makeRotationZ(Math.sin(time * 0.9 + k * 1.7) * 0.035)).multiply(m.t);
      f.setMatrixAt(k, m.q);
      planes.current[k]?.matrix.multiplyMatrices(m.q, m.u);
    });
    f.instanceMatrix.needsUpdate = true;
    if (line.current && line.current.instanceMatrix !== f.instanceMatrix) line.current.instanceMatrix = f.instanceMatrix;
  };
  useLayoutEffect(() => { place(0); frames.current?.computeBoundingSphere(); });
  useFrame(({ clock }) => place(clock.elapsedTime));
  const open = (e: ThreeEvent<MouseEvent>, day: number) => { e.stopPropagation(); if (e.delta < 8) onPhoto?.(day); };
  return (
    <>
      <mesh geometry={strings} material={clay()} />
      <instancedMesh key={`m${shots.length}`} ref={frames} args={[frame, clay(), shots.length]} onClick={(e) => open(e, shots[e.instanceId ?? 0]?.day ?? 0)} />
      {ink && <instancedMesh key={`t${shots.length}`} ref={line} args={[frame, inkMaterial(1.4), shots.length]} raycast={() => null} frustumCulled={false} />}
      {shots.map((s, k) => (
        <mesh key={s.i} ref={(q) => { planes.current[k] = q; }} geometry={plane} matrixAutoUpdate={false} onClick={(e) => open(e, s.day)}>
          <meshBasicMaterial map={textures[s.i]} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

// ---------- punta del árbol ----------
// Estrella facetada: cada brazo tiene una arista central, como tallada.
function facetStar(n: number, outer: (i: number) => number, inner: number, depth: number, back = depth) {
  const P: number[] = [], ring = Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? inner : outer(i / 2); return [Math.cos(a) * r, Math.sin(a) * r, 0]; });
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; P.push(0, 0, depth, ...a, ...b, 0, 0, -back, ...b, ...a); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  return g;
}
function topperGeometry(kind: TreeConfig["topper"]) {
  const F = new Forge(), gold = { r: 0.24, m: 0.55, e: 0.13 };
  const coil = () => F.add(tube(curve(Array.from({ length: 40 }, (_, i): [number, number, number] => [Math.cos(i * 0.9) * (0.03 + i * 0.0007), -0.33 + i * 0.0042, Math.sin(i * 0.9) * (0.03 + i * 0.0007)])), 0.008, 120, 5), { c: GOLD, r: 0.3, m: 0.9 });
  if (kind === "corazon") {
    const s = new THREE.Shape(); s.moveTo(0, -0.17); s.bezierCurveTo(-0.05, -0.12, -0.2, -0.03, -0.18, 0.06); s.bezierCurveTo(-0.16, 0.15, -0.05, 0.17, 0, 0.09); s.bezierCurveTo(0.05, 0.17, 0.16, 0.15, 0.18, 0.06); s.bezierCurveTo(0.2, -0.03, 0.05, -0.12, 0, -0.17);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.075, bevelSize: 0.05, bevelSegments: 9, curveSegments: 20 }); g.center(); g.deleteAttribute("normal"); g.deleteAttribute("uv"); g.computeVertexNormals();
    F.add(g, { paint: (x, y) => ({ c: mixc("#a30f2a", "#f0405a", smooth(-0.2, 0.2, y)), r: 0.16, m: 0.15, e: 0.05 }) });
    const pts = s.getSpacedPoints(60).map((p): [number, number, number] => [p.x * 1.42, p.y * 1.42 - 0.012, 0]);
    F.add(tube(curve(pts.slice(0, 60), true), 0.012, 140, 6, true), { c: GOLD, r: 0.25, m: 0.85 }); coil();
  } else if (kind === "belen") {
    F.add(facetStar(4, (i) => (i === 2 ? 0.44 : 0.3), 0.075, 0.075), { c: "#fff2c0", r: 0.28, m: 0.35, e: 0.22 }); F.add(facetStar(4, () => 0.19, 0.05, 0.055), { rot: [0, 0, Math.PI / 4], c: "#ffd873", r: 0.28, m: 0.45, e: 0.16 });
  } else if (kind === "cristal") {
    F.add(facetStar(6, () => 0.3, 0.1, 0.06), { c: "#d3ecff", r: 0.08, m: 0.25, e: 0.09 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 2; for (const s of [-1, 1]) F.add(facetStar(2, () => 0.075, 0.016, 0.02), { at: [Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0], rot: [0, 0, a - Math.PI / 2 + s * 0.95], c: "#ffffff", r: 0.1, m: 0.2, e: 0.1 }); F.add(new THREE.IcosahedronGeometry(0.024, 0), { at: [Math.cos(a) * 0.315, Math.sin(a) * 0.315, 0], c: "#ffffff", r: 0.08, m: 0.3, e: 0.12 }); }
    coil();
  } else {
    F.add(facetStar(5, () => 0.29, 0.125, 0.085), { paint: (x, y, z) => ({ c: mixc("#f2a81d", "#ffdc62", smooth(0, 0.08, Math.abs(z)) * 0.7 + 0.3), ...gold }) });
    F.add(new THREE.TorusGeometry(0.325, 0.0125, 8, 48), { c: GOLD, r: 0.22, m: 0.9 });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + Math.PI / 2; F.add(new THREE.SphereGeometry(0.022, 10, 8), { at: [Math.cos(a) * 0.318, Math.sin(a) * 0.318, 0], c: "#ffe9a8", r: 0.2, m: 0.5, e: 0.2 }); }
    coil();
  }
  return F.build();
}

function Topper({ kind, ink }: { kind: TreeConfig["topper"]; ink: boolean }) {
  const ref = useRef<THREE.Group>(null), rays = useRef<THREE.Sprite>(null);
  const y = TREE_TOP + (kind === "lazo" ? 0.06 : 0.27);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (ref.current) { ref.current.rotation.y = Math.sin(t * 0.7) * 0.35; ref.current.position.y = y + Math.sin(t * 1.4) * 0.012; }
    if (rays.current) { rays.current.material.rotation = t * 0.12; rays.current.material.opacity = 0.34 + 0.12 * Math.sin(t * 2.1); }
  });
  const geo = useMemo(() => (kind === "lazo" ? bowGeometry("#c8102e", true, 1.5) : topperGeometry(kind)), [kind]);
  const glow = kind === "corazon" ? "#ff8a9a" : kind === "cristal" ? "#bfe0ff" : "#ffd67a", s = kind === "lazo" ? 0.4 : 1;
  return (
    <group ref={ref} position={[0, y, 0]}>
      <group scale={s}><mesh geometry={geo} material={clay()} />{ink && <Ink geometry={geo} px={1.6} />}</group>
      <sprite scale={[1.5, 1.5, 1]} position={[0, 0, -0.1]}><spriteMaterial map={glowTexture()} color={glow} transparent opacity={0.42} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></sprite>
      {kind !== "lazo" && <sprite ref={rays} scale={[1.7, 1.7, 1]} position={[0, 0, 0.02]}><spriteMaterial map={rayTexture()} color={glow} transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></sprite>}
    </group>
  );
}
let rayTex: THREE.Texture | null = null;
function rayTexture() {
  if (rayTex) return rayTex;
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!; g.translate(128, 128); g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 12; i++) { g.save(); g.rotate((i / 12) * Math.PI * 2); const L = i % 3 === 0 ? 124 : i % 3 === 1 ? 70 : 88, q = g.createLinearGradient(0, 0, L, 0); q.addColorStop(0, "rgba(255,255,255,.55)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.beginPath(); g.moveTo(0, -5); g.lineTo(L, 0); g.lineTo(0, 5); g.fill(); g.restore(); }
  return (rayTex = new THREE.CanvasTexture(c));
}

// ---------- pie del árbol ----------
function Base({ ink }: { ink: boolean }) {
  const { trunk, skirt } = useMemo(() => {
    const t = lathe([[0.2, 0], [0.165, 0.08], [0.14, 0.25], [0.125, 0.75]], 26), p = t.getAttribute("position");
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + 0.09 * Math.sin(a * 7 + p.getY(i) * 5) + 0.05 * Math.sin(a * 13); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); } t.computeVertexNormals();
    const fold = (a: number) => 0.5 + 0.5 * Math.sin(a * 11 + Math.sin(a * 3) * 0.8), rad = (a: number) => 1.3 + 0.045 * Math.sin(a * 11 + 1.2);
    const cloth = sheet(132, 9, (u, v) => { const a = u * Math.PI * 2, k = 1 - v, r = 0.14 + (rad(a) - 0.14) * k; return [Math.cos(a) * r, 0.02 + 0.15 * Math.pow(1 - k, 1.6) + 0.055 * fold(a) * k * (0.35 + 0.65 * k), -Math.sin(a) * r]; }, 0.012, true);
    const top = (r: number, a: number) => { const k = (r - 0.14) / (rad(a) - 0.14); return 0.02 + 0.15 * Math.pow(1 - k, 1.6) + 0.055 * fold(a) * k * (0.35 + 0.65 * k); };
    const S2 = new Forge().add(cloth, { paint: (x, y, z) => { const a = Math.atan2(-z, x), r = Math.hypot(x, z), f = fold(a); return { c: mixc("#7d0a1e", "#cc1630", 0.2 + 0.8 * f), r: 0.9, f: 0.8, ao: (0.45 + 0.55 * smooth(0.15, 0.75, r)) * (0.7 + 0.3 * f) }; } });
    // galones y estrellas bordadas en oro
    for (const [r, w] of [[1.13, 0.011], [0.8, 0.008]]) S2.add(tube(new THREE.CatmullRomCurve3(Array.from({ length: 132 }, (_, i) => { const a = (i / 132) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * r, top(r, a) + 0.009, -Math.sin(a) * r); }), true), w, 198, 4, true), { c: "#f0c25a", r: 0.35, m: 0.5, f: 0.4 });
    const star = new THREE.Shape(); for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, q = k % 2 ? 0.022 : k % 4 ? 0.042 : 0.074; star[k ? "lineTo" : "moveTo"](Math.sin(a) * q, Math.cos(a) * q); } star.closePath();
    const sg = new THREE.ExtrudeGeometry(star, { depth: 0.004, bevelEnabled: false });
    for (let i = 0; i < 22; i++) { const a = ((i + 0.27) / 22) * Math.PI * 2, r = 0.965, slope = (top(r + 0.06, a) - top(r - 0.06, a)) / 0.12, side = (top(r, a + 0.07) - top(r, a - 0.07)) / (0.14 * r); S2.add(sg, { matrix: new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * r, top(r, a) + 0.012, -Math.sin(a) * r), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-slope * Math.cos(a) + side * Math.sin(a), 1, slope * Math.sin(a) + side * Math.cos(a)).normalize()), new THREE.Vector3(1, 1, 1)), c: "#f3cb6a", r: 0.35, m: 0.5, f: 0.4 }); }
    // ribete de borreguito: rizos redondos con surcos (ondas periódicas, sin costura)
    const TS = LITE ? 180 : 260, TR = 9, trim = new THREE.TorusGeometry(1.3, 0.07, TR, TS), q = trim.getAttribute("position"), n = new THREE.Vector3();
    trim.rotateX(-Math.PI / 2);
    const curl = (a: number, v: number) => 0.026 * Math.sqrt(Math.abs(Math.sin(a * 21 + Math.sin(a * 5) * 1.4 + v * 0.8))) + 0.02 * Math.sqrt(Math.abs(Math.sin(a * 34 - v * 1.7 + Math.sin(a * 9) * 1.1 + 1))) - 0.026;
    for (let i = 0; i < q.count; i++) { const a = ((i % (TS + 1)) / TS) * Math.PI * 2, v = (Math.floor(i / (TS + 1)) / TR) * Math.PI * 2; n.fromBufferAttribute(trim.getAttribute("normal"), i); const k = curl(a, v); q.setXYZ(i, q.getX(i) * (rad(a) / 1.3) + n.x * k, Math.max(0.004, q.getY(i) + 0.052 + 0.02 * fold(a) + n.y * k), q.getZ(i) * (rad(a) / 1.3) + n.z * k); }
    trim.computeVertexNormals();
    const tn = trim.getAttribute("normal"), o = new THREE.Vector3(), join = (i: number, j: number) => { n.fromBufferAttribute(tn, i).add(o.fromBufferAttribute(tn, j)).normalize(); tn.setXYZ(i, n.x, n.y, n.z); tn.setXYZ(j, n.x, n.y, n.z); };
    for (let i = 0; i <= TS; i++) join(i, TR * (TS + 1) + i);
    for (let j = 0; j <= TR; j++) join(j * (TS + 1), j * (TS + 1) + TS);
    S2.add(trim, { paint: (x, y, z) => ({ c: "#fffaf2", r: 0.95, f: 0.9, ao: (0.5 + 0.5 * smooth(0, 0.1, y)) * (0.74 + 0.26 * smooth(-0.012, 0.012, curl(Math.atan2(-z, x), 1.6))) }) });
    return { trunk: new Forge().add(t, { paint: (x, y, z) => ({ c: mixc("#4a2a18", "#8a5633", 0.5 + 0.5 * Math.sin(Math.atan2(x, z) * 7 + y * 5)), r: 0.9, ao: 0.35 + 0.4 * smooth(0.5, 0.1, y) }) }).build(), skirt: S2.build() };
  }, []);
  return (
    <>
      <mesh geometry={trunk} material={clay()} />
      <mesh geometry={skirt} material={clay()} />
      {ink && <Ink geometry={skirt} px={1.4} />}
    </>
  );
}

export default function ChristmasTree({ config, photos = [], ink = true, onPhoto }: { config: TreeConfig; photos?: string[]; ink?: boolean; onPhoto?: (day: number) => void }) {
  const ribbon = RIBBONS[config.ribbon]?.color ?? "#e3b740";
  // lazos: del color de la cinta (con cinta dorada, lazos rojos clásicos)
  const bowColor = config.ribbon === "dorado" ? "#c8102e" : ribbon;
  const has = (e: TreeConfig["extras"][number]) => config.extras.includes(e);
  const hung = has("polaroids") ? photos.length : 0, avoid = useMemo(() => photoSpots(hung), [hung]);
  return (
    <group>
      <Base ink={ink} />
      <Foliage snow={has("nieve")} ink={ink} />
      <Ornaments cfg={config} ink={ink} avoid={avoid} />
      {has("guirnalda") && <Garland ink={ink} color={ribbon} />}
      {has("lazos") && <Bows ink={ink} color={bowColor} avoid={avoid} />}
      {has("bastones") && <CandyCanes ink={ink} avoid={avoid} />}
      {has("pinas") && <PineCones ink={ink} avoid={avoid} />}
      {has("polaroids") && photos.length > 0 && <PhotoRings photos={photos} ink={ink} onPhoto={onPhoto} />}
      <TreeLights key={config.lights} mode={config.lights} />
      <Topper kind={config.topper} ink={ink} />
    </group>
  );
}
export { INK };
