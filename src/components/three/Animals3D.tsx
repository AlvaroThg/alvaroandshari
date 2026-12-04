"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Outlines } from "@react-three/drei";
import * as THREE from "three";
import { INK, toon, toonGradient } from "./ChristmasTree";
import { rng } from "./textures";

// Animales y personajes en estilo dibujo (formas simples + sombreado plano), con animaciones en reposo.
type V3 = [number, number, number];
const o = (ink: boolean, px = 1.6) => (ink ? <Outlines thickness={px} color={INK} /> : null);

function patternMat(kind: "tortie" | "tabby" | "shell" | "seashell", seed: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const r = rng(seed);
  if (kind === "tortie") {
    g.fillStyle = "#231a16";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 26; i++) {
      g.fillStyle = ["#b5651d", "#d98e3a", "#7a4520", "#c27a35"][Math.floor(r() * 4)];
      g.beginPath();
      g.ellipse(r() * 256, r() * 256, 10 + r() * 30, 6 + r() * 18, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
  } else if (kind === "tabby") {
    g.fillStyle = "#e8892c";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#c06a1c";
    for (let y = 8; y < 256; y += 30) g.fillRect(0, y, 256, 10);
  } else {
    const sea = kind === "seashell";
    g.fillStyle = sea ? "#2f8f7c" : "#7a6a3a";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = sea ? "#1d6457" : "#4f4424";
    g.lineWidth = 6;
    for (let y = 0; y < 256; y += 56)
      for (let x = (y / 56) % 2 ? 28 : 0; x < 256; x += 56) {
        g.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          g.lineTo(x + Math.cos(a) * 24, y + Math.sin(a) * 24);
        }
        g.closePath();
        g.stroke();
      }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshToonMaterial({ map: t, gradientMap: toonGradient() });
}

// ---------- Gatos ----------
export type CatCoat = "tortie" | "orange" | "black" | "siamese";
const EYES: Record<CatCoat, string> = { tortie: "#d9c22a", orange: "#c9a227", black: "#e8c51e", siamese: "#3d8fe0" };

export function Cat({ position, rot = 0, scale = 1, coat, pose = "sit", ink, seed = 1 }: { position: V3; rot?: number; scale?: number; coat: CatCoat; pose?: "sit" | "lie"; ink: boolean; seed?: number }) {
  const tail = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const fur = useMemo(
    () => (coat === "tortie" ? patternMat("tortie", seed) : coat === "orange" ? patternMat("tabby", seed) : toon(coat === "black" ? "#1e1e24" : "#efe2cc")),
    [coat, seed],
  );
  const point = coat === "siamese" ? toon("#4b3424") : fur;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed;
    if (tail.current) tail.current.rotation.y = Math.sin(t * 1.3) * 0.35;
    if (body.current) body.current.scale.y = 1 + Math.sin(t * 2) * 0.015;
  });
  const lie = pose === "lie";
  const tailGeo = useMemo(() => {
    const pts = lie
      ? [new THREE.Vector3(0, 0.1, -0.28), new THREE.Vector3(0.08, 0.05, -0.42), new THREE.Vector3(0.2, 0.03, -0.5)]
      : [new THREE.Vector3(0, 0.08, -0.16), new THREE.Vector3(0.16, 0.04, -0.12), new THREE.Vector3(0.2, 0.03, 0.06)];
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.032, 8);
  }, [lie]);
  const head: V3 = lie ? [0, 0.3, 0.26] : [0, 0.5, 0.06];
  return (
    <group position={position} rotation={[0, rot, 0]} scale={scale}>
      <group ref={body}>
        <mesh position={lie ? [0, 0.15, 0] : [0, 0.22, 0]} scale={lie ? [0.19, 0.15, 0.33] : [0.2, 0.24, 0.18]} material={fur}>
          <sphereGeometry args={[1, 24, 18]} />{o(ink)}
        </mesh>
        {/* patas delanteras */}
        {[-0.06, 0.06].map((x) => (
          <mesh key={x} position={lie ? [x, 0.05, 0.32] : [x, 0.1, 0.11]} rotation={lie ? [Math.PI / 2, 0, 0] : [0, 0, 0]} material={coat === "siamese" ? point : fur}>
            <cylinderGeometry args={[0.035, 0.035, lie ? 0.18 : 0.2, 10]} />{o(ink, 1.2)}
          </mesh>
        ))}
        <group position={head}>
          <mesh scale={[0.135, 0.12, 0.12]} material={fur}><sphereGeometry args={[1, 24, 18]} />{o(ink)}</mesh>
          {coat === "siamese" && <mesh position={[0, -0.02, 0.06]} scale={[0.09, 0.08, 0.07]} material={point}><sphereGeometry args={[1, 16, 12]} /></mesh>}
          {coat === "tortie" && <mesh position={[0, 0.05, 0.1]} scale={[0.02, 0.05, 0.02]} material={toon("#d98e3a")}><sphereGeometry args={[1, 8, 6]} /></mesh>}
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * 0.07, 0.11, 0]} rotation={[0, 0, -sx * 0.35]} material={point}>
              <coneGeometry args={[0.045, 0.09, 10]} />{o(ink, 1.2)}
            </mesh>
          ))}
          {[-1, 1].map((sx) => (
            <group key={`e${sx}`} position={[sx * 0.047, 0.015, 0.105]}>
              <mesh material={toon(EYES[coat])}><sphereGeometry args={[0.022, 12, 10]} /></mesh>
              <mesh position={[0, 0, 0.017]} scale={[0.35, 1, 0.5]} material={toon("#111")}><sphereGeometry args={[0.015, 8, 8]} /></mesh>
            </group>
          ))}
          <mesh position={[0, -0.03, 0.12]} material={toon("#e98a9a")}><sphereGeometry args={[0.012, 8, 6]} /></mesh>
        </group>
      </group>
      <group ref={tail}>
        <mesh geometry={tailGeo} material={coat === "siamese" ? point : fur}>{o(ink, 1.2)}</mesh>
      </group>
    </group>
  );
}

