"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import { Outlines } from "@react-three/drei";
import { INK, toon, toonGradient } from "./ChristmasTree";
import { glowTexture, rng } from "./textures";
import type { Ambient } from "@/lib/tree";
import { Birds, Car, Cat, Deer, Dog, Fox, Parrot, Rabbit, Skater, ToyTrain, Turtle, Walker } from "./Animals3D";

// Escenarios 3D alrededor del árbol: estudio blanco, salón, bosque nevado y ciudad nevada de noche.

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
      {/* sombrero apoyado SOBRE la cabeza (la cabeza termina en y = 1.52) */}
      <group position={[0, 1.49, 0]} rotation={[0, 0, 0.12]}>
        <mesh material={toon("#1f1f1f")}><cylinderGeometry args={[0.22, 0.22, 0.03, 20]} />{o}</mesh>
        <mesh position={[0, 0.125, 0]} material={toon("#1f1f1f")}><cylinderGeometry args={[0.13, 0.13, 0.22, 16]} />{o}</mesh>
        <mesh position={[0, 0.04, 0]} material={toon("#c8102e")}><cylinderGeometry args={[0.135, 0.135, 0.05, 16]} /></mesh>
      </group>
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

// Coloca un objeto sobre el círculo de radio r en el ángulo a (0 = al fondo), mirando al centro.
const around = (a: number, r: number): { position: [number, number, number]; rotation: [number, number, number] } => ({
  position: [Math.sin(a) * r, 0, -Math.cos(a) * r],
  rotation: [0, -a, 0],
});

// ---------- salón ----------
function TV({ ink }: { ink: boolean }) {
  const screen = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    screen.current?.color.setHSL(0.02 + 0.12 * (0.5 + 0.5 * Math.sin(t * 0.5)), 0.6, 0.45 + 0.12 * Math.sin(t * 2.3));
  });
  const o = ink ? <Outlines thickness={2} color={INK} /> : null;
  return (
    <group {...around(1.45, 7.2)}>
      <mesh position={[0, 0.3, 0]} material={toon("#7a4a2a")}><boxGeometry args={[2.2, 0.6, 0.55]} />{o}</mesh>
      <mesh position={[0, 1.15, -0.05]} material={toon("#1d1d22")}><boxGeometry args={[1.9, 1.1, 0.1]} />{o}</mesh>
      <mesh position={[0, 1.15, 0.006]}><planeGeometry args={[1.75, 0.95]} /><meshBasicMaterial ref={screen} color="#c84" toneMapped={false} /></mesh>
      <pointLight position={[0, 1.1, 0.6]} color="#ffb070" intensity={1.2} distance={3.5} />
      {/* árbol pequeño de mesa y velas */}
      <mesh position={[-0.85, 0.72, 0]} material={toon("#2a7d45")}><coneGeometry args={[0.13, 0.3, 10]} /></mesh>
      <mesh position={[0.85, 0.7, 0]} material={toon("#fbf8f2")}><cylinderGeometry args={[0.04, 0.04, 0.2, 10]} /></mesh>
    </group>
  );
}

function Sofa({ ink, children }: { ink: boolean; children?: React.ReactNode }) {
  const o = ink ? <Outlines thickness={2} color={INK} /> : null;
  const red = toon("#8e1b2a");
  return (
    <group {...around(-1.5, 6.5)}>
      <mesh position={[0, 0.25, 0]} material={red}><boxGeometry args={[2.6, 0.5, 1]} />{o}</mesh>
      <mesh position={[0, 0.75, -0.4]} material={red}><boxGeometry args={[2.6, 0.75, 0.25]} />{o}</mesh>
      {[-1.35, 1.35].map((x) => <mesh key={x} position={[x, 0.45, 0]} material={red}><boxGeometry args={[0.25, 0.55, 1]} />{o}</mesh>)}
      {[-0.65, 0.65].map((x) => <mesh key={`c${x}`} position={[x, 0.56, -0.05]} material={toon("#a52a3a")}><boxGeometry args={[1.2, 0.14, 0.8]} />{o}</mesh>)}
      <mesh position={[0.9, 0.78, -0.2]} rotation={[0.3, 0, 0.2]} material={toon("#1f7a4a")}><boxGeometry args={[0.45, 0.45, 0.12]} />{o}</mesh>
      <mesh position={[-0.9, 0.62, 0.15]} rotation={[-0.2, 0.2, 0]} material={toon("#fbf8f2")}><boxGeometry args={[0.9, 0.05, 0.7]} /></mesh>
      {children}
    </group>
  );
}

