"use client";
import { useMemo } from "react";
import Salon from "./Salon";
import { Shadows, grounded, type Blob } from "./Shadows";
import Exterior, { Glows, Ice, River, Smoke, type Air, type Glow } from "./Exterior";
import { Flock, Pet, RockingHorse, Safe, ToyTrain, type V3 } from "./Pets";
import { GIFTS } from "@/lib/gifts";
import type { Ambient } from "@/lib/tree";
import { Car, Skater, Walker } from "./Gente";

// Escenarios 3D alrededor del árbol: estudio blanco, salón, bosque nevado y ciudad nevada de noche.

// ---------- estudio ----------
const STUDIO: [string, V3, number, number][] = [["muneco-a", [-4.6, 0, 0.8], 0.75, 1.15], ["muneco-b", [4.55, 0, -1.9], -0.9, 1.05], ["pino-a", [-4.5, 0, -2.6], 0.4, 1.05], ["pino-b", [-5.6, 0, -1.2], 1.4, 0.95], ["pino-a", [2.5, 0, -4.9], 2.2, 1.0], ["pino-b", [-2.3, 0, -4.9], 3.0, 1.1], ["pino-b", [3.6, 0, -4.1], 0.9, 0.85], ["pino-a", [5.1, 0, 1.2], 1.1, 0.8]];

function Studio({ ink }: { ink: boolean }) {
  const blobs = useMemo<Blob[]>(() => [...GIFTS.flatMap((g) => grounded({ x: g.x, z: g.z, w: g.w, d: g.d, rot: g.rot, strength: 0.4 })), { x: 0, z: 0, w: 2.7, d: 2.7, soft: 0.9, strength: 0.42, y: 0.01 }, ...STUDIO.map(([n, p, , s]): Blob => ({ x: p[0], z: p[2], w: (n[0] === "m" ? 0.85 : 0.75) * s, d: (n[0] === "m" ? 0.85 : 0.75) * s, soft: 0.45, strength: 0.42, y: 0.012 }))], []);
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
      <Shadows items={blobs} color="#4a3c4e" />
      {STUDIO.map(([n, p, r, s], i) => <Pet key={i} name={n} position={p} rot={r} scale={s} ink={ink} seed={i + 2} look={0.1} />)}
    </>
  );
}

// ---------- salón ----------
// Coloca un objeto sobre el círculo de radio r en el ángulo a (0 = al fondo), mirando al centro.
const around = (a: number, r: number, y = 0): V3 => [Math.sin(a) * r, y, -Math.cos(a) * r];

function LivingRoom({ ink, lights }: { ink: boolean; lights: string[] }) {
  // sombra bajo regalos y mascotas (los muebles ya la llevan horneada)
  const blobs = useMemo<Blob[]>(() => {
    const at = (a: number, r: number, w: number, d: number, soft = 0.2): Blob => ({ x: Math.sin(a) * r, z: -Math.cos(a) * r, w, d, rot: -a, soft, y: 0.012, strength: 0.75 });
    return [...GIFTS.flatMap((g) => grounded({ x: g.x, z: g.z, w: g.w, d: g.d, rot: g.rot })), at(0.42, 5.35, 0.34, 0.5), at(0.98, 5.05, 0.4, 0.46), at(-1.0, 5.0, 0.44, 0.52), at(-2.38, 5.35, 0.5, 1.5, 0.3)];
  }, []);
  return (
    <>
      <color attach="background" args={["#140b08"]} />
      <hemisphereLight args={["#ffdcb4", "#5a1f1c", 0.75]} />
      <directionalLight position={[2.5, 7, 6]} intensity={1.9} color="#ffdfb8" />
      <directionalLight position={[-5, 4, -6]} intensity={0.7} color="#9fc0ff" />
      <pointLight position={[0, 0.9, -5.6]} color="#ff8a36" intensity={14} distance={9} decay={1.6} />
      <Safe><Salon lights={lights} /></Safe>
      <Shadows items={blobs} />
      <ToyTrain ink={ink} />
      <RockingHorse position={around(-2.38, 5.35)} rot={2.38 + Math.PI * 0.32} scale={0.95} ink={ink} />
      {/* mascotas: el naranja (el mayor) dormido en el sofá, la carey junto al fuego, el negro y la perrita */}
      <Pet name="gato-naranja" position={[Math.sin(-1.5) * 6.45 + 0.04, 0.6, -Math.cos(-1.5) * 6.45 - 0.5]} rot={1.5} scale={1.25} ink={ink} seed={4} look={0} />
      <Pet name="gata-carey" position={around(0.42, 5.35)} rot={-0.42 + 0.35} scale={1.05} ink={ink} seed={1} />
      <Pet name="gato-negro" position={around(0.98, 5.05)} rot={-0.98} scale={1.12} ink={ink} seed={2} />
      <Pet name="perrita" position={around(-1.0, 5.0)} rot={1.0} scale={1.2} ink={ink} seed={3} wag={[9, 0.42]} axis="z" />
    </>
  );
}

