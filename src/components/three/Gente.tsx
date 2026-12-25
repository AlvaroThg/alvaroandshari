"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Model } from "./Model";
import { Safe } from "./Pets";
import { Shadows, type Blob } from "./Shadows";

// Gente paseando y patinando, y el carro rojo vino dando la vuelta a la plaza (modelos de scripts/modelos/gente.mjs).
type Refs = Record<string, THREE.Group | null>;
const FOOT: Blob[] = [{ x: 0, z: 0, w: 0.34, d: 0.3, soft: 0.22, strength: 0.75, y: 0.02 }];
const CAR: Blob[] = [{ x: 0, z: 0, w: 0.95, d: 2.0, soft: 0.3, strength: 0.85, y: 0.02 }];
const set = (r: Refs, k: string, x: number, z = 0) => { const g = r[k]; if (g) { g.rotation.x = x; g.rotation.z = z; } };
const blink = (r: Refs, t: number) => { const e = r.eyes, b = (t * 0.27) % 1; if (e) e.scale.y = b < 0.035 ? 0.08 : 1; };

// camina en círculo alrededor de la plaza; dir = 1 en un sentido, -1 en el otro
export function Walker({ name, radius, phase, dir = 1, speed = 0.55, y = 0, scale = 1.15, ink, carry = false }: { name: string; radius: number; phase: number; dir?: 1 | -1; speed?: number; y?: number; scale?: number; ink: boolean; carry?: boolean }) {
  const ref = useRef<THREE.Group>(null), refs = useRef<Refs>({});
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, a = phase + (dir * speed * t) / radius, f = t * speed * 9.5 + phase * 7, g = ref.current, r = refs.current, s = Math.sin(f);
    if (!g) return;
    g.position.set(Math.sin(a) * radius, y + Math.abs(Math.cos(f)) * 0.022, Math.cos(a) * radius);
    g.rotation.set(0, a + (dir * Math.PI) / 2, s * 0.03);
    set(r, "legL", s * 0.55); set(r, "legR", -s * 0.55);
    if (!carry) { set(r, "armL", -s * 0.42); set(r, "armR", s * 0.42); }
    if (r.head) r.head.rotation.set(0.03 * Math.sin(f * 2), 0.35 * Math.tanh(2 * Math.sin(t * 0.4 + phase)), 0);
    blink(r, t + phase);
  });
  return <group ref={ref} scale={scale}><Safe><Model name={name} ink={ink} refs={refs} px={1.3} /><Shadows items={FOOT} color="#0c1030" /></Safe></group>;
}

export function Skater({ name, center, rx, rz, phase, speed = 0.42, dir = 1, scale = 1.05, ink }: { name: string; center: [number, number, number]; rx: number; rz: number; phase: number; speed?: number; dir?: 1 | -1; scale?: number; ink: boolean }) {
  const ref = useRef<THREE.Group>(null), refs = useRef<Refs>({});
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, a = phase + dir * speed * t, g = ref.current, r = refs.current, s = Math.sin(t * 2.4 + phase * 3);
    if (!g) return;
    g.position.set(center[0] + Math.sin(a) * rx, center[1], center[2] + Math.cos(a) * rz);
    g.rotation.set(0.1, Math.atan2(dir * Math.cos(a) * rx, -dir * Math.sin(a) * rz), -dir * 0.13 + s * 0.05, "YXZ");
    set(r, "legL", 0.42 * Math.max(0, s), -0.16 * Math.max(0, s)); set(r, "legR", 0.42 * Math.max(0, -s), 0.16 * Math.max(0, -s)); // empuja con un pie y con el otro
    set(r, "armL", -s * 0.3, -0.75 - s * 0.12); set(r, "armR", s * 0.3, 0.75 - s * 0.12);
    blink(r, t + phase);
  });
  return <group ref={ref} scale={scale}><Safe><Model name={name} ink={ink} refs={refs} px={1.3} /><Shadows items={FOOT} color="#16325a" /></Safe></group>;
}

export function Car({ radius, speed = 1.35, y = 0, scale = 1, ink }: { radius: number; speed?: number; y?: number; scale?: number; ink: boolean }) {
  const ref = useRef<THREE.Group>(null), refs = useRef<Refs>({}), wheels = useMemo(() => ["wheel0", "wheel1", "wheel2", "wheel3"], []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, a = 2.2 - (speed * t) / radius, g = ref.current, r = refs.current;
    if (!g) return;
    g.position.set(Math.sin(a) * radius, y, Math.cos(a) * radius);
    g.rotation.set(0, a - Math.PI / 2, 0);
    for (const w of wheels) set(r, w, (speed * t) / (0.238 * scale));
    if (r.body) { r.body.position.y = 0.006 * Math.sin(t * 11); r.body.rotation.z = 0.008 * Math.sin(t * 5.3); }
  });
  return <group ref={ref} scale={scale}><Safe><Model name="carro" ink={ink} refs={refs} px={1.4} /><Shadows items={CAR} color="#070a20" /></Safe></group>;
}