// ---------- Perros ----------
export function Dog({ position, rot = 0, scale = 1, coat, ink, seed = 1 }: { position: V3; rot?: number; scale?: number; coat: "whitebrown" | "rottie"; ink: boolean; seed?: number }) {
  const tail = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed;
    if (tail.current) tail.current.rotation.z = Math.sin(t * (coat === "rottie" ? 4 : 9)) * 0.5;
    if (headRef.current) headRef.current.rotation.z = Math.sin(t * 0.7) * 0.12;
  });
  const rot2 = coat === "rottie";
  const base = toon(rot2 ? "#1d1916" : "#f7f3ec");
  const accent = toon(rot2 ? "#cf9f70" : "#a0683a"); // fuego claro (rottie) / café (perrita blanca)
  const slim = rot2 ? 0.86 : 1;
  return (
    <group position={position} rotation={[0, rot, 0]} scale={scale}>
      <mesh position={[0, 0.27, -0.02]} rotation={[0.25, 0, 0]} scale={[0.19 * slim, 0.27, 0.22]} material={base}><sphereGeometry args={[1, 24, 18]} />{o(ink)}</mesh>
      {/* pecho / lomo */}
      {rot2 ? (
        <mesh position={[0, 0.28, 0.13]} scale={[0.12, 0.14, 0.08]} material={accent}><sphereGeometry args={[1, 16, 12]} /></mesh>
      ) : (
        <mesh position={[0, 0.42, -0.08]} scale={[0.15, 0.08, 0.14]} material={accent}><sphereGeometry args={[1, 16, 12]} /></mesh>
      )}
      {[-0.07, 0.07].map((x) => (
        <group key={x}>
          <mesh position={[x, 0.12, 0.12]} material={base}><cylinderGeometry args={[0.04, 0.04, 0.24, 10]} />{o(ink, 1.2)}</mesh>
          {rot2 && <mesh position={[x, 0.05, 0.12]} material={accent}><cylinderGeometry args={[0.042, 0.042, 0.1, 10]} /></mesh>}
        </group>
      ))}
      <group ref={headRef} position={[0, 0.56, 0.1]}>
        <mesh scale={[0.14, 0.13, 0.13]} material={base}><sphereGeometry args={[1, 24, 18]} />{o(ink)}</mesh>
        <mesh position={[0, -0.04, 0.12]} scale={[0.075, 0.065, 0.09]} material={rot2 ? accent : base}><sphereGeometry args={[1, 16, 12]} />{o(ink, 1.2)}</mesh>
        {rot2 && <mesh position={[0, -0.05, 0.18]} scale={[0.05, 0.03, 0.03]} material={toon("#9a8f80")}><sphereGeometry args={[1, 8, 6]} /></mesh>}
        <mesh position={[0, -0.01, 0.21]} material={toon("#111")}><sphereGeometry args={[0.025, 10, 8]} /></mesh>
        {[-1, 1].map((sx) => (
          <group key={sx}>
            <mesh position={[sx * 0.12, 0.0, 0.0]} rotation={[0, 0, sx * 0.3]} scale={[0.04, 0.1, 0.07]} material={rot2 ? base : accent}>
              <sphereGeometry args={[1, 12, 10]} />{o(ink, 1.2)}
            </mesh>
            <mesh position={[sx * 0.05, 0.03, 0.115]} material={toon("#1a1210")}><sphereGeometry args={[0.02, 10, 8]} /></mesh>
            {rot2 && <mesh position={[sx * 0.05, 0.07, 0.11]} material={accent}><sphereGeometry args={[0.014, 8, 6]} /></mesh>}
          </group>
        ))}
      </group>
      <group ref={tail} position={[0, 0.2, -0.2]}>
        <mesh position={[0, 0.06, -0.03]} rotation={[-0.6, 0, 0]} material={base}><cylinderGeometry args={[0.022, 0.03, 0.15, 8]} />{o(ink, 1.2)}</mesh>
      </group>
    </group>
  );
}