function CoffeeTable({ ink }: { ink: boolean }) {
  const o = ink ? <Outlines thickness={1.6} color={INK} /> : null;
  return (
    <group {...around(-1.5, 5.05)}>
      <mesh position={[0, 0.42, 0]} material={toon("#7a4a2a")}><boxGeometry args={[1.3, 0.07, 0.7]} />{o}</mesh>
      {[[-0.55, -0.28], [0.55, -0.28], [-0.55, 0.28], [0.55, 0.28]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.2, z]} material={toon("#5c361f")}><cylinderGeometry args={[0.035, 0.035, 0.4, 8]} /></mesh>
      ))}
      {[-0.3, 0.05].map((x, i) => (
        <group key={x} position={[x, 0.52, 0.05]}>
          <mesh material={toon(i ? "#1f7a4a" : "#c8102e")}><cylinderGeometry args={[0.07, 0.06, 0.13, 14]} />{o}</mesh>
          <mesh position={[0, 0.066, 0]} rotation={[-Math.PI / 2, 0, 0]} material={toon("#6b3d1f")}><circleGeometry args={[0.062, 14]} /></mesh>
          {[0, 1, 2].map((k) => <mesh key={k} position={[Math.cos(k * 2) * 0.03, 0.075, Math.sin(k * 2) * 0.03]} material={toon("#ffffff")}><boxGeometry args={[0.025, 0.025, 0.025]} /></mesh>)}
        </group>
      ))}
      <mesh position={[0.4, 0.47, -0.05]} material={toon("#fbf8f2")}><cylinderGeometry args={[0.16, 0.16, 0.02, 20]} /></mesh>
      {[0, 1, 2].map((k) => <mesh key={k} position={[0.4 + Math.cos(k * 2.1) * 0.08, 0.49, -0.05 + Math.sin(k * 2.1) * 0.08]} material={toon("#b0703a")}><cylinderGeometry args={[0.04, 0.04, 0.015, 12]} /></mesh>)}
    </group>
  );
}

function Kitchen({ ink }: { ink: boolean }) {
  const o = ink ? <Outlines thickness={2} color={INK} /> : null;
  const glow = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock }) => glow.current?.color.setHSL(0.07, 0.95, 0.5 + 0.06 * Math.sin(clock.elapsedTime * 3)));
  return (
    <group {...around(2.45, 6.9)}>
      <mesh position={[0, 0.45, 0]} material={toon("#f1e4cc")}><boxGeometry args={[3, 0.9, 0.75]} />{o}</mesh>
      <mesh position={[0, 0.92, 0]} material={toon("#ffffff")}><boxGeometry args={[3.1, 0.06, 0.82]} />{o}</mesh>
      {/* horno con luz */}
      <mesh position={[0.8, 0.42, 0.38]} material={toon("#2b2b3a")}><boxGeometry args={[0.8, 0.6, 0.04]} /></mesh>
      <mesh position={[0.8, 0.42, 0.41]}><planeGeometry args={[0.55, 0.3]} /><meshBasicMaterial ref={glow} color="#ff9a3c" toneMapped={false} /></mesh>
      {/* armarios de arriba y estante con frascos */}
      <mesh position={[0, 2.2, -0.15]} material={toon("#1f6b45")}><boxGeometry args={[3, 0.8, 0.45]} />{o}</mesh>
      {[-1, -0.6, -0.2].map((x, i) => <mesh key={x} position={[x, 1.08, -0.15]} material={toon(["#e0b13f", "#c8102e", "#9bd3e8"][i])}><cylinderGeometry args={[0.1, 0.1, 0.26, 12]} />{o}</mesh>)}
      {/* casita de jengibre */}
      <group position={[0.2, 0.95, 0.05]}>
        <mesh position={[0, 0.14, 0]} material={toon("#b0703a")}><boxGeometry args={[0.36, 0.28, 0.3]} />{o}</mesh>
        <mesh position={[0, 0.36, 0]} rotation={[0, Math.PI / 4, 0]} material={toon("#ffffff")}><coneGeometry args={[0.3, 0.22, 4]} />{o}</mesh>
        <mesh position={[0, 0.08, 0.152]} material={toon("#c8102e")}><boxGeometry args={[0.08, 0.14, 0.01]} /></mesh>
      </group>
      {/* bandeja de galletas */}
      <mesh position={[-0.6, 0.97, 0.1]} material={toon("#c9ced6")}><boxGeometry args={[0.6, 0.02, 0.4]} /></mesh>
      {[-0.8, -0.6, -0.4].flatMap((x) => [0, 0.14].map((z) => <mesh key={`${x}${z}`} position={[x, 0.99, z + 0.03]} material={toon("#b0703a")}><cylinderGeometry args={[0.05, 0.05, 0.02, 10]} /></mesh>))}
    </group>
  );
}

