"use client";
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import ChristmasTree from "./ChristmasTree";
import GiftMesh from "./Gift";
import { glowTexture } from "./textures";
import { GIFTS, type GiftSpec } from "@/lib/gifts";
import type { TreeConfig } from "@/lib/tree";
import type { DayView } from "@/lib/calendar";

// Distancia a la cámara del regalo elegido. Casi fija, así cada regalo se ve más grande
// o más pequeño según su tamaño real (los muy grandes se alejan un poco para que quepan).
const focusDist = (s: GiftSpec) => 2.5 + Math.max(s.w, s.h, s.d) * 1.1;
const FOCUS_DIST = 2.5;

const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);

function GiftNode({
  spec,
  view,
  focused,
  anyFocused,
  ink,
  onPick,
}: {
  spec: GiftSpec;
  view?: DayView;
  focused: boolean;
  anyFocused: boolean;
  ink: boolean;
  onPick: (day: number) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const spin = useRef(0);
  const hover = useRef(false);
  const home = useMemo(() => new THREE.Vector3(spec.x, 0, spec.z), [spec.x, spec.z]);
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
function Veil({ on, onTap }: { on: boolean; onTap: () => void }) {
  const ref = useRef<THREE.Mesh>(null);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#fffaf3", transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), []);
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
    const dist = portrait ? 12.5 : 8.1;
    const dir = camera.position.clone().sub(new THREE.Vector3(0, 1.3, 0)).normalize();
    camera.position.copy(new THREE.Vector3(0, 1.3, 0).addScaledVector(dir, dist));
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
      target={[0, 1.3, 0]}
      enabled={enabled}
      enablePan={false}
      minDistance={4.2}
      maxDistance={portrait ? 14 : 9.5}
      minPolarAngle={Math.PI * 0.22}
      maxPolarAngle={Math.PI * 0.47}
      autoRotateSpeed={0.5}
      enableDamping
    />
  );
}

export default function GiftScene({
  tree,
  days,
  focused,
  onPick,
  onClear,
  ink = true,
}: {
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
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 2.9, 7.6], fov: 40 }}
      gl={{ antialias: true, toneMapping: THREE.NoToneMapping }}
      onCreated={({ gl }) => gl.setClearColor("#ffffff")}
      onPointerMissed={() => focused !== null && onClear()}
    >
      <ambientLight intensity={0.9} color="#fff6ea" />
      <directionalLight position={[3.5, 6, 5]} intensity={2.1} color="#fff3df" />
      <directionalLight position={[-4, 2, -3]} intensity={0.35} color="#dfe9ff" />
      <ChristmasTree config={tree} photos={photos} ink={ink} />
      {GIFTS.map((g) => (
        <GiftNode
          key={g.day}
          spec={g}
          view={days.find((d) => d.day === g.day)}
          focused={focused === g.day}
          anyFocused={focused !== null}
          ink={ink}
          onPick={onPick}
        />
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[20, 64]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      <ContactShadows position={[0, 0.005, 0]} opacity={0.32} scale={9} blur={2.2} far={3} resolution={512} color="#5a3a2a" />
      <SnowFall />
      <Veil on={focused !== null} onTap={onClear} />
      <Controls enabled={focused === null} />
    </Canvas>
  );
}
