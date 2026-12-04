"use client";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Outlines } from "@react-three/drei";
import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { glowTexture, rng, stripeTexture } from "./textures";
import { LIGHTS, PALETTES, RIBBONS, type TreeConfig } from "@/lib/tree";

// Árbol estilo dibujo animado: pisos redondeados con bordes festoneados, sombreado plano (toon)
// y contorno de tinta opcional.

export const INK = "#2b1a12";

// ---- sombreado plano en 3 tonos ----
let gradient: THREE.DataTexture | null = null;
export function toonGradient() {
  if (gradient) return gradient;
  const data = new Uint8Array([90, 90, 90, 255, 170, 170, 170, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}
const toonCache = new Map<string, THREE.MeshToonMaterial>();
export function toon(color: string, extra?: Partial<THREE.MeshToonMaterialParameters>) {
  const key = color + JSON.stringify(extra ?? {});
  let m = toonCache.get(key);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color, gradientMap: toonGradient(), ...extra });
    toonCache.set(key, m);
  }
  return m;
}

// ---- forma del árbol ----
type Tier = { yTop: number; yBot: number; rTop: number; rBot: number; n: number; droop: number; rot: number };

function buildTiers(): Tier[] {
  const r = rng(12);
  const count = 6;
  const tiers: Tier[] = [];
  for (let i = 0; i < count; i++) {
    const f = i / (count - 1);
    const yBot = 0.45 + f * 2.3;
    const rBot = 1.42 - f * 1.02;
    const last = i === count - 1;
    tiers.push({
      yBot,
      yTop: yBot + (last ? 0.78 : 0.86 - f * 0.22),
      rBot,
      rTop: last ? 0.01 : rBot * 0.3,
      n: Math.round(6 + rBot * 3.2),
      droop: 0.1 + rBot * 0.04,
      rot: r() * Math.PI * 2,
    });
  }
  return tiers;
}
export const TIERS = buildTiers();
export const TREE_TOP = TIERS[TIERS.length - 1].yTop;

// Borde festoneado: las puntas sobresalen y caen un poco.
const wave = (t: Tier, a: number) => 0.5 + 0.5 * Math.cos(t.n * (a - t.rot));
const rimR = (t: Tier, a: number) => t.rBot * (1 + 0.08 * wave(t, a));
const rimY = (t: Tier, a: number) => t.yBot - t.droop * wave(t, a);