function Teddy({ ink, ...p }: { ink: boolean; position: [number, number, number]; rotation: [number, number, number] }) {
  const b = toon("#9a6a3e"), l = toon("#d9b48a");
  const o = ink ? <Outlines thickness={1.6} color={INK} /> : null;
  return (
    <group {...p} scale={1.1}>
      <mesh position={[0, 0.2, 0]} scale={[0.17, 0.2, 0.15]} material={b}><sphereGeometry args={[1, 16, 12]} />{o}</mesh>
      <mesh position={[0, 0.2, 0.1]} scale={[0.1, 0.12, 0.06]} material={l}><sphereGeometry args={[1, 12, 10]} /></mesh>
      <mesh position={[0, 0.48, 0]} material={b}><sphereGeometry args={[0.13, 16, 12]} />{o}</mesh>
      <mesh position={[0, 0.45, 0.11]} scale={[0.06, 0.045, 0.04]} material={l}><sphereGeometry args={[1, 10, 8]} /></mesh>
      {[-1, 1].map((sx) => <mesh key={sx} position={[sx * 0.1, 0.59, 0]} material={b}><sphereGeometry args={[0.05, 10, 8]} />{o}</mesh>)}
      {[-1, 1].map((sx) => <mesh key={`a${sx}`} position={[sx * 0.18, 0.26, 0.04]} scale={[0.06, 0.1, 0.06]} material={b}><sphereGeometry args={[1, 10, 8]} /></mesh>)}
      {[-1, 1].map((sx) => <mesh key={`l${sx}`} position={[sx * 0.1, 0.06, 0.08]} scale={[0.07, 0.06, 0.09]} material={b}><sphereGeometry args={[1, 10, 8]} /></mesh>)}
      <mesh position={[0, 0.36, 0.09]} rotation={[Math.PI / 2, 0, 0]} material={toon("#c8102e")}><torusGeometry args={[0.07, 0.02, 8, 16]} /></mesh>
    </group>
  );
}

function Nutcracker({ ink, ...p }: { ink: boolean; position: [number, number, number]; rotation: [number, number, number] }) {
  const o = ink ? <Outlines thickness={1.6} color={INK} /> : null;
  return (
    <group {...p} scale={1.3}>
      {[-0.06, 0.06].map((x) => <mesh key={x} position={[x, 0.15, 0]} material={toon("#1d1d22")}><cylinderGeometry args={[0.045, 0.045, 0.3, 10]} />{o}</mesh>)}
      <mesh position={[0, 0.45, 0]} material={toon("#c8102e")}><cylinderGeometry args={[0.13, 0.12, 0.32, 14]} />{o}</mesh>
      <mesh position={[0, 0.48, 0.12]} material={toon("#e0b13f")}><boxGeometry args={[0.04, 0.26, 0.02]} /></mesh>
      <mesh position={[0, 0.7, 0]} material={toon("#f1c9a5")}><cylinderGeometry args={[0.1, 0.1, 0.18, 14]} />{o}</mesh>
      <mesh position={[0, 0.65, 0.09]} material={toon("#ffffff")}><boxGeometry args={[0.12, 0.05, 0.03]} /></mesh>
      <mesh position={[0, 0.9, 0]} material={toon("#1d1d22")}><cylinderGeometry args={[0.11, 0.11, 0.24, 14]} />{o}</mesh>
      <mesh position={[0, 0.82, 0.11]} material={toon("#e0b13f")}><boxGeometry args={[0.2, 0.03, 0.01]} /></mesh>
    </group>
  );
}

