"use client";
import { Component, Suspense, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Model } from "./Model";
import { glowTexture } from "./textures";

// Mascotas y juguetes esculpidos (scripts/modelos), con vida en reposo: respiran, parpadean, mueven la cola.
export type V3 = [number, number, number];

// Si un modelo no llega a descargarse, la escena sigue sin él.
export class Safe extends Component<{ children: React.ReactNode; fallback?: React.ReactNode }, { bad: boolean }> {
  override state = { bad: false };
  static getDerivedStateFromError() { return { bad: true }; }
  override render() { return this.state.bad ? (this.props.fallback ?? null) : <Suspense fallback={this.props.fallback ?? null}>{this.props.children}</Suspense>; }
}

type PetProps = { name: string; position: V3; rot?: number; scale?: number; ink: boolean; seed?: number; wag?: [number, number]; look?: number; axis?: "y" | "z" };
export function Pet({ name, position, rot = 0, scale = 1, ink, seed = 1, wag = [1.3, 0.22], look = 0.22, axis = "y" }: PetProps) {
  const refs = useRef<Record<string, THREE.Group | null>>({});
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed * 7.3, { body, head, tail, eyes } = refs.current;
    if (body) body.scale.set(1 + Math.sin(t * 1.9) * 0.006, 1 + Math.sin(t * 1.9) * 0.012, 1);
    if (tail) tail.rotation[axis] = Math.sin(t * wag[0]) * wag[1] * (0.65 + 0.35 * Math.sin(t * 0.37));
    if (head) {
      // mira a un lado y a otro con pausas, y ladea la cabeza
      const s = Math.sin(t * 0.33) + Math.sin(t * 0.21 + 1.7);
      head.rotation.y = Math.tanh(s * 2.2) * look;
      head.rotation.z = Math.tanh(Math.sin(t * 0.27 + 2) * 3) * look * 0.35;
      head.rotation.x = Math.sin(t * 0.8) * 0.02;
    }
    const { flipL, flipR } = refs.current; // aletas de las tortugas marinas
    if (flipL && flipR) { const k = Math.sin(t * 0.9) * 0.16; flipL.rotation.y = k; flipR.rotation.y = -k; flipL.rotation.z = flipR.rotation.z = 0; }
    if (eyes) { const b = (t * 0.27) % 1; eyes.scale.y = b < 0.035 || (b > 0.06 && b < 0.085) ? 0.08 : 1; }
  });
  return (
    <Safe>
      <group position={position} rotation={[0, rot, 0]} scale={scale}>
        <Model name={name} ink={ink} refs={refs} />
      </group>
    </Safe>
  );
}

// Cardenales volando en círculo sobre la escena.
export function Flock({ count = 4, radius = 7.5, height = 4.6, ink }: { count?: number; radius?: number; height?: number; ink: boolean }) {
  return <>{Array.from({ length: count }, (_, i) => <Bird key={i} i={i} n={count} radius={radius} height={height} ink={ink} />)}</>;
}
function Bird({ i, n, radius, height, ink }: { i: number; n: number; radius: number; height: number; ink: boolean }) {
  const ref = useRef<THREE.Group>(null), refs = useRef<Record<string, THREE.Group | null>>({});
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, g = ref.current, { wingL, wingR } = refs.current, a = t * 0.2 + (i / n) * 6.283 + Math.sin(i * 5.1) * 0.35, r = radius + Math.sin(t * 0.31 + i * 2) * 0.9 + (i % 2) * 1.1, glide = THREE.MathUtils.smoothstep(Math.sin(t * 0.7 + i * 2.3), 0.35, 0.8);
    if (!g) return;
    g.position.set(Math.sin(a) * r, height + Math.sin(t * 0.8 + i * 1.7) * 0.45 + (i % 3) * 0.4, Math.cos(a) * r);
    g.rotation.set(0, a + Math.PI / 2, 0.16);
    const f = Math.sin(t * 13 + i * 2) * 0.75 * (1 - glide) + 0.12 * glide;
    if (wingL) wingL.rotation.z = f;
    if (wingR) wingR.rotation.z = -f;
  });
  return <group ref={ref} scale={1.5}><Safe><Model name="cardenal" ink={ink} px={1.2} refs={refs} /></Safe></group>;
}

// Caballito: rueda sobre sus balancines (radio 1.1 m) sin patinar.
export function RockingHorse({ position, rot, scale = 1, ink }: { position: V3; rot: number; scale?: number; ink: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const a = Math.sin(clock.elapsedTime * 1.5) * 0.1, g = ref.current;
    if (!g) return;
    g.rotation.x = a;
    g.position.set(0, 1.13 - Math.cos(a) * 1.13, -1.13 * Math.sin(a) + 1.1 * a);
  });
  return (
    <Safe>
      <group position={position} rotation={[0, rot, 0]} scale={scale}>
        <group ref={ref}><Model name="caballito" ink={ink} /></group>
      </group>
    </Safe>
  );
}

// Trenecito dando vueltas al árbol, con vapor.
const CARS = ["tren-loco", "tren-regalos", "tren-arbol", "tren-dulces"];
export function ToyTrain({ radius = 4.15, speed = 0.2, y = 0.06, ink }: { radius?: number; speed?: number; y?: number; ink: boolean }) {
  const cars = useRef<THREE.Group>(null), puffs = useRef<THREE.Group>(null);
  const mats = useMemo(() => Array.from({ length: 6 }, () => new THREE.SpriteMaterial({ map: glowTexture(), color: "#fff4e6", transparent: true, opacity: 0, depthWrite: false, toneMapped: false })), []);
  const at = (a: number, d = 0) => [Math.cos(a) * (radius + d), -Math.sin(a) * (radius + d)] as const;
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, a0 = t * speed;
    cars.current?.children.forEach((c, i) => {
      const a = a0 - i * 0.125 - (i ? 0.012 : 0), [x, z] = at(a);
      c.position.set(x, y + Math.abs(Math.sin(t * 9 + i)) * 0.003, z);
      c.rotation.y = a + Math.PI;
    });
    puffs.current?.children.forEach((p, i) => {
      const k = (t * 0.42 + i / 6) % 1, [x, z] = at(a0 - k * 0.42 * speed * 2.2 + 0.036);
      p.position.set(x, y + 0.42 + k * 0.62, z);
      p.scale.setScalar(0.12 + k * 0.4);
      mats[i].opacity = 0.5 * Math.min(1, k * 8) * (1 - k) ** 1.4;
    });
  });
  return (
    <>
      <group ref={cars}>
        {CARS.map((n) => <group key={n}><Safe><Model name={n} ink={ink} px={1.2} /></Safe></group>)}
      </group>
      <group ref={puffs}>{mats.map((m, i) => <sprite key={i} material={m} raycast={() => null} />)}</group>
    </>
  );
}