function tierGeometry(t: Tier, uptoRow = 1, grow = 1, kStart = 0) {
  const segs = 120, rows = 10, under = 4;
  const pos: number[] = [];
  const idx: number[] = [];
  const ring = (rr: number, yy: number, a: number) => pos.push(rr * Math.cos(a), yy, -rr * Math.sin(a));
  // cara exterior (de la cima al borde)
  for (let row = 0; row <= rows; row++) {
    const k = kStart + (row / rows) * (uptoRow - kStart);
    for (let s = 0; s <= segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const rb = rimR(t, a) * grow;
      const rr = t.rTop + (rb - t.rTop) * Math.pow(k, 0.8) * (1 + 0.06 * Math.sin(Math.PI * k));
      const yy = t.yTop + (rimY(t, a) - t.yTop) * k;
      ring(rr, yy, a);
    }
  }
  // parte de abajo (cierra el piso hacia el tronco)
  if (uptoRow === 1 && kStart === 0) {
    for (let row = 1; row <= under; row++) {
      const k = row / under;
      for (let s = 0; s <= segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        const rr = rimR(t, a) * grow * (1 - k * 0.92);
        const yy = rimY(t, a) + (t.yBot + 0.12 - rimY(t, a)) * k;
        ring(rr, yy, a);
      }
    }
  }
  const totalRows = rows + (uptoRow === 1 && kStart === 0 ? under : 0);
  for (let row = 0; row < totalRows; row++) {
    for (let s = 0; s < segs; s++) {
      const a = row * (segs + 1) + s, b = a + segs + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g = mergeVertices(g);
  g.computeVertexNormals();
  return g;
}

// Radio de la superficie visible del árbol a una altura y en el ángulo a.
export function surfaceAt(y: number, a: number) {
  let best = 0.05;
  for (const t of TIERS) {
    const yb = rimY(t, a);
    if (y > t.yTop || y < yb) continue;
    const k = (t.yTop - y) / (t.yTop - yb);
    const rr = t.rTop + (rimR(t, a) - t.rTop) * Math.pow(k, 0.8) * (1 + 0.06 * Math.sin(Math.PI * k));
    best = Math.max(best, rr);
  }
  return best;
}

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpV = new THREE.Vector3();
const tmpS = new THREE.Vector3();
const tmpC = new THREE.Color();

function Foliage({ snow, ink }: { snow: boolean; ink: boolean }) {
  const geos = useMemo(() => TIERS.map((t) => tierGeometry(t)), []);
  // nieve como glaseado en el borde de cada piso
  const snowGeos = useMemo(() => TIERS.map((t) => tierGeometry({ ...t, yBot: t.yBot + 0.01 }, 1, 1.02, 0.86)), []);
  return (
    <>
      {geos.map((g, i) => (
        <mesh key={i} geometry={g} material={toon(i % 2 ? "#2f8a4c" : "#2a7d45")}>
          {ink && <Outlines thickness={3} color={INK} />}
        </mesh>
      ))}
      {snow &&
        snowGeos.map((g, i) => (
          <mesh key={`s${i}`} geometry={g} material={toon("#ffffff", { side: THREE.DoubleSide })}>
            {ink && <Outlines thickness={1.8} color={INK} />}
          </mesh>
        ))}
    </>
  );
}

function Ornaments({ cfg, ink }: { cfg: TreeConfig; ink: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const shineRef = useRef<THREE.InstancedMesh>(null);
  // Bolas colgando de las puntas del festón de cada piso.
  const items = useMemo(() => {
    const r = rng(5);
    const colors = PALETTES[cfg.palette].colors;
    const out: { p: THREE.Vector3; s: number; color: string; shine: boolean }[] = [];
    TIERS.forEach((t, ti) => {
      for (let k = 0; k < t.n; k++) {
        if (r() < 0.18) continue;
        const a = t.rot + (k / t.n) * Math.PI * 2;
        const rr = rimR(t, a) * 0.98;
        const s = 0.075 + r() * 0.03 - ti * 0.006;
        out.push({
          p: new THREE.Vector3(rr * Math.cos(a), rimY(t, a) - s * 1.05, -rr * Math.sin(a)),
          s,
          color: colors[Math.floor(r() * colors.length)],
          shine: cfg.finish === "brillo" ? true : cfg.finish === "mate" ? false : r() > 0.5,
        });
      }
      // a media altura del piso, entre las puntas
      const m = Math.max(3, Math.round(t.n * 0.7));
      for (let k = 0; k < m; k++) {
        if (ti === TIERS.length - 1 && k % 2) continue;
        const a = t.rot + ((k + 0.5) / m) * Math.PI * 2 + (r() - 0.5) * 0.3;
        const kk = 0.55 + r() * 0.15;
        const rr = t.rTop + (rimR(t, a) - t.rTop) * Math.pow(kk, 0.8);
        const s = 0.07 + r() * 0.03 - ti * 0.005;
        out.push({
          p: new THREE.Vector3((rr + s * 0.55) * Math.cos(a), t.yTop + (rimY(t, a) - t.yTop) * kk, -(rr + s * 0.55) * Math.sin(a)),
          s,
          color: colors[Math.floor(r() * colors.length)],
          shine: cfg.finish === "brillo" ? true : cfg.finish === "mate" ? false : r() > 0.5,
        });
      }
    });
    return out;
  }, [cfg.palette, cfg.finish]);

  useLayoutEffect(() => {
    const m = ref.current, sh = shineRef.current;
    if (!m || !sh) return;
    let j = 0;
    items.forEach((o, i) => {
      tmpM.compose(o.p, tmpQ.identity(), tmpS.setScalar(o.s));
      m.setMatrixAt(i, tmpM);
      m.setColorAt(i, tmpC.set(o.color));
      if (o.shine) {
        // brillito de caricatura en la parte de arriba de la bola, hacia fuera del árbol
        const out = tmpV.set(o.p.x, 0, o.p.z).normalize();
        const pos = o.p.clone().addScaledVector(out, o.s * 0.78).add(new THREE.Vector3(0, o.s * 0.42, 0));
        tmpM.compose(pos, tmpQ.identity(), tmpS.set(o.s * 0.22, o.s * 0.3, o.s * 0.22));
        sh.setMatrixAt(j++, tmpM);
      }
    });
    sh.count = j;
    m.instanceMatrix.needsUpdate = true;
    sh.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [items]);

  const sphere = useMemo(() => new THREE.SphereGeometry(1, 28, 20), []);
  const shineMat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }), []);
  return (
    <>
      <instancedMesh key={`o${items.length}`} ref={ref} args={[sphere, toon("#ffffff"), items.length]}>
        {ink && <Outlines thickness={2.2} color={INK} />}
      </instancedMesh>
      <instancedMesh key={`s${items.length}`} ref={shineRef} args={[sphere, shineMat, items.length]} />
    </>
  );
}

function TreeLights({ mode }: { mode: TreeConfig["lights"] }) {
  const colors = LIGHTS[mode].colors;
  // Hilos de luces siguiendo el borde de los pisos.
  const pts = useMemo(() => {
    const out: THREE.Vector3[] = [];
    TIERS.forEach((t, ti) => {
      if (ti === TIERS.length - 1) return;
      const n = Math.round(t.rBot * 22);
      for (let k = 0; k < n; k++) {
        const a = t.rot + 0.35 + (k / n) * Math.PI * 2;
        const rr = rimR(t, a) * 0.99;
        out.push(new THREE.Vector3(rr * Math.cos(a), rimY(t, a) + 0.05, -rr * Math.sin(a)));
      }
    });
    return out;
  }, []);
  const { geo, base, phase } = useMemo(() => {
    const r = rng(17);
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const base = new Float32Array(pts.length * 3);
    const phase = pts.map(() => r() * Math.PI * 2);
    pts.forEach((_, i) => {
      tmpC.set(colors[i % Math.max(1, colors.length)] ?? "#fff");
      base.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
    });
    g.setAttribute("color", new THREE.BufferAttribute(base.slice(), 3));
    return { geo: g, base, phase };
  }, [pts, colors]);
  const glowMat = useMemo(
    () => new THREE.PointsMaterial({ size: 0.3, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    [],
  );
  const bulbRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = bulbRef.current;
    if (!m) return;
    pts.forEach((p, i) => {
      tmpM.compose(p, tmpQ.identity(), tmpS.set(0.022, 0.032, 0.022));
      m.setMatrixAt(i, tmpM);
      m.setColorAt(i, tmpC.setRGB(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]));
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [pts, base]);
  useFrame(({ clock }) => {
    const attr = geo.getAttribute("color") as THREE.BufferAttribute;
    const t = clock.elapsedTime;
    for (let i = 0; i < pts.length; i++) {
      const k = 0.5 + 0.5 * Math.sin(t * 2 + phase[i]);
      attr.setXYZ(i, base[i * 3] * k, base[i * 3 + 1] * k, base[i * 3 + 2] * k);
    }
    attr.needsUpdate = true;
  });
  if (!colors.length) return null;
  return (
    <>
      <instancedMesh ref={bulbRef} args={[undefined, undefined, pts.length]}>
        <sphereGeometry args={[1, 10, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <points geometry={geo} material={glowMat} />
    </>
  );
}

function helixCurve(turns: number, phase: number, out = 1.04) {
  const pts: THREE.Vector3[] = [];
  const n = 260;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const y = 0.55 + t * (TREE_TOP - 0.95);
    const a = phase + t * turns * Math.PI * 2;
    const rr = surfaceAt(y, a) * out + 0.02;
    pts.push(new THREE.Vector3(Math.cos(a) * rr, y, -Math.sin(a) * rr));
  }
  return new THREE.CatmullRomCurve3(pts);
}

function Garland({ ink, color }: { ink: boolean; color: string }) {
  const geo = useMemo(() => new THREE.TubeGeometry(helixCurve(3.2, 2.2, 1.0), 600, 0.028, 8, false), []);
  return (
    <mesh geometry={geo} material={toon(color)}>
      {ink && <Outlines thickness={2} color={INK} />}
    </mesh>
  );
}

export function Bow({ color = "#c8102e", scale = 1, ink }: { color?: string; scale?: number; ink: boolean }) {
  const mat = toon(color);
  const o = ink ? <Outlines thickness={1.4} color={INK} /> : null;
  return (
    <group scale={scale}>
      <mesh position={[-0.055, 0.012, 0]} rotation={[0, 0, 0.35]} scale={[1, 0.62, 0.5]} material={mat}>
        <torusGeometry args={[0.045, 0.02, 10, 24]} />
        {o}
      </mesh>
      <mesh position={[0.055, 0.012, 0]} rotation={[0, 0, -0.35]} scale={[1, 0.62, 0.5]} material={mat}>
        <torusGeometry args={[0.045, 0.02, 10, 24]} />
        {o}
      </mesh>
      <mesh material={mat}>
        <sphereGeometry args={[0.026, 12, 10]} />
        {o}
      </mesh>
      <mesh position={[-0.028, -0.065, 0]} rotation={[0, 0, -0.35]} material={mat}>
        <boxGeometry args={[0.026, 0.1, 0.01]} />
        {o}
      </mesh>
      <mesh position={[0.028, -0.065, 0]} rotation={[0, 0, 0.35]} material={mat}>
        <boxGeometry args={[0.026, 0.1, 0.01]} />
        {o}
      </mesh>
    </group>
  );
}

const facing = (p: THREE.Vector3) => Math.atan2(p.x, p.z);

// Puntos sobre la superficie de los pisos, para lazos, bastones, piñas y fotos.
function tierPoints(seed: number, n: number, minDist: number, k = 0.55) {
  const r = rng(seed);
  const pts: THREE.Vector3[] = [];
  let tries = 0;
  while (pts.length < n && tries < n * 80) {
    tries++;
    const t = TIERS[Math.floor(r() * (TIERS.length - 1))];
    const a = r() * Math.PI * 2;
    const kk = k + (r() - 0.5) * 0.2;
    const rr = (t.rTop + (rimR(t, a) - t.rTop) * Math.pow(kk, 0.8)) * 1.06 + 0.02;
    const p = new THREE.Vector3(rr * Math.cos(a), t.yTop + (rimY(t, a) - t.yTop) * kk, -rr * Math.sin(a));
    if (pts.every((q) => q.distanceTo(p) > minDist)) pts.push(p);
  }
  return pts;
}

function Bows({ ink, color }: { ink: boolean; color: string }) {
  const pts = useMemo(() => tierPoints(23, 12, 0.55), []);
  return (
    <>
      {pts.map((p, i) => (
        <group key={i} position={p} rotation={[-0.35, facing(p), 0]}>
          <Bow ink={ink} color={color} />
        </group>
      ))}
    </>
  );
}

function CandyCanes({ ink }: { ink: boolean }) {
  const pts = useMemo(() => tierPoints(31, 10, 0.55, 0.7), []);
  const geo = useMemo(() => {
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.17, 0),
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(0.015, 0.065, 0),
      new THREE.Vector3(0.055, 0.08, 0),
      new THREE.Vector3(0.085, 0.055, 0),
      new THREE.Vector3(0.09, 0.02, 0),
    ]);
    return new THREE.TubeGeometry(path, 40, 0.016, 10, false);
  }, []);
  const mat = useMemo(() => {
    const t = stripeTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(1, 4);
    return new THREE.MeshToonMaterial({ map: t, gradientMap: toonGradient() });
  }, []);
  return (
    <>
      {pts.map((p, i) => (
        <mesh key={i} geometry={geo} material={mat} position={p} rotation={[0, facing(p) + Math.PI / 2, 0]}>
          {ink && <Outlines thickness={1.4} color={INK} />}
        </mesh>
      ))}
    </>
  );
}

function PineCones({ ink }: { ink: boolean }) {
  const pts = useMemo(() => tierPoints(57, 10, 0.55, 0.62), []);
  const geo = useMemo(() => {
    const prof: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      prof.push(new THREE.Vector2(Math.sin(Math.PI * t) * 0.045 * (1 - 0.3 * t), -t * 0.13));
    }
    return new THREE.LatheGeometry(prof, 12);
  }, []);
  return (
    <>
      {pts.map((p, i) => (
        <mesh key={i} geometry={geo} position={p} material={toon("#8a5a32")}>
          {ink && <Outlines thickness={1.4} color={INK} />}
        </mesh>
      ))}
    </>
  );
}