function RockingHorse({ ink, ...p }: { ink: boolean; position: [number, number, number]; rotation: [number, number, number] }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (ref.current) ref.current.rotation.x = Math.sin(clock.elapsedTime * 1.4) * 0.12; });
  const o = ink ? <Outlines thickness={1.6} color={INK} /> : null;
  const wood = toon("#e9d8bd");
  return (
    <group {...p}>
      <group ref={ref} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0.06, 0]} rotation={[0, Math.PI / 2, 0]} material={toon("#c8102e")}><torusGeometry args={[0.6, 0.03, 8, 32, Math.PI / 2.2]} /></mesh>
        <mesh position={[0, 0.5, 0]} scale={[0.14, 0.16, 0.35]} material={wood}><sphereGeometry args={[1, 16, 12]} />{o}</mesh>
        <mesh position={[0, 0.78, 0.3]} rotation={[0.5, 0, 0]} scale={[0.09, 0.2, 0.09]} material={wood}><sphereGeometry args={[1, 12, 10]} />{o}</mesh>
        <mesh position={[0, 0.95, 0.42]} scale={[0.08, 0.09, 0.15]} material={wood}><sphereGeometry args={[1, 12, 10]} />{o}</mesh>
        <mesh position={[0, 0.88, 0.24]} rotation={[0.5, 0, 0]} material={toon("#c8102e")}><boxGeometry args={[0.04, 0.32, 0.08]} /></mesh>
        <mesh position={[0, 0.66, 0]} material={toon("#1f7a4a")}><boxGeometry args={[0.3, 0.04, 0.3]} /></mesh>
        {[[-0.1, 0.22], [0.1, 0.22], [-0.1, -0.22], [0.1, -0.22]].map(([x, z], i) => <mesh key={i} position={[x, 0.24, z]} material={wood}><cylinderGeometry args={[0.03, 0.03, 0.4, 8]} /></mesh>)}
      </group>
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
      <ambientLight intensity={0.6} color="#ffd9b0" />
      <directionalLight position={[2, 6, 6]} intensity={1.1} color="#ffe2bd" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[8, 64]} /><meshToonMaterial map={wood} gradientMap={toonGradient()} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} material={toon("#9e1b2c")}><circleGeometry args={[3.7, 64]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}><ringGeometry args={[3.45, 3.6, 64]} /><meshToonMaterial color="#f4ead8" gradientMap={toonGradient()} /></mesh>
      <mesh position={[0, 3, 0]}><cylinderGeometry args={[8, 8, 6, 64, 1, true]} /><meshToonMaterial map={paper} gradientMap={toonGradient()} side={THREE.BackSide} /></mesh>
      <mesh position={[0, 0.6, 0]}><cylinderGeometry args={[7.97, 7.97, 1.2, 64, 1, true]} /><meshToonMaterial color="#f1e4cc" gradientMap={toonGradient()} side={THREE.BackSide} /></mesh>
      <Fireplace ink={ink} />
      <Window3D angle={0.78} ink={ink} />
      <Window3D angle={-0.78} ink={ink} />
      <TV ink={ink} />
      <Sofa ink={ink}>
        {/* el gato naranja (el más grande y mayor) dormido en el sofá */}
        <Cat position={[-0.6, 0.62, 0]} rot={0.4} scale={1.35} coat="orange" pose="lie" ink={ink} seed={4} />
      </Sofa>
      <CoffeeTable ink={ink} />
      <Kitchen ink={ink} />
      <Teddy ink={ink} {...around(-0.62, 4.7)} />
      <Nutcracker ink={ink} {...around(0.6, 4.8)} />
      <RockingHorse ink={ink} {...around(-2.35, 5.2)} />
      <ToyTrain radius={4.15} ink={ink} />
      {/* mascotas: la carey (la más pequeña) frente a la chimenea, el gato negro y la perrita */}
      <Cat {...around(0.5, 5.2)} scale={1} coat="tortie" pose="lie" ink={ink} seed={1} />
      <Cat {...around(1.0, 5.0)} scale={1.12} coat="black" ink={ink} seed={2} />
      <Dog {...around(-1.0, 4.95)} scale={1.25} coat="whitebrown" ink={ink} seed={3} />
      <ContactShadows position={[0, 0.02, 0]} opacity={0.45} scale={14} blur={2.4} far={3} resolution={512} color="#1a0f0a" />
    </>
  );
}

// ---------- bosque ----------
const riverZ = (x: number) => -9.5 + 2.4 * Math.sin(x * 0.14);

function River() {
  const geo = useMemo(() => {
    const pos: number[] = [];
    const idx: number[] = [];
    const N = 120;
    for (let i = 0; i <= N; i++) {
      const x = -45 + (90 * i) / N;
      const z = riverZ(x);
      pos.push(x, 0.02, z - 1.1, x, 0.02, z + 1.1);
      if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, []);
  const banks = useMemo(() => {
    const g = geo.clone();
    g.scale(1, 1, 1);
    return g;
  }, [geo]);
  const ice = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    ice.current?.children.forEach((m, i) => {
      const x = -30 + ((clock.elapsedTime * 0.6 + i * 9) % 60);
      m.position.set(x, 0.05, riverZ(x) + (i % 3 - 1) * 0.5);
    });
  });
  return (
    <>
      <mesh geometry={banks} position={[0, -0.005, 0]} scale={[1, 1, 1]} material={toon("#d9ecfa")} />
      <mesh geometry={geo} position={[0, 0.005, 0]}><meshToonMaterial color="#5aa9d6" gradientMap={toonGradient()} /></mesh>
      <group ref={ice}>
        {Array.from({ length: 7 }, (_, i) => <mesh key={i} rotation={[-Math.PI / 2, 0, i]} material={toon("#ffffff")}><circleGeometry args={[0.22 + (i % 3) * 0.1, 7]} /></mesh>)}
      </group>
    </>
  );
}