// ---------- Tortugas ----------
export function Turtle({ position, rot = 0, scale = 1, kind, ink, seed = 1 }: { position: V3; rot?: number; scale?: number; kind: "sea" | "land"; ink: boolean; seed?: number }) {
  const head = useRef<THREE.Group>(null);
  const flips = useRef<THREE.Group>(null);
  const shell = useMemo(() => patternMat(kind === "sea" ? "seashell" : "shell", seed), [kind, seed]);
  const skin = toon(kind === "sea" ? "#9cc493" : "#8e8a5c");
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed;
    if (head.current) head.current.position.z = 0.32 + Math.sin(t * 0.9) * 0.025;
    if (flips.current) flips.current.children.forEach((m, i) => (m.rotation.y = (i % 2 ? -1 : 1) * (0.5 + Math.sin(t * 1.6) * 0.3)));
  });
  const sea = kind === "sea";
  return (
    <group position={position} rotation={[0, rot, 0]} scale={scale}>
      <mesh position={[0, sea ? 0.07 : 0.05, 0]} scale={sea ? [0.24, 0.1, 0.3] : [0.22, 0.17, 0.27]} material={shell}>
        <sphereGeometry args={[1, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />{o(ink)}
      </mesh>
      <group ref={head} position={[0, sea ? 0.08 : 0.07, 0.32]}>
        <mesh scale={[0.06, 0.055, 0.075]} material={skin}><sphereGeometry args={[1, 16, 12]} />{o(ink, 1.2)}</mesh>
        {[-1, 1].map((sx) => <mesh key={sx} position={[sx * 0.03, 0.02, 0.05]} material={toon("#111")}><sphereGeometry args={[0.009, 8, 6]} /></mesh>)}
      </group>
      <group ref={flips}>
        {(sea ? [[-0.22, 0.12, 0.16, 0.13], [0.22, 0.12, 0.16, 0.13], [-0.15, 0.06, -0.22, 0.07], [0.15, 0.06, -0.22, 0.07]] : [[-0.17, 0.05, 0.15, 0.05], [0.17, 0.05, 0.15, 0.05], [-0.17, 0.05, -0.15, 0.05], [0.17, 0.05, -0.15, 0.05]]).map(([x, , z, len], i) => (
          <mesh key={i} position={[x, 0.04, z]} scale={sea ? [len, 0.02, 0.06] : [0.05, 0.05, 0.05]} material={skin}>
            <sphereGeometry args={[1, 12, 10]} />{o(ink, 1)}
          </mesh>
        ))}
      </group>
    </group>
  );
}

// ---------- Loritos (cotorra verde y blanca, muy común en Bolivia) ----------
export function Parrot({ position, rot = 0, scale = 1, ink, seed = 1 }: { position: V3; rot?: number; scale?: number; ink: boolean; seed?: number }) {
  const head = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed;
    if (head.current) {
      head.current.rotation.y = Math.sin(t * 1.1) * 0.5;
      head.current.position.y = 0.17 + Math.abs(Math.sin(t * 2.4)) * 0.01;
    }
  });
  const green = toon("#4fae4a"), grey = toon("#e3e7df");
  return (
    <group position={position} rotation={[0, rot, 0]} scale={scale}>
      <mesh position={[0, 0.08, 0]} rotation={[0.25, 0, 0]} scale={[0.065, 0.1, 0.07]} material={green}><sphereGeometry args={[1, 16, 12]} />{o(ink, 1.2)}</mesh>
      <mesh position={[0, 0.09, 0.035]} scale={[0.05, 0.07, 0.04]} material={grey}><sphereGeometry args={[1, 12, 10]} /></mesh>
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * 0.055, 0.08, -0.02]} rotation={[0.3, 0, sx * 0.15]} scale={[0.02, 0.075, 0.055]} material={toon("#3c8f3a")}><sphereGeometry args={[1, 10, 8]} /></mesh>
      ))}
      <mesh position={[0, -0.04, -0.07]} rotation={[0.6, 0, 0]} material={green}><coneGeometry args={[0.025, 0.16, 8]} />{o(ink, 1)}</mesh>
      <group ref={head} position={[0, 0.17, 0.02]}>
        <mesh scale={[0.05, 0.05, 0.05]} material={grey}><sphereGeometry args={[1, 14, 12]} />{o(ink, 1.2)}</mesh>
        <mesh position={[0, 0.02, -0.01]} scale={[0.04, 0.03, 0.04]} material={green}><sphereGeometry args={[1, 12, 10]} /></mesh>
        <mesh position={[0, -0.005, 0.05]} rotation={[1.9, 0, 0]} material={toon("#f2b896")}><coneGeometry args={[0.016, 0.035, 8]} /></mesh>
        {[-1, 1].map((sx) => <mesh key={sx} position={[sx * 0.028, 0.01, 0.035]} material={toon("#111")}><sphereGeometry args={[0.008, 8, 6]} /></mesh>)}
      </group>
      {[-0.02, 0.02].map((x) => <mesh key={x} position={[x, -0.01, 0.01]} material={toon("#7a7a7a")}><cylinderGeometry args={[0.005, 0.005, 0.04, 6]} /></mesh>)}
    </group>
  );
}