// Reparte n fotos entre pisos según su capacidad (resto mayor), y dentro de cada piso a la misma distancia.
export function allocatePhotos(n: number, caps: number[]) {
  const total = caps.reduce((x, y) => x + y, 0);
  const k = Math.min(n, total);
  const raw = caps.map((c) => (k * c) / total);
  const out = raw.map(Math.floor);
  let left = k - out.reduce((x, y) => x + y, 0);
  raw.map((r, i) => [r - Math.floor(r), i] as const).sort((p, q) => q[0] - p[0]).forEach(([, i]) => {
    if (left > 0 && out[i] < caps[i]) { out[i]++; left--; }
  });
  return out;
}

export const dayFromUrl = (u: string) => Number(u.match(/\/api\/days\/(\d+)\//)?.[1] ?? 0);

// Guirnaldas de fotos: un hilo alrededor de cada piso con polaroids colgando por fuera (hasta 25).
const PHOTO_CAPS = [9, 7, 5, 4];
function PhotoRings({ photos, ink, onPhoto }: { photos: string[]; ink: boolean; onPhoto?: (day: number) => void }) {
  const { gl } = useThree();
  const counts = useMemo(() => allocatePhotos(photos.length, PHOTO_CAPS), [photos.length]);
  const textures = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const aniso = gl.capabilities.getMaxAnisotropy();
    return photos.slice(0, 25).map((u) => {
      const t = loader.load(u);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = aniso;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      return t;
    });
  }, [photos, gl]);
  const strings = useMemo(
    () =>
      PHOTO_CAPS.map((_, ti) => {
        const t = TIERS[ti];
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 96; i++) {
          const a = (i / 96) * Math.PI * 2;
          const r = rimR(t, a) * 1.1 + 0.03;
          pts.push(new THREE.Vector3(Math.cos(a) * r, rimY(t, a) + 0.02, -Math.sin(a) * r));
        }
        return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, 0.007, 5, true);
      }),
    [],
  );
  let idx = 0;
  return (
    <>
      {strings.map((g, ti) => (counts[ti] > 0 ? <mesh key={`s${ti}`} geometry={g} material={toon("#b08a5a")} /> : null))}
      {counts.flatMap((c, ti) => {
        const t = TIERS[ti];
        return Array.from({ length: c }, (_, j) => {
          const i = idx++;
          // la primera foto de cada piso mira hacia la cámara inicial (frente = +z)
          const a = -Math.PI / 2 + (ti % 2 ? 0.35 : -0.35) + (j / c) * Math.PI * 2;
          const r = rimR(t, a) * 1.1 + 0.03;
          const p = new THREE.Vector3(Math.cos(a) * r, rimY(t, a) - 0.17, -Math.sin(a) * r);
          const day = dayFromUrl(photos[i]);
          return (
            <group
              key={`p${i}`}
              position={p}
              rotation={[-0.1, facing(p), (j % 2 ? 1 : -1) * 0.07]}
              onClick={(e) => {
                e.stopPropagation();
                if (e.delta < 8) onPhoto?.(day);
              }}
            >
              {/* pinza de madera */}
              <mesh position={[0, 0.19, 0.012]} material={toon("#c8955a")}>
                <boxGeometry args={[0.03, 0.06, 0.02]} />
              </mesh>
              <mesh material={toon("#fbfaf7")}>
                <boxGeometry args={[0.32, 0.385, 0.012]} />
                {ink && <Outlines thickness={1.6} color={INK} />}
              </mesh>
              <mesh position={[0, 0.03, 0.0075]}>
                <planeGeometry args={[0.275, 0.275]} />
                <meshBasicMaterial map={textures[i]} toneMapped={false} />
              </mesh>
            </group>
          );
        });
      })}
    </>
  );
}