function Bridge({ ink }: { ink: boolean }) {
  const x = -2, z = riverZ(-2);
  const o = ink ? <Outlines thickness={1.8} color={INK} /> : null;
  const wood = toon("#8a5a35");
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.3, 0]} material={wood}><boxGeometry args={[1.2, 0.12, 3.2]} />{o}</mesh>
      {[-0.55, 0.55].map((xx) => (
        <group key={xx}>
          <mesh position={[xx, 0.65, 0]} material={wood}><boxGeometry args={[0.07, 0.07, 3.2]} />{o}</mesh>
          {[-1.4, -0.7, 0, 0.7, 1.4].map((zz) => <mesh key={zz} position={[xx, 0.45, zz]} material={wood}><boxGeometry args={[0.07, 0.35, 0.07]} /></mesh>)}
        </group>
      ))}
      <mesh position={[0, 0.37, 0]} material={toon("#ffffff")}><boxGeometry args={[1.1, 0.03, 3]} /></mesh>
    </group>
  );
}

function Smoke({ position }: { position: [number, number, number] }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    ref.current?.children.forEach((m, i) => {
      const t = (clock.elapsedTime * 0.35 + i / 5) % 1;
      m.position.set(Math.sin(t * 4 + i) * 0.25, t * 2.4, 0);
      m.scale.setScalar(0.25 + t * 0.6);
      ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - t);
    });
  });
  return (
    <group ref={ref} position={position}>
      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={i}><sphereGeometry args={[0.5, 10, 8]} /><meshBasicMaterial color="#e8eef5" transparent opacity={0.6} depthWrite={false} /></mesh>
      ))}
    </group>
  );
}

function LogCabin({ ink, position, rot }: { ink: boolean; position: [number, number, number]; rot: number }) {
  const logs = useMemo(
    () =>
      new THREE.MeshToonMaterial({
        gradientMap: toonGradient(),
        map: canvasTex(128, 128, (g) => {
          g.fillStyle = "#8a5a35";
          g.fillRect(0, 0, 128, 128);
          g.fillStyle = "#6b4226";
          for (let y = 0; y < 128; y += 16) g.fillRect(0, y + 12, 128, 4);
        }, [2, 2]),
      }),
    [],
  );
  const o = ink ? <Outlines thickness={2.2} color={INK} /> : null;
  return (
    <group position={position} rotation={[0, rot, 0]} scale={1.3}>
      <mesh position={[0, 1.1, 0]} material={logs}><boxGeometry args={[3.4, 2.2, 2.6]} />{o}</mesh>
      <mesh position={[0, 2.85, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1.55, 1, 1.25]} material={toon("#ffffff")}><coneGeometry args={[2.1, 1.5, 4]} />{o}</mesh>
      <mesh position={[1, 3.2, -0.4]} material={toon("#7c3220")}><boxGeometry args={[0.45, 1.2, 0.45]} />{o}</mesh>
      <Smoke position={[1, 3.9, -0.4]} />
      <mesh position={[-0.7, 0.7, 1.31]} material={toon("#4a2a17")}><boxGeometry args={[0.7, 1.4, 0.05]} /></mesh>
      {[0.7].map((x) => (
        <group key={x} position={[x, 1.3, 1.31]}>
          <mesh><planeGeometry args={[0.8, 0.7]} /><meshBasicMaterial color="#ffcf6a" toneMapped={false} /></mesh>
          <mesh position={[0, 0, 0.01]} material={toon("#f4ead8")}><boxGeometry args={[0.06, 0.7, 0.02]} /></mesh>
          <mesh position={[0, 0, 0.01]} material={toon("#f4ead8")}><boxGeometry args={[0.8, 0.06, 0.02]} /></mesh>
        </group>
      ))}
      <mesh position={[-0.7, 1.55, 1.36]} rotation={[Math.PI / 2, 0, 0]} material={toon("#2a7d45")}><torusGeometry args={[0.18, 0.06, 8, 20]} /></mesh>
    </group>
  );
}