// ---------- Fauna del bosque ----------
export function Deer({ position, rot = 0, scale = 1, ink, seed = 1 }: { position: V3; rot?: number; scale?: number; ink: boolean; seed?: number }) {
  const neck = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed;
    if (neck.current) neck.current.rotation.x = 0.2 + Math.max(0, Math.sin(t * 0.4)) * 0.9; // baja a comer y vuelve
  });
  const fur = toon("#9a6a3e"), light = toon("#e9d8bd");
  return (
    <group position={position} rotation={[0, rot, 0]} scale={scale}>
      <mesh position={[0, 0.62, 0]} scale={[0.17, 0.17, 0.36]} material={fur}><sphereGeometry args={[1, 20, 14]} />{o(ink)}</mesh>
      {[[-0.09, 0.22], [0.09, 0.22], [-0.09, -0.24], [0.09, -0.24]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.27, z]} material={fur}><cylinderGeometry args={[0.025, 0.02, 0.55, 8]} />{o(ink, 1)}</mesh>
      ))}
      <mesh position={[0, 0.66, -0.36]} material={light}><sphereGeometry args={[0.05, 10, 8]} /></mesh>
      <group ref={neck} position={[0, 0.72, 0.28]}>
        <mesh position={[0, 0.16, 0.04]} rotation={[0.35, 0, 0]} material={fur}><cylinderGeometry args={[0.055, 0.07, 0.34, 10]} />{o(ink, 1)}</mesh>
        <group position={[0, 0.34, 0.12]}>
          <mesh scale={[0.08, 0.08, 0.13]} material={fur}><sphereGeometry args={[1, 14, 10]} />{o(ink, 1.2)}</mesh>
          <mesh position={[0, -0.02, 0.12]} material={toon("#222")}><sphereGeometry args={[0.022, 8, 6]} /></mesh>
          {[-1, 1].map((sx) => (
            <group key={sx} position={[sx * 0.05, 0.07, -0.02]} rotation={[0, 0, -sx * 0.35]}>
              <mesh position={[0, 0.1, 0]} material={toon("#c9b28a")}><cylinderGeometry args={[0.008, 0.012, 0.2, 6]} /></mesh>
              <mesh position={[sx * 0.04, 0.14, 0.02]} rotation={[0, 0, -sx * 0.9]} material={toon("#c9b28a")}><cylinderGeometry args={[0.007, 0.009, 0.1, 6]} /></mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}

export function Rabbit({ position, scale = 1, ink, seed = 1 }: { position: V3; scale?: number; ink: boolean; seed?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed;
    if (ref.current) {
      const hop = Math.max(0, Math.sin(t * 3)) ** 2;
      ref.current.position.y = position[1] + hop * 0.12;
      ref.current.rotation.y = Math.sin(t * 0.3) * 1.5;
    }
  });
  const w = toon("#fbfaf7");
  return (
    <group ref={ref} position={position} scale={scale}>
      <mesh position={[0, 0.1, 0]} scale={[0.1, 0.1, 0.13]} material={w}><sphereGeometry args={[1, 16, 12]} />{o(ink, 1.2)}</mesh>
      <mesh position={[0, 0.2, 0.09]} scale={[0.07, 0.065, 0.07]} material={w}><sphereGeometry args={[1, 14, 10]} />{o(ink, 1.2)}</mesh>
      {[-1, 1].map((sx) => <mesh key={sx} position={[sx * 0.03, 0.31, 0.07]} rotation={[0, 0, -sx * 0.15]} scale={[0.02, 0.08, 0.012]} material={w}><sphereGeometry args={[1, 10, 8]} />{o(ink, 1)}</mesh>)}
      <mesh position={[0, 0.12, -0.13]} material={w}><sphereGeometry args={[0.035, 8, 6]} /></mesh>
      <mesh position={[0, 0.2, 0.16]} material={toon("#e98a9a")}><sphereGeometry args={[0.01, 6, 6]} /></mesh>
    </group>
  );
}

export function Fox({ position, rot = 0, scale = 1, ink, seed = 1 }: { position: V3; rot?: number; scale?: number; ink: boolean; seed?: number }) {
  const tail = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (tail.current) tail.current.rotation.y = Math.sin(clock.elapsedTime * 1.2 + seed) * 0.4;
  });
  const orange = toon("#e06a1f"), white = toon("#fbfaf7"), dark = toon("#2a1a12");
  return (
    <group position={position} rotation={[0, rot, 0]} scale={scale}>
      <mesh position={[0, 0.22, 0]} scale={[0.15, 0.2, 0.15]} material={orange}><sphereGeometry args={[1, 18, 14]} />{o(ink)}</mesh>
      <mesh position={[0, 0.25, 0.09]} scale={[0.08, 0.12, 0.07]} material={white}><sphereGeometry args={[1, 12, 10]} /></mesh>
      {[-0.05, 0.05].map((x) => <mesh key={x} position={[x, 0.08, 0.1]} material={dark}><cylinderGeometry args={[0.025, 0.025, 0.16, 8]} /></mesh>)}
      <group position={[0, 0.45, 0.05]}>
        <mesh scale={[0.11, 0.1, 0.1]} material={orange}><sphereGeometry args={[1, 16, 12]} />{o(ink, 1.2)}</mesh>
        <mesh position={[0, -0.03, 0.1]} rotation={[Math.PI / 2, 0, 0]} material={white}><coneGeometry args={[0.05, 0.12, 10]} /></mesh>
        <mesh position={[0, -0.03, 0.17]} material={dark}><sphereGeometry args={[0.014, 6, 6]} /></mesh>
        {[-1, 1].map((sx) => <mesh key={sx} position={[sx * 0.06, 0.1, 0]} rotation={[0, 0, -sx * 0.3]} material={orange}><coneGeometry args={[0.035, 0.09, 8]} />{o(ink, 1)}</mesh>)}
        {[-1, 1].map((sx) => <mesh key={`e${sx}`} position={[sx * 0.04, 0.02, 0.085]} material={dark}><sphereGeometry args={[0.012, 6, 6]} /></mesh>)}
      </group>
      <group ref={tail} position={[0, 0.1, -0.12]}>
        <mesh position={[0.12, 0, -0.08]} rotation={[0, 0.7, Math.PI / 2]} scale={[0.07, 0.17, 0.07]} material={orange}><sphereGeometry args={[1, 12, 10]} />{o(ink, 1)}</mesh>
        <mesh position={[0.25, 0, -0.17]} material={white}><sphereGeometry args={[0.05, 10, 8]} /></mesh>
      </group>
    </group>
  );
}

