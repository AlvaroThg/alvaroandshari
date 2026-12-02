"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import { Outlines } from "@react-three/drei";
import { INK, toon, toonGradient } from "./ChristmasTree";
import { glowTexture, rng } from "./textures";
import type { Ambient } from "@/lib/tree";

// Escenarios 3D alrededor del árbol: estudio blanco, salón con chimenea o exterior nevado de noche.

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat: [number, number]) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  return t;
}

// ---------- piezas reutilizables ----------
export function Pine({ position, scale = 1, snow = true, ink }: { position: [number, number, number]; scale?: number; snow?: boolean; ink: boolean }) {
  const o = ink ? <Outlines thickness={2} color={INK} /> : null;
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.25, 0]} material={toon("#6b4226")}>
        <cylinderGeometry args={[0.12, 0.15, 0.5, 8]} />
        {o}
      </mesh>
      {[0, 1, 2].map((i) => (
        <group key={i} position={[0, 0.75 + i * 0.55, 0]}>
          <mesh material={toon(i % 2 ? "#2a6e45" : "#245f3c")}>
            <coneGeometry args={[0.9 - i * 0.24, 0.95, 18]} />
            {o}
          </mesh>
          {snow && (
            <mesh position={[0, 0.2, 0]} material={toon("#ffffff")}>
              <coneGeometry args={[(0.9 - i * 0.24) * 0.62, 0.55, 18]} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}

export function Snowman({ position, rot = 0, ink }: { position: [number, number, number]; rot?: number; ink: boolean }) {
  const o = ink ? <Outlines thickness={2} color={INK} /> : null;
  const white = toon("#ffffff");
  return (
    <group position={position} rotation={[0, rot, 0]}>
      <mesh position={[0, 0.35, 0]} material={white}><sphereGeometry args={[0.38, 24, 18]} />{o}</mesh>
      <mesh position={[0, 0.9, 0]} material={white}><sphereGeometry args={[0.28, 24, 18]} />{o}</mesh>
      <mesh position={[0, 1.32, 0]} material={white}><sphereGeometry args={[0.2, 24, 18]} />{o}</mesh>
      <mesh position={[0, 1.31, 0.2]} rotation={[Math.PI / 2, 0, 0]} material={toon("#f08a24")}><coneGeometry args={[0.04, 0.2, 10]} />{o}</mesh>
      {[-0.07, 0.07].map((x) => (
        <mesh key={x} position={[x, 1.39, 0.17]} material={toon("#222")}><sphereGeometry args={[0.025, 8, 6]} /></mesh>
      ))}
      {[0.82, 0.95, 1.08].map((y, i) => (
        <mesh key={i} position={[0, y - 0.1 + i * 0.0, 0.27 - i * 0.02]} material={toon("#222")}><sphereGeometry args={[0.025, 8, 6]} /></mesh>
      ))}
      <mesh position={[0, 1.13, 0]} rotation={[Math.PI / 2, 0, 0]} material={toon("#c8102e")}><torusGeometry args={[0.2, 0.05, 8, 24]} />{o}</mesh>
      <mesh position={[0.12, 1.0, 0.18]} rotation={[0.3, 0, -0.2]} material={toon("#c8102e")}><boxGeometry args={[0.1, 0.26, 0.04]} />{o}</mesh>
      <mesh position={[0, 1.48, 0]} material={toon("#1f1f1f")}><cylinderGeometry args={[0.13, 0.13, 0.22, 16]} />{o}</mesh>
      <mesh position={[0, 1.38, 0]} material={toon("#1f1f1f")}><cylinderGeometry args={[0.22, 0.22, 0.03, 20]} />{o}</mesh>
      <mesh position={[0, 1.42, 0]} material={toon("#c8102e")}><cylinderGeometry args={[0.135, 0.135, 0.05, 16]} /></mesh>
    </group>
  );
}

// ---------- estudio ----------
function Studio({ ink }: { ink: boolean }) {
  return (
    <>
      <color attach="background" args={["#ffffff"]} />
      <ambientLight intensity={0.9} color="#fff6ea" />
      <directionalLight position={[3.5, 6, 5]} intensity={2.1} color="#fff3df" />
      <directionalLight position={[-4, 2, -3]} intensity={0.35} color="#dfe9ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[20, 64]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      {/* decoración: muñecos de nieve y pinitos alrededor */}
      <Snowman position={[-4.6, 0, 0.8]} rot={0.6} ink={ink} />
      <Snowman position={[4.5, 0, -1.9]} rot={-0.9} ink={ink} />
      <Pine position={[-4.4, 0, -2.9]} scale={0.8} ink={ink} />
      <Pine position={[4.9, 0, 1.3]} scale={0.65} ink={ink} />
      <Pine position={[-2.2, 0, -4.8]} scale={0.6} ink={ink} />
      <Pine position={[2.4, 0, -4.9]} scale={0.75} ink={ink} />
      <ContactShadows position={[0, 0.005, 0]} opacity={0.32} scale={12} blur={2.2} far={3} resolution={512} color="#5a3a2a" />
    </>
  );
}

// ---------- salón ----------
function Fire() {
  const flames = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    flames.current?.children.forEach((m, i) => {
      m.scale.y = 1 + Math.sin(t * (6 + i) + i) * 0.18 + Math.sin(t * 13 + i * 2) * 0.08;
      m.scale.x = 1 + Math.sin(t * 5 + i) * 0.08;
    });
    if (light.current) light.current.intensity = 6 + Math.sin(t * 9) * 1.2 + Math.sin(t * 23) * 0.6;
  });
  return (
    <>
      <group ref={flames} position={[0, 0.25, 0.1]}>
        {[[-0.28, 0.5, "#ff7a1a"], [0.28, 0.45, "#ff7a1a"], [0, 0.7, "#ffb02e"], [0, 0.4, "#ffe27a"]].map(([x, h, c], i) => (
          <mesh key={i} position={[x as number, (h as number) / 2, i === 3 ? 0.08 : 0]}>
            <coneGeometry args={[0.22, h as number, 12]} />
            <meshBasicMaterial color={c as string} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <pointLight ref={light} position={[0, 0.7, 0.9]} color="#ff9a3c" intensity={6} distance={9} />
    </>
  );
}

function Stocking({ x, color, ink }: { x: number; color: string; ink: boolean }) {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.14, 0);
    s.lineTo(0.14, 0);
    s.lineTo(0.14, -0.42);
    s.quadraticCurveTo(0.34, -0.48, 0.32, -0.62);
    s.quadraticCurveTo(0.28, -0.74, 0.05, -0.7);
    s.quadraticCurveTo(-0.14, -0.66, -0.14, -0.5);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
  }, []);
  return (
    <group position={[x, 2.1, 0.52]}>
      <mesh geometry={geo} material={toon(color)}>{ink && <Outlines thickness={1.6} color={INK} />}</mesh>
      <mesh position={[0, -0.04, 0.05]} material={toon("#ffffff")}>
        <boxGeometry args={[0.34, 0.14, 0.16]} />
        {ink && <Outlines thickness={1.6} color={INK} />}
      </mesh>
    </group>
  );
}

function Fireplace({ ink }: { ink: boolean }) {
  const o = ink ? <Outlines thickness={2.2} color={INK} /> : null;
  const brick = useMemo(
    () =>
      new THREE.MeshToonMaterial({
        gradientMap: toonGradient(),
        map: canvasTex(256, 256, (g) => {
          g.fillStyle = "#a4472f";
          g.fillRect(0, 0, 256, 256);
          g.strokeStyle = "#7c3220";
          g.lineWidth = 4;
          for (let y = 0; y < 256; y += 32) {
            g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
            for (let x = (y / 32) % 2 ? 0 : 32; x < 256; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); }
          }
        }, [2, 2]),
      }),
    [],
  );
  return (
    <group position={[0, 0, -7.2]}>
      <mesh position={[0, 1.1, 0]} material={brick}><boxGeometry args={[3, 2.2, 0.9]} />{o}</mesh>
      <mesh position={[0, 0.65, 0.46]} material={toon("#1a0f0b")}><boxGeometry args={[1.6, 1.3, 0.04]} /></mesh>
      <mesh position={[0, 2.3, 0.05]} material={toon("#f4ead8")}><boxGeometry args={[3.5, 0.2, 1.1]} />{o}</mesh>
      {/* troncos */}
      <mesh position={[-0.15, 0.2, 0.55]} rotation={[0, 0, Math.PI / 2 - 0.15]} material={toon("#6b4226")}><cylinderGeometry args={[0.1, 0.1, 0.9, 10]} />{o}</mesh>
      <mesh position={[0.2, 0.22, 0.6]} rotation={[0, 0, Math.PI / 2 + 0.2]} material={toon("#5a361f")}><cylinderGeometry args={[0.09, 0.09, 0.8, 10]} />{o}</mesh>
      <group position={[0, 0, 0.5]}><Fire /></group>
      {/* guirnalda sobre la repisa */}
      <mesh position={[0, 2.45, 0.35]} rotation={[0, 0, Math.PI / 2]} material={toon("#2a7d45")}><cylinderGeometry args={[0.09, 0.09, 3.3, 12]} />{o}</mesh>
      {[-1.3, -0.65, 0, 0.65, 1.3].map((x, i) => (
        <mesh key={x} position={[x, 2.45, 0.46]} material={toon(i % 2 ? "#e0b13f" : "#c8102e")}><sphereGeometry args={[0.07, 12, 10]} /></mesh>
      ))}
      <Stocking x={-1} color="#c8102e" ink={ink} />
      <Stocking x={0} color="#1f7a4a" ink={ink} />
      <Stocking x={1} color="#c8102e" ink={ink} />
    </group>
  );
}

function Window3D({ angle, ink }: { angle: number; ink: boolean }) {
  const R = 7.85;
  const o = ink ? <Outlines thickness={2} color={INK} /> : null;
  const flakes = useMemo(() => {
    const r = rng(Math.round(angle * 100) + 3);
    return Array.from({ length: 22 }, () => [(r() - 0.5) * 1.7, r() * 2.1 - 1.05] as [number, number]);
  }, [angle]);
  return (
    <group position={[Math.sin(angle) * R, 2.4, -Math.cos(angle) * R]} rotation={[0, -angle, 0]}>
      <mesh material={toon("#f4ead8")}><boxGeometry args={[2.2, 2.7, 0.12]} />{o}</mesh>
      <mesh position={[0, 0, 0.07]}><planeGeometry args={[1.9, 2.4]} /><meshBasicMaterial color="#1b2a55" toneMapped={false} /></mesh>
      <mesh position={[0.5, 0.65, 0.08]}><circleGeometry args={[0.18, 24]} /><meshBasicMaterial color="#fff6d6" toneMapped={false} /></mesh>
      {flakes.map(([x, y], i) => (
        <mesh key={i} position={[x, y, 0.08]}><circleGeometry args={[0.025, 8]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>
      ))}
      <mesh position={[0, 0, 0.1]} material={toon("#f4ead8")}><boxGeometry args={[0.08, 2.4, 0.06]} /></mesh>
      <mesh position={[0, 0, 0.1]} material={toon("#f4ead8")}><boxGeometry args={[1.9, 0.08, 0.06]} /></mesh>
      <mesh position={[0, -1.4, 0.2]} material={toon("#ffffff")}><boxGeometry args={[2.4, 0.14, 0.42]} />{o}</mesh>
    </group>
  );
}

function LivingRoom({ ink }: { ink: boolean }) {
  const wood = useMemo(
    () =>
      canvasTex(512, 512, (g) => {
        const r = rng(4);
        const tones = ["#8a5a35", "#7d5030", "#94623b", "#86563a"];
        for (let y = 0; y < 512; y += 64) {
          let x = -r() * 200;
          while (x < 512) {
            const w = 160 + r() * 140;
            g.fillStyle = tones[Math.floor(r() * tones.length)];
            g.fillRect(x, y, w, 64);
            g.strokeStyle = "#5c3a22";
            g.lineWidth = 3;
            g.strokeRect(x, y, w, 64);
            x += w;
          }
        }
      }, [6, 6]),
    [],
  );
  const paper = useMemo(
    () =>
      canvasTex(256, 256, (g) => {
        g.fillStyle = "#1f4d36";
        g.fillRect(0, 0, 256, 256);
        g.fillStyle = "#2a5e43";
        for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 28, 256);
        g.fillStyle = "#d4a640";
        for (let y = 16; y < 256; y += 64) for (let x = 46; x < 256; x += 64) { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); }
      }, [14, 3]),
    [],
  );
  return (
    <>
      <color attach="background" args={["#1a110d"]} />
      <ambientLight intensity={0.55} color="#ffd9b0" />
      <directionalLight position={[2, 6, 6]} intensity={1.1} color="#ffe2bd" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[8, 64]} />
        <meshToonMaterial map={wood} gradientMap={toonGradient()} />
      </mesh>
      {/* alfombra bajo el árbol */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} material={toon("#9e1b2c")}><circleGeometry args={[3.3, 64]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}><ringGeometry args={[3.05, 3.2, 64]} /><meshToonMaterial color="#f4ead8" gradientMap={toonGradient()} /></mesh>
      {/* paredes redondas (se ven desde cualquier ángulo) */}
      <mesh position={[0, 3, 0]}>
        <cylinderGeometry args={[8, 8, 6, 64, 1, true]} />
        <meshToonMaterial map={paper} gradientMap={toonGradient()} side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[7.97, 7.97, 1.2, 64, 1, true]} />
        <meshToonMaterial color="#f1e4cc" gradientMap={toonGradient()} side={THREE.BackSide} />
      </mesh>
      <Fireplace ink={ink} />
      <Window3D angle={1.15} ink={ink} />
      <Window3D angle={-1.15} ink={ink} />
      <ContactShadows position={[0, 0.02, 0]} opacity={0.45} scale={10} blur={2.4} far={3} resolution={512} color="#1a0f0a" />
    </>
  );
}

