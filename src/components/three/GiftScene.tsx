"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls, PerformanceMonitor } from "@react-three/drei";
import Ambient3D from "./Ambient3D";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import ChristmasTree from "./ChristmasTree";
import GiftMesh from "./Gift";
import { glowTexture } from "./textures";
import { GIFTS, type GiftSpec } from "@/lib/gifts";
import { Reflections, setRim } from "./look";
import { LIGHTS, type Ambient, type TreeConfig } from "@/lib/tree";
import type { DayView } from "@/lib/calendar";

// Distancia a la cámara del regalo elegido. Casi fija, así cada regalo se ve más grande
// o más pequeño según su tamaño real (los muy grandes se alejan un poco para que quepan).
const focusDist = (s: GiftSpec) => 2.5 + Math.max(s.w, s.h, s.d) * 1.1;
const FOCUS_DIST = 2.5;
// altura a la que mira la cámara (más alta = árbol más abajo en pantalla, deja sitio a la cabecera)
const TARGET_Y = 2.05;

// reflejos y luz de contorno según el ambiente
const AIR: Record<Ambient, { env: "calido" | "claro" | "noche"; power: number; rim: [string, number] }> = {
  salon: { env: "calido", power: 0.45, rim: ["#ffd2a0", 0.5] },
  estudio: { env: "claro", power: 0.5, rim: ["#ffffff", 0.35] },
  bosque: { env: "claro", power: 0.5, rim: ["#e6f2ff", 0.45] },
  ciudad: { env: "noche", power: 0.6, rim: ["#ffd9a0", 0.6] },
};

const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);

function GiftNode({
  spec,
  view,
  focused,
  anyFocused,
  ink,
  floor,
  onPick,
}: {
  spec: GiftSpec;
  view?: DayView;
  focused: boolean;
  anyFocused: boolean;
  ink: boolean;
  floor: number;
  onPick: (day: number) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const spin = useRef(0);
  const hover = useRef(false);
  const home = useMemo(() => new THREE.Vector3(spec.x, floor, spec.z), [spec.x, spec.z, floor]);
  const homeQ = useMemo(() => new THREE.Quaternion().setFromAxisAngle(up, spec.rot), [spec.rot]);
  const { camera } = useThree();

  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const k = 1 - Math.exp(-dt * 5.5);
    if (focused) {
      // delante de la cámara, un poco más abajo del centro, girando despacio
      camera.getWorldDirection(tmpV);
      const dist = focusDist(spec);
      const target = camera.position.clone().addScaledVector(tmpV, dist);
      // centrado un poco por encima del medio (abajo va el panel con el número)
      target.addScaledVector(camera.up, dist * 0.07 - spec.h * 0.5);
      g.position.lerp(target, k);
      spin.current += dt * 0.55;
      const yaw = Math.atan2(camera.position.x - g.position.x, camera.position.z - g.position.z);
      tmpQ.setFromAxisAngle(up, yaw + Math.sin(spin.current) * 0.5);
      g.quaternion.slerp(tmpQ, k);
    } else {
      tmpV.copy(home);
      if (hover.current && !anyFocused) tmpV.y += 0.06;
      g.position.lerp(tmpV, k);
      g.quaternion.slerp(homeQ, k);
    }
  });

  const click = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (e.delta > 8 || anyFocused) return; // fue un arrastre para girar la escena
    onPick(spec.day);
  };

  const opened = !!view?.openedAt && !!view?.unlocked;
  const photoUrl = view?.photo ? `/api/days/${spec.day}/photo?size=thumb&v=${view.photo.v}` : null;
  return (
    <group
      ref={ref}
      position={home}
      quaternion={homeQ}
      onClick={click}
      onPointerOver={(e) => {
        e.stopPropagation();
        hover.current = true;
        if (!anyFocused) document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        hover.current = false;
        document.body.style.cursor = "";
      }}
      renderOrder={focused ? 10 : 0}
    >
      <GiftMesh spec={spec} ink={ink} opened={opened} photoUrl={photoUrl} />
    </group>
  );
}

// Velo blanco entre el regalo elegido y el resto de la escena.
function Veil({ on, onTap, dark }: { on: boolean; onTap: () => void; dark: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: dark ? "#140e0c" : "#fffaf3", transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false }), [dark]);
  const { camera } = useThree();
  useFrame((_, dt) => {
    const m = ref.current;
    if (!m) return;
    camera.getWorldDirection(tmpV);
    m.position.copy(camera.position).addScaledVector(tmpV, FOCUS_DIST + 1.9);
    m.quaternion.copy(camera.quaternion);
    mat.opacity += ((on ? 0.72 : 0) - mat.opacity) * (1 - Math.exp(-dt * 6));
    m.visible = mat.opacity > 0.01;
  });
  return (
    <mesh
      ref={ref}
      material={mat}
      onClick={(e) => {
        if (!on) return;
        e.stopPropagation();
        onTap();
      }}
    >
      <planeGeometry args={[30, 30]} />
    </mesh>
  );
}