export function Birds({ count = 5, radius = 9, height = 5, color = "#c8102e", seed = 3 }: { count?: number; radius?: number; height?: number; color?: string; seed?: number }) {
  const group = useRef<THREE.Group>(null);
  const r = useMemo(() => rng(seed), [seed]);
  const data = useMemo(() => Array.from({ length: count }, () => ({ ph: r() * Math.PI * 2, rad: radius * (0.7 + r() * 0.5), h: height + r() * 2, sp: 0.15 + r() * 0.1 })), [count, radius, height, r]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    group.current?.children.forEach((b, i) => {
      const d = data[i];
      const a = d.ph + t * d.sp;
      b.position.set(Math.cos(a) * d.rad, d.h + Math.sin(t * 1.3 + i) * 0.3, Math.sin(a) * d.rad);
      b.rotation.y = -a;
      const flap = Math.sin(t * 10 + i) * 0.7;
      (b.children[1] as THREE.Mesh).rotation.x = flap;
      (b.children[2] as THREE.Mesh).rotation.x = -flap;
    });
  });
  return (
    <group ref={group}>
      {data.map((_, i) => (
        <group key={i}>
          <mesh scale={[0.08, 0.06, 0.12]} material={toon(color)}><sphereGeometry args={[1, 10, 8]} /></mesh>
          <mesh position={[0.06, 0.02, 0]} material={toon(color)}><boxGeometry args={[0.16, 0.01, 0.07]} /></mesh>
          <mesh position={[-0.06, 0.02, 0]} material={toon(color)}><boxGeometry args={[0.16, 0.01, 0.07]} /></mesh>
        </group>
      ))}
    </group>
  );
}