function Mountains() {
  const peaks = useMemo(() => {
    const r = rng(41);
    return Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2 + r() * 0.2;
      const d = 34 + r() * 10;
      return { p: [Math.sin(a) * d, 0, -Math.cos(a) * d] as [number, number, number], rad: 8 + r() * 6, h: 11 + r() * 9 };
    });
  }, []);
  return (
    <>
      {peaks.map((m, i) => (
        <group key={i} position={m.p}>
          <mesh position={[0, m.h / 2, 0]} material={toon(i % 2 ? "#8fa6c4" : "#7f97b8")}><coneGeometry args={[m.rad, m.h, 7]} /></mesh>
          <mesh position={[0, m.h * 0.78, 0]} material={toon("#ffffff")}><coneGeometry args={[m.rad * 0.36, m.h * 0.44, 7]} /></mesh>
        </group>
      ))}
    </>
  );
}

function Forest({ ink }: { ink: boolean }) {
  const pines = useMemo(() => {
    const r = rng(77);
    const out: { p: [number, number, number]; s: number }[] = [];
    let tries = 0;
    while (out.length < 26 && tries++ < 500) {
      const a = r() * Math.PI * 2, d = 6.2 + r() * 13;
      const x = Math.sin(a) * d, z = -Math.cos(a) * d;
      if (Math.abs(z - riverZ(x)) < 2.2) continue; // no en el río
      if (Math.hypot(x - 9.75, z + 16.9) < 4.5) continue; // no sobre la cabaña
      if (z > 3 && Math.abs(x) < 6) continue; // deja libre el primer plano
      out.push({ p: [x, 0, z], s: 0.8 + r() * 1.1 });
    }
    return out;
  }, []);
  return (
    <>
      <color attach="background" args={["#cfe3f3"]} />
      <fog attach="fog" args={["#cfe3f3", 22, 58]} />
      <ambientLight intensity={0.8} color="#ffffff" />
      <hemisphereLight args={["#dbeeff", "#ffffff", 0.45]} />
      <directionalLight position={[6, 10, 4]} intensity={1.5} color="#fff1d6" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={toon("#f6f9fd")}><circleGeometry args={[70, 64]} /></mesh>
      <Mountains />
      <River />
      <Bridge ink={ink} />
      <LogCabin ink={ink} position={[9.75, 0, -16.9]} rot={-0.5} />
      {pines.map((t, i) => <Pine key={i} position={t.p} scale={t.s} ink={ink} />)}
      <Deer position={[-6.2, 0, -5.2]} rot={0.9} scale={1.6} ink={ink} seed={1} />
      <Deer position={[-7.8, 0, -3.6]} rot={1.6} scale={1.35} ink={ink} seed={2.5} />
      <Fox position={[-6.3, 0, -1.2]} rot={1.1} scale={1.6} ink={ink} />
      <Rabbit position={[5.4, 0, -2.9]} scale={1.5} ink={ink} seed={1} />
      <Rabbit position={[6.5, 0, -1.4]} scale={1.3} ink={ink} seed={2.2} />
      <Rabbit position={[4.4, 0, -4.2]} scale={1.4} ink={ink} seed={3.1} />
      <Birds count={6} radius={9} height={5.5} color="#c8102e" />
      {/* primer plano: dos tortugas marinas, una tortuga de tierra y los dos siameses */}
      <Turtle position={[-4.4, 0, 2.0]} rot={0.9} scale={1.6} kind="sea" ink={ink} seed={1} />
      <Turtle position={[-3.7, 0, 3.0]} rot={0.5} scale={1.5} kind="sea" ink={ink} seed={2} />
      <Turtle position={[-4.9, 0, 0.7]} rot={1.2} scale={1.6} kind="land" ink={ink} seed={3} />
      <Cat position={[4.4, 0, 1.6]} rot={-0.9} scale={1.25} coat="siamese" ink={ink} seed={5} />
      <Cat position={[4.9, 0, 0.2]} rot={-1.4} scale={1.2} coat="siamese" pose="lie" ink={ink} seed={6} />
      <ContactShadows position={[0, 0.005, 0]} opacity={0.3} scale={16} blur={2.4} far={3} resolution={512} color="#4a5a78" />
    </>
  );
}

// ---------- ciudad nevada de noche ----------
function windowsTex(seed: number) {
  return canvasTex(128, 256, (g) => {
    const r = rng(seed);
    g.fillStyle = "#2c2a3e";
    g.fillRect(0, 0, 128, 256);
    for (let y = 10; y < 250; y += 24) for (let x = 10; x < 120; x += 22) {
      g.fillStyle = r() > 0.45 ? (r() > 0.5 ? "#ffd27a" : "#ffe9b0") : "#3d3a55";
      g.fillRect(x, y, 12, 14);
    }
  }, [1, 1]);
}