// Copos de nieve cayendo suavemente en la escena.
function SnowFall() {
  const geo = useMemo(() => {
    const n = 450;
    const p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * 4.6;
      p[i * 3] = Math.cos(a) * rr;
      p[i * 3 + 1] = Math.random() * 6;
      p[i * 3 + 2] = Math.sin(a) * rr;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return g;
  }, []);
  useFrame((_, dt) => {
    const a = geo.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) {
      let y = a.getY(i) - dt * (0.25 + (i % 7) * 0.04);
      if (y < 0) y = 6;
      a.setY(i, y);
      a.setX(i, a.getX(i) + Math.sin(y * 2 + i) * dt * 0.05);
    }
    a.needsUpdate = true;
  });
  return (
    <points geometry={geo}>
      <pointsMaterial size={0.06} map={glowTexture()} color="#b9cde2" transparent opacity={0.9} depthWrite={false} toneMapped={false} />
    </points>
  );
}

function Controls({ enabled }: { enabled: boolean }) {
  const ref = useRef<OrbitControlsImpl>(null);
  const touched = useRef(false);
  const { camera, size } = useThree();
  const portrait = size.width / size.height < 0.85;
  useEffect(() => {
    const dist = portrait ? 14.5 : 10.2;
    const dir = camera.position.clone().sub(new THREE.Vector3(0, TARGET_Y, 0)).normalize();
    camera.position.copy(new THREE.Vector3(0, TARGET_Y, 0).addScaledVector(dir, dist));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portrait]);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const stop = () => (touched.current = true);
    c.addEventListener("start", stop);
    return () => c.removeEventListener("start", stop);
  }, []);
  useFrame(() => {
    if (ref.current) ref.current.autoRotate = enabled && !touched.current;
  });
  return (
    <OrbitControls
      ref={ref}
      target={[0, TARGET_Y, 0]}
      enabled={enabled}
      enablePan={false}
      minDistance={4.2}
      maxDistance={portrait ? 16 : 12}
      minPolarAngle={Math.PI * 0.22}
      maxPolarAngle={Math.PI * 0.47}
      autoRotateSpeed={0.5}
      enableDamping
    />
  );
}

// Si el teléfono no llega, baja un poco la nitidez en vez de ir a tirones (espera a que termine de cargar).
function Smooth({ onSlow }: { onSlow: () => void }) {
  const [on, setOn] = useState(false);
  useEffect(() => { const t = setTimeout(() => setOn(true), 5000); return () => clearTimeout(t); }, []);
  return on ? <PerformanceMonitor bounds={() => [38, 200]} onDecline={onSlow} /> : null;
}

export default function GiftScene({
  tree,
  days,
  focused,
  onPick,
  onClear,
  ink = true,
  onPhoto,
}: {
  onPhoto?: (day: number) => void;
  tree: TreeConfig;
  days: DayView[];
  focused: number | null;
  onPick: (day: number) => void;
  onClear: () => void;
  ink?: boolean;
}) {
  const photos = useMemo(
    () => days.filter((d) => d.openedAt && d.photo).map((d) => `/api/days/${d.day}/photo?size=thumb&v=${d.photo!.v}`),
    [days],
  );
  const air = AIR[tree.ambient], floor = tree.ambient === "salon" ? 0.022 : 0; // grosor de la alfombra
  setRim(...air.rim);
  const [sharp, setSharp] = useState(2);
  return (
    <Canvas
      dpr={[1, sharp]}
      camera={{ position: [0, 6.2, 8.2], fov: 40 }}
      gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping }}
      onPointerMissed={() => focused !== null && onClear()}
    >
      <Smooth onSlow={() => setSharp((v) => (v > 1.5 ? 1.5 : v > 1.25 ? 1.25 : 1))} />
      <Reflections kind={air.env} intensity={air.power} />
      <Ambient3D kind={tree.ambient} ink={ink} lights={LIGHTS[tree.lights].colors} />
      <group position={[0, floor, 0]} onClick={(e) => e.stopPropagation()}>
        <ChristmasTree config={tree} photos={photos} ink={ink} onPhoto={onPhoto} />
      </group>
      {GIFTS.map((g) => (
        <GiftNode
          key={g.day}
          spec={g}
          view={days.find((d) => d.day === g.day)}
          focused={focused === g.day}
          anyFocused={focused !== null}
          ink={ink}
          floor={floor}
          onPick={onPick}
        />
      ))}
      {tree.ambient !== "salon" && <SnowFall />}
      <Veil on={focused !== null} onTap={onClear} dark={tree.ambient === "salon" || tree.ambient === "ciudad"} />
      <Controls enabled={focused === null} />
    </Canvas>
  );
}