// ---------- exterior ----------
function Night({ ink }: { ink: boolean }) {
  const stars = useMemo(() => {
    const r = rng(9);
    const n = 500;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, e = 0.08 + r() * 1.3;
      p[i * 3] = Math.cos(a) * Math.cos(e) * 45;
      p[i * 3 + 1] = Math.sin(e) * 45;
      p[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 45;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  const pines = useMemo(() => {
    const r = rng(21);
    return Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2 + r() * 0.3;
      const d = 7 + r() * 6;
      return { p: [Math.cos(a) * d, 0, Math.sin(a) * d] as [number, number, number], s: 0.9 + r() * 0.9 };
    });
  }, []);
  const mounds = useMemo(() => {
    const r = rng(33);
    return Array.from({ length: 10 }, () => {
      const a = r() * Math.PI * 2, d = 4.5 + r() * 5;
      return { p: [Math.cos(a) * d, -0.05, Math.sin(a) * d] as [number, number, number], s: 0.6 + r() * 0.9 };
    });
  }, []);
  return (
    <>
      <color attach="background" args={["#101b3d"]} />
      <fog attach="fog" args={["#101b3d", 16, 42]} />
      <ambientLight intensity={0.55} color="#a9bdf5" />
      <hemisphereLight args={["#8fa8e8", "#ffffff", 0.45]} />
      <directionalLight position={[-6, 9, -5]} intensity={1.3} color="#dbe6ff" />
      <points geometry={stars}>
        <pointsMaterial size={2.2} sizeAttenuation={false} color="#fff8e1" toneMapped={false} fog={false} />
      </points>
      <group position={[-14, 17, -30]}>
        <mesh><circleGeometry args={[2.2, 40]} /><meshBasicMaterial color="#fff5d1" toneMapped={false} fog={false} /></mesh>
        <sprite scale={[11, 11, 1]} position={[0, 0, -0.1]}>
          <spriteMaterial map={glowTexture()} color="#fff1c2" transparent opacity={0.45} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
        </sprite>
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={toon("#eef3fb")}><circleGeometry args={[45, 64]} /></mesh>
      {mounds.map((m, i) => (
        <mesh key={i} position={m.p} scale={[m.s * 1.6, m.s * 0.45, m.s]} material={toon("#f4f8fd")}><sphereGeometry args={[1, 24, 12]} /></mesh>
      ))}
      {pines.map((t, i) => <Pine key={i} position={t.p} scale={t.s} ink={ink} />)}
      {/* cabaña con la luz encendida */}
      <group position={[-7.5, 0, -8.5]} rotation={[0, 0.6, 0]}>
        <mesh position={[0, 0.9, 0]} material={toon("#7a4a2a")}><boxGeometry args={[2.4, 1.8, 2]} />{ink && <Outlines thickness={2} color={INK} />}</mesh>
        <mesh position={[0, 2.25, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1.3, 1, 1.15]} material={toon("#ffffff")}><coneGeometry args={[1.95, 1.1, 4]} />{ink && <Outlines thickness={2} color={INK} />}</mesh>
        <mesh position={[0.55, 1, 1.01]}><planeGeometry args={[0.55, 0.55]} /><meshBasicMaterial color="#ffcf6a" toneMapped={false} /></mesh>
        <mesh position={[-0.5, 0.6, 1.01]}><planeGeometry args={[0.5, 1.1]} /><meshBasicMaterial color="#4a2a17" toneMapped={false} /></mesh>
        <pointLight position={[0.55, 1, 1.6]} color="#ffcf6a" intensity={2} distance={4} />
      </group>
      <ContactShadows position={[0, 0.005, 0]} opacity={0.28} scale={10} blur={2.4} far={3} resolution={512} color="#243058" />
    </>
  );
}

export default function Ambient3D({ kind, ink }: { kind: Ambient; ink: boolean }) {
  if (kind === "salon") return <LivingRoom ink={ink} />;
  if (kind === "exterior") return <Night ink={ink} />;
  return <Studio ink={ink} />;
}