function Skyline() {
  const blocks = useMemo(() => {
    const r = rng(12);
    return Array.from({ length: 22 }, (_, i) => {
      const a = -1.5 + (3 * i) / 21 + (r() - 0.5) * 0.08;
      const d = 24 + r() * 10;
      return { a, d, w: 3 + r() * 3, h: 8 + r() * 14, seed: i + 3, tone: ["#3a3858", "#433f63", "#35334f"][i % 3] };
    });
  }, []);
  const mats = useMemo(() => blocks.map((b) => {
    const t = windowsTex(b.seed);
    t.repeat.set(Math.max(1, Math.round(b.w / 2)), Math.max(1, Math.round(b.h / 6)));
    return new THREE.MeshToonMaterial({ color: b.tone, map: t, gradientMap: toonGradient(), emissive: "#ffffff", emissiveMap: t, emissiveIntensity: 0.55 });
  }), [blocks]);
  return (
    <>
      {blocks.map((b, i) => (
        <mesh key={i} position={[Math.sin(b.a) * b.d, b.h / 2, -Math.cos(b.a) * b.d]} rotation={[0, -b.a, 0]} material={mats[i]}>
          <boxGeometry args={[b.w, b.h, 2.5]} />
        </mesh>
      ))}
    </>
  );
}

function Shops({ ink }: { ink: boolean }) {
  const colors = ["#b85c4a", "#6b8fb5", "#d9b26b", "#7a9a6b", "#a5677f", "#c98a4b", "#5f7f9a"];
  const o = ink ? <Outlines thickness={2} color={INK} /> : null;
  return (
    <>
      {colors.map((c, i) => {
        const x = -15 + i * 5, h = 3.2 + (i % 3) * 0.8;
        return (
          <group key={i} position={[x, 0, -11]}>
            <mesh position={[0, h / 2, 0]} material={toon(c)}><boxGeometry args={[4.6, h, 2]} />{o}</mesh>
            <mesh position={[0, 1.05, 1.01]}><planeGeometry args={[3, 1.4]} /><meshBasicMaterial color="#ffd894" toneMapped={false} /></mesh>
            <mesh position={[0, 1.95, 1.2]} rotation={[0.5, 0, 0]} material={toon(i % 2 ? "#c8102e" : "#1f7a4a")}><boxGeometry args={[3.4, 0.08, 0.7]} />{o}</mesh>
            <mesh position={[0, h + 0.08, 0]} material={toon("#ffffff")}><boxGeometry args={[4.7, 0.16, 2.1]} /></mesh>
            <mesh position={[0, 2.6, 1.03]} rotation={[Math.PI / 2, 0, 0]} material={toon("#2a7d45")}><torusGeometry args={[0.28, 0.08, 8, 20]} /></mesh>
          </group>
        );
      })}
    </>
  );
}

function Lamp({ position, light = false }: { position: [number, number, number]; light?: boolean }) {
  return (
    <group position={position}>
      <mesh position={[0, 1.5, 0]} material={toon("#1f3a2c")}><cylinderGeometry args={[0.06, 0.09, 3, 10]} /></mesh>
      <mesh position={[0, 3.1, 0]}><sphereGeometry args={[0.18, 14, 10]} /><meshBasicMaterial color="#fff1c2" toneMapped={false} /></mesh>
      <sprite position={[0, 3.1, 0]} scale={[1.8, 1.8, 1]}>
        <spriteMaterial map={glowTexture()} color="#ffd98a" transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </sprite>
      {light && <pointLight position={[0, 2.9, 0]} color="#ffcf7a" intensity={3} distance={7} />}
    </group>
  );
}

function Bench({ ink, children, ...p }: { ink: boolean; position: [number, number, number]; rotation?: [number, number, number]; children?: React.ReactNode }) {
  const o = ink ? <Outlines thickness={1.6} color={INK} /> : null;
  const wood = toon("#8a5a35");
  return (
    <group {...p}>
      <mesh position={[0, 0.45, 0]} material={wood}><boxGeometry args={[1.6, 0.08, 0.5]} />{o}</mesh>
      <mesh position={[0, 0.8, -0.22]} material={wood}><boxGeometry args={[1.6, 0.35, 0.06]} />{o}</mesh>
      {[-0.7, 0.7].map((x) => <mesh key={x} position={[x, 0.3, 0]} material={toon("#2b2b3a")}><boxGeometry args={[0.07, 0.6, 0.5]} /></mesh>)}
      <mesh position={[0, 0.5, 0]} material={toon("#ffffff")}><boxGeometry args={[1.5, 0.03, 0.45]} /></mesh>
      {children}
    </group>
  );
}