// ---------- Personas ----------
export function Person({ coat = "#c8102e", hat = "#1f7a4a", skin = "#e9b892", bags = 0, scale = 1, skate = false }: { coat?: string; hat?: string; skin?: string; bags?: number; scale?: number; skate?: boolean }) {
  return (
    <group scale={scale}>
      {[-0.07, 0.07].map((x) => (
        <mesh key={x} position={[x, 0.22, 0]} material={toon("#2b2b3a")}><cylinderGeometry args={[0.045, 0.04, 0.44, 8]} /></mesh>
      ))}
      {skate && [-0.07, 0.07].map((x) => <mesh key={`s${x}`} position={[x, 0.01, 0.03]} material={toon("#d9dde3")}><boxGeometry args={[0.04, 0.02, 0.2]} /></mesh>)}
      <mesh position={[0, 0.66, 0]} material={toon(coat)}><cylinderGeometry args={[0.13, 0.18, 0.5, 12]} /></mesh>
      <mesh position={[0, 0.92, 0]} rotation={[Math.PI / 2, 0, 0]} material={toon("#fbf8f2")}><torusGeometry args={[0.09, 0.035, 8, 16]} /></mesh>
      <mesh position={[0, 1.04, 0]} material={toon(skin)}><sphereGeometry args={[0.12, 16, 12]} /></mesh>
      <mesh position={[0, 1.1, 0]} material={toon(hat)}><sphereGeometry args={[0.125, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh position={[0, 1.24, 0]} material={toon("#fbf8f2")}><sphereGeometry args={[0.04, 8, 6]} /></mesh>
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * 0.18, 0.8, 0]} rotation={[0, 0, sx * (skate ? 1.1 : 0.15)]}>
          <mesh position={[0, -0.16, 0]} material={toon(coat)}><cylinderGeometry args={[0.04, 0.035, 0.32, 8]} /></mesh>
          {bags > (sx > 0 ? 0 : 1) && (
            <group position={[0, -0.42, 0.02]}>
              <mesh material={toon(sx > 0 ? "#e0b13f" : "#c8102e")}><boxGeometry args={[0.18, 0.2, 0.08]} /></mesh>
              <mesh position={[0, 0.13, 0]} rotation={[0, Math.PI / 2, 0]} material={toon("#2b1a12")}><torusGeometry args={[0.05, 0.008, 6, 12, Math.PI]} /></mesh>
            </group>
          )}
        </group>
      ))}
    </group>
  );
}