function starShape(points: number, outer: number, inner: number, stretchDown = 1) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    let rr = i % 2 === 0 ? outer : inner;
    if (i % 2 === 0 && Math.abs(Math.sin(a) + 1) < 0.01) rr *= stretchDown;
    const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

function heartShape() {
  const s = new THREE.Shape();
  s.moveTo(0, -0.17);
  s.bezierCurveTo(-0.05, -0.12, -0.2, -0.03, -0.18, 0.06);
  s.bezierCurveTo(-0.16, 0.15, -0.05, 0.17, 0, 0.09);
  s.bezierCurveTo(0.05, 0.17, 0.16, 0.15, 0.18, 0.06);
  s.bezierCurveTo(0.2, -0.03, 0.05, -0.12, 0, -0.17);
  return s;
}

function Topper({ kind, ink }: { kind: TreeConfig["topper"]; ink: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = Math.sin(clock.elapsedTime * 0.8) * 0.4;
      ref.current.position.y = TREE_TOP + 0.2 + Math.sin(clock.elapsedTime * 1.6) * 0.02;
    }
  });
  const geo = useMemo(() => {
    if (kind === "lazo") return null;
    const shape =
      kind === "corazon" ? heartShape() : kind === "belen" ? starShape(4, 0.19, 0.05, 2) : kind === "cristal" ? starShape(8, 0.21, 0.1) : starShape(5, 0.25, 0.11);
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.025, bevelSegments: 4 });
    g.center();
    return g;
  }, [kind]);
  const color = kind === "corazon" ? "#d7263d" : kind === "cristal" ? "#bfe3ff" : kind === "belen" ? "#fff0b8" : "#ffcc33";
  const glow = kind === "corazon" ? "#ff8a9a" : kind === "cristal" ? "#cfe8ff" : "#ffe08a";
  return (
    <group ref={ref} position={[0, TREE_TOP + 0.2, 0]}>
      {kind === "lazo" ? (
        <Bow scale={2.7} ink={ink} />
      ) : (
        <mesh geometry={geo!} material={toon(color, { emissive: color, emissiveIntensity: 0.25 })}>
          {ink && <Outlines thickness={2} color={INK} />}
        </mesh>
      )}
      <sprite scale={[1.1, 1.1, 1]} position={[0, 0, -0.08]}>
        <spriteMaterial map={glowTexture()} color={glow} transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  );
}