function City({ ink }: { ink: boolean }) {
  return (
    <>
      <color attach="background" args={["#0f1838"]} />
      <fog attach="fog" args={["#0f1838", 22, 60]} />
      <ambientLight intensity={0.55} color="#a9bdf5" />
      <hemisphereLight args={["#8fa8e8", "#ffffff", 0.4]} />
      <directionalLight position={[-6, 9, -5]} intensity={1.1} color="#dbe6ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={toon("#eef3fb")}><circleGeometry args={[70, 64]} /></mesh>
      {/* calle con aceras */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -7.4]} material={toon("#3a3f4b")}><planeGeometry args={[80, 3]} /></mesh>
      {Array.from({ length: 20 }, (_, i) => <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-38 + i * 4, 0.02, -7.4]} material={toon("#f4f4f4")}><planeGeometry args={[1.4, 0.1]} /></mesh>)}
      {[-5.6, -9.2].map((z) => <mesh key={z} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, z]} material={toon("#c9cfda")}><planeGeometry args={[80, 0.6]} /></mesh>)}
      <Skyline />
      <Shops ink={ink} />
      {[-12, -4, 4, 12].map((x, i) => <Lamp key={x} position={[x, 0, -5.4]} light={i === 1 || i === 2} />)}
      <Car z={-7} ink={ink} />
      <Walker from={[-14, 0, -5.6]} to={[-3, 0, -5.6]} coat="#2f4f8f" hat="#c8102e" bags={2} phase={0} />
      <Walker from={[3, 0, -5.7]} to={[14, 0, -5.7]} coat="#7b1630" hat="#fbf8f2" bags={1} phase={7} speed={0.3} />
      <Walker from={[-10, 0, -9.3]} to={[10, 0, -9.3]} coat="#1f7a4a" hat="#e0b13f" bags={2} phase={3} speed={0.22} />
      <Walker from={[12, 0, -9.2]} to={[-6, 0, -9.2]} coat="#e0b13f" hat="#1f7a4a" skin="#a26a45" bags={1} phase={11} />
      {/* pista de patinaje */}
      <group position={[-7.2, 0, 0.4]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} scale={[1, 0.7, 1]}><circleGeometry args={[2.6, 48]} /><meshToonMaterial color="#cfe9f7" gradientMap={toonGradient()} /></mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.12, 0]} scale={[1, 0.7, 1]} material={toon("#ffffff")}><torusGeometry args={[2.6, 0.1, 8, 64]} /></mesh>
        <Skater center={[0, 0.05, 0]} rx={1.9} rz={1.2} coat="#c8102e" hat="#fbf8f2" phase={0} />
        <Skater center={[0, 0.05, 0]} rx={1.6} rz={1.0} coat="#2ec4b6" hat="#7b1630" phase={2.1} speed={0.5} />
        <Skater center={[0, 0.05, 0]} rx={1.3} rz={0.8} coat="#e0218a" hat="#e0b13f" skin="#a26a45" phase={4} speed={0.35} />
      </group>
      {/* primer plano: banco con los dos loritos y la perrita (rottweiler viejita) */}
      <Bench ink={ink} position={[4.9, 0, 1.0]} rotation={[0, -1.05, 0]}>
        <Parrot position={[-0.35, 0.98, -0.22]} rot={0.3} scale={1.7} ink={ink} seed={1} />
        <Parrot position={[0.05, 0.98, -0.22]} rot={-0.4} scale={1.6} ink={ink} seed={2.3} />
      </Bench>
      <Dog position={[4.2, 0, 2.5]} rot={-0.7} scale={1.35} coat="rottie" ink={ink} seed={7} />
      <Lamp position={[5.9, 0, -0.6]} light />
      <ContactShadows position={[0, 0.005, 0]} opacity={0.28} scale={16} blur={2.4} far={3} resolution={512} color="#243058" />
    </>
  );
}

export default function Ambient3D({ kind, ink }: { kind: Ambient; ink: boolean }) {
  if (kind === "salon") return <LivingRoom ink={ink} />;
  if (kind === "bosque") return <Forest ink={ink} />;
  if (kind === "ciudad") return <City ink={ink} />;
  return <Studio ink={ink} />;
}