// ---------- bosque ----------
const FOREST: Air = { R: 23, sun: [-0.74, 0.6, 0.2], glow: "#ffcf96", fog: "#cfd6ea", range: [20, 105, 0.8], sky: ["#6f9be0", "#cfd6ea"], ground: "#c3cbe2", tall: { pinoA: 4.9, pinoB: 3.7, pinoC: 2.5, pinoD: 1.25, lejano: 3.9 } };
const river = (x: number) => -9.8 + 2.4 * Math.sin(x * 0.14 + 0.25);
const CRITTERS: [string, string?][] = [["ciervo"], ["cervatillo"], ["zorro"], ["conejo"], ["conejo-cafe"], ["conejito", "conejo"], ["tortuga-mar-a"], ["tortuga-mar-b"], ["tortuga-tierra"], ["siames-sentado"], ["siames-echado"]];

function Forest({ ink }: { ink: boolean }) {
  return (
    <>
      <color attach="background" args={["#cfd6ea"]} />
      <hemisphereLight args={["#c9dcff", "#e8e4f4", 1.35]} />
      <directionalLight position={[-7.4, 6, 2]} intensity={2.3} color="#ffe6bd" />
      <directionalLight position={[5, 4, 7]} intensity={0.55} color="#fff4e6" />
      <Safe>
        <Exterior name="bosque" air={FOREST}>
          {(U, spots) => (
            <>
              <River U={U} R={23} name="bosque" y={-0.36} half={1.8} path={river} />
              <Smoke at={[2.7, 4.95, -16.9]} />
              {CRITTERS.map(([k, model], i) => { const s = spots[k]; return s && <Pet key={k} name={model ?? k} position={[s[0], s[1], s[2]]} rot={s[3]} scale={s[4]} ink={ink} seed={i + 1} />; })}
            </>
          )}
        </Exterior>
      </Safe>
      {/* cardenales: dos posados en el puente y cuatro volando */}
      <Pet name="cardenal-posado" position={[-1.5, 1.0, -7.54]} rot={0.6} scale={1.5} ink={ink} seed={3} />
      <Pet name="cardenal-posado" position={[-2.9, 1.44, -8.77]} rot={-0.4} scale={1.45} ink={ink} seed={8} />
      <Flock ink={ink} />
    </>
  );
}

// ---------- plaza nevada de noche ----------
const PLAZA: Air = { R: 12.4, sun: [0.42, 0.72, -0.5], glow: "#7f9be8", fog: "#1b2450", range: [15, 75, 0.7], sky: ["#0a1236", "#2a3468"], ground: "#4a4460", paint: true, night: true };
const ICE: V3 = [-6.15, 0.035, 0.4];
const lampGlow: Glow[] = Array.from({ length: 8 }, (_, i): Glow => { const a = ((i + 0.5) / 8) * Math.PI * 2; return [Math.sin(a) * 7.75, 2.98, -Math.cos(a) * 7.75, 2.0, "#ffb765", 0.5]; });
const NEIGHBOURS: [string, string, number[]][] = [["lorito", "lorito", [3, 0.12]], ["lorita", "lorita", [2.4, 0.12]], ["rottweiler", "rottweiler", [4, 0.35]], ["muneco-a", "muneco-a", [1, 0]]];

function City({ ink }: { ink: boolean }) {
  return (
    <>
      <color attach="background" args={["#141c42"]} />
      <hemisphereLight args={["#8ea4ea", "#8a6a62", 1.15]} />
      <directionalLight position={[4.2, 7.2, -5]} intensity={0.9} color="#a9c0ff" />
      <directionalLight position={[-3, 4.5, 7]} intensity={1.35} color="#ffd0a0" />
      <Safe>
        <Exterior name="ciudad" air={PLAZA}>
          {(U, spots) => (
            <>
              <Ice U={U} R={12.4} name="ciudad" at={ICE} rx={1.78} rz={1.98} />
              <Glows items={lampGlow} U={U} motes={24} />
              {NEIGHBOURS.map(([k, model, wag], i) => { const s = spots[k]; return s && <Pet key={k} name={model} position={[s[0], s[1], s[2]]} rot={s[3]} scale={s[4]} ink={ink} seed={i + 5} wag={wag as [number, number]} look={k === "muneco-a" ? 0.08 : 0.22} axis={k === "rottweiler" ? "z" : "y"} />; })}
            </>
          )}
        </Exterior>
      </Safe>
      <Skater name="patina-a" center={ICE} rx={1.2} rz={1.38} phase={0} ink={ink} />
      <Skater name="patina-b" center={ICE} rx={0.95} rz={1.12} phase={3.3} speed={0.42} ink={ink} />
      <Walker name="persona-a" radius={10.85} phase={2.6} y={0.1} ink={ink} />
      <Walker name="persona-b" radius={10.55} phase={3.9} dir={-1} y={0.1} carry speed={0.48} ink={ink} />
      <Walker name="persona-d" radius={10.85} phase={4.9} y={0.1} speed={0.5} ink={ink} />
      <Walker name="persona-e" radius={10.55} phase={0.4} dir={-1} y={0.1} speed={0.38} ink={ink} />
      <Walker name="persona-c" radius={8.06} phase={3.3} speed={0.6} scale={0.95} ink={ink} />
      <Car radius={9.17} y={-0.05} ink={ink} />
    </>
  );
}

export default function Ambient3D({ kind, ink, lights }: { kind: Ambient; ink: boolean; lights: string[] }) {
  if (kind === "salon") return <LivingRoom ink={ink} lights={lights} />;
  if (kind === "bosque") return <Forest ink={ink} />;
  if (kind === "ciudad") return <City ink={ink} />;
  return <Studio ink={ink} />;
}