function Base({ ink }: { ink: boolean }) {
  return (
    <>
      <mesh position={[0, 0.3, 0]} material={toon("#7a4a2a")}>
        <cylinderGeometry args={[0.13, 0.17, 0.6, 16]} />
        {ink && <Outlines thickness={2.2} color={INK} />}
      </mesh>
      {/* falda roja con borde blanco esponjoso */}
      <mesh position={[0, 0.03, 0]} material={toon("#c8102e")}>
        <cylinderGeometry args={[1.2, 1.25, 0.05, 64]} />
        {ink && <Outlines thickness={1.8} color={INK} />}
      </mesh>
      <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} material={toon("#ffffff")}>
        <torusGeometry args={[1.25, 0.075, 12, 72]} />
        {ink && <Outlines thickness={1.8} color={INK} />}
      </mesh>
    </>
  );
}

export default function ChristmasTree({ config, photos = [], ink = true, onPhoto }: { config: TreeConfig; photos?: string[]; ink?: boolean; onPhoto?: (day: number) => void }) {
  const ribbon = RIBBONS[config.ribbon]?.color ?? "#e3b740";
  // lazos: del color de la cinta (con cinta dorada, lazos rojos clásicos)
  const bowColor = config.ribbon === "dorado" ? "#c8102e" : ribbon;
  const has = (e: TreeConfig["extras"][number]) => config.extras.includes(e);
  return (
    <group>
      <Base ink={ink} />
      <Foliage snow={has("nieve")} ink={ink} />
      <Ornaments cfg={config} ink={ink} />
      {has("guirnalda") && <Garland ink={ink} color={ribbon} />}
      {has("lazos") && <Bows ink={ink} color={bowColor} />}
      {has("bastones") && <CandyCanes ink={ink} />}
      {has("pinas") && <PineCones ink={ink} />}
      {has("polaroids") && photos.length > 0 && <PhotoRings photos={photos} ink={ink} onPhoto={onPhoto} />}
      <TreeLights key={config.lights} mode={config.lights} />
      <Topper kind={config.topper} ink={ink} />
    </group>
  );
}