// Persona caminando de un punto a otro (ida y vuelta).
export function Walker({ from, to, speed = 0.25, phase = 0, ...p }: { from: V3; to: V3; speed?: number; phase?: number } & Parameters<typeof Person>[0]) {
  const ref = useRef<THREE.Group>(null);
  const a = useMemo(() => new THREE.Vector3(...from), [from]);
  const b = useMemo(() => new THREE.Vector3(...to), [to]);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const len = a.distanceTo(b);
    const t = ((clock.elapsedTime * speed + phase) % (2 * len)) / len; // 0..2
    const k = t <= 1 ? t : 2 - t;
    g.position.lerpVectors(a, b, k);
    g.position.y = Math.abs(Math.sin(clock.elapsedTime * 6 + phase)) * 0.03;
    const dir = t <= 1 ? b.clone().sub(a) : a.clone().sub(b);
    g.rotation.y = Math.atan2(dir.x, dir.z);
  });
  return (
    <group ref={ref}>
      <Person {...p} />
    </group>
  );
}

// Patinadores dando vueltas en una pista elíptica.
export function Skater({ center, rx, rz, speed = 0.4, phase = 0, ...p }: { center: V3; rx: number; rz: number; speed?: number; phase?: number } & Parameters<typeof Person>[0]) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const a = clock.elapsedTime * speed + phase;
    g.position.set(center[0] + Math.cos(a) * rx, center[1], center[2] + Math.sin(a) * rz);
    g.rotation.y = -a;
    g.rotation.z = 0.12;
  });
  return (
    <group ref={ref}>
      <Person {...p} skate />
    </group>
  );
}

// Auto rojo vino que recorre la calle.
export function Car({ z, from = -16, to = 16, speed = 2.2, ink }: { z: number; from?: number; to?: number; speed?: number; ink: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const len = to - from;
    g.position.x = from + ((clock.elapsedTime * speed) % len);
    (g.children.slice(-4) as THREE.Object3D[]).forEach((w) => (w.rotation.x = clock.elapsedTime * speed * 3));
  });
  const wine = toon("#7b1630");
  return (
    <group ref={ref} position={[from, 0, z]} rotation={[0, Math.PI / 2, 0]} scale={1.15}>
      <mesh position={[0, 0.32, 0]} material={wine}><boxGeometry args={[0.72, 0.3, 1.5]} />{o(ink)}</mesh>
      <mesh position={[0, 0.6, -0.08]} material={wine}><boxGeometry args={[0.64, 0.28, 0.8]} />{o(ink)}</mesh>
      <mesh position={[0, 0.6, -0.08]}><boxGeometry args={[0.66, 0.2, 0.7]} /><meshBasicMaterial color="#1b2a55" /></mesh>
      {[-0.22, 0.22].map((x) => <mesh key={x} position={[x, 0.36, 0.76]}><sphereGeometry args={[0.05, 8, 6]} /><meshBasicMaterial color="#fff3c4" toneMapped={false} /></mesh>)}
      {[-0.24, 0.24].map((x) => <mesh key={`t${x}`} position={[x, 0.38, -0.76]}><boxGeometry args={[0.12, 0.05, 0.02]} /><meshBasicMaterial color="#ff3b3b" toneMapped={false} /></mesh>)}
      {[[-0.36, 0.48], [0.36, 0.48], [-0.36, -0.48], [0.36, -0.48]].map(([x, zz], i) => (
        <mesh key={`w${i}`} position={[x, 0.16, zz]} rotation={[0, 0, Math.PI / 2]} material={toon("#1a1a1a")}><cylinderGeometry args={[0.16, 0.16, 0.1, 14]} /></mesh>
      ))}
    </group>
  );
}

// Trenecito de juguete dando vueltas alrededor del árbol.
export function ToyTrain({ radius = 4.1, speed = 0.22, ink }: { radius?: number; speed?: number; ink: boolean }) {
  const train = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const a0 = clock.elapsedTime * speed;
    train.current?.children.forEach((car, i) => {
      const a = a0 - i * 0.16;
      car.position.set(Math.cos(a) * radius, 0, -Math.sin(a) * radius);
      car.rotation.y = a + Math.PI;
    });
  });
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} material={toon("#6b4226")}><ringGeometry args={[radius - 0.12, radius + 0.12, 96]} /></mesh>
      {[-0.07, 0.07].map((d) => (
        <mesh key={d} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} material={toon("#9aa3ad")}><ringGeometry args={[radius + d - 0.012, radius + d + 0.012, 96]} /></mesh>
      ))}
      <group ref={train}>
        <group>
          <mesh position={[0, 0.16, 0]} material={toon("#c8102e")}><boxGeometry args={[0.24, 0.12, 0.42]} />{o(ink, 1.4)}</mesh>
          <mesh position={[0, 0.26, 0.06]} rotation={[Math.PI / 2, 0, 0]} material={toon("#1d1d22")}><cylinderGeometry args={[0.09, 0.09, 0.3, 14]} />{o(ink, 1.4)}</mesh>
          <mesh position={[0, 0.3, -0.12]} material={toon("#1f7a4a")}><boxGeometry args={[0.24, 0.22, 0.16]} />{o(ink, 1.4)}</mesh>
          <mesh position={[0, 0.4, 0.15]} material={toon("#1d1d22")}><cylinderGeometry args={[0.035, 0.05, 0.12, 10]} /></mesh>
          <mesh position={[0, 0.27, 0.22]}><sphereGeometry args={[0.03, 8, 6]} /><meshBasicMaterial color="#fff3c4" toneMapped={false} /></mesh>
        </group>
        {["#1f7a4a", "#e0b13f", "#2f4f8f"].map((c, i) => (
          <group key={i}>
            <mesh position={[0, 0.15, 0]} material={toon(c)}><boxGeometry args={[0.24, 0.12, 0.36]} />{o(ink, 1.4)}</mesh>
            <mesh position={[0, 0.27, 0]} material={toon(i % 2 ? "#c8102e" : "#fbf8f2")}><boxGeometry args={[0.14, 0.12, 0.14]} /></mesh>
          </group>
        ))}
      </group>
    </>
  );
}
