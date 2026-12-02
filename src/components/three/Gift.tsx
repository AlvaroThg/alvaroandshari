"use client";
import { useMemo } from "react";
import { Outlines } from "@react-three/drei";
import * as THREE from "three";
import { Bow, INK, toon, toonGradient } from "./ChristmasTree";
import { wrapTexture } from "./textures";
import type { GiftSpec } from "@/lib/gifts";

// Un regalo en estilo dibujo: caja (o sombrerera) envuelta, cinta cruzada y lazo.
// Abierto: la tapa queda apoyada a un lado y asoma la polaroid de ese día.
export default function GiftMesh({ spec, ink, opened, photoUrl }: { spec: GiftSpec; ink: boolean; opened: boolean; photoUrl?: string | null }) {
  const { w, h, d } = spec;
  const paper = useMemo(() => {
    const t = wrapTexture(spec.paper, spec.bg, spec.fg).clone();
    t.needsUpdate = true;
    t.repeat.set(Math.max(1, w * 2.2), Math.max(1, h * 2.2));
    return new THREE.MeshToonMaterial({ map: t, gradientMap: toonGradient() });
  }, [spec.paper, spec.bg, spec.fg, w, h]);
  const ribbon = toon(spec.ribbon);
  const photo = useMemo(() => {
    if (!opened || !photoUrl) return null;
    const t = new THREE.TextureLoader().load(photoUrl);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [opened, photoUrl]);
  const o = (px: number) => (ink ? <Outlines thickness={px} color={INK} /> : null);
  const round = spec.shape === "redonda";
  const lidH = Math.min(0.09, h * 0.22);
  const baseH = h - lidH * 0.6;
  const rib = Math.min(w, d) * 0.16;

  const Body = round ? (
    <mesh position={[0, baseH / 2, 0]} material={paper}>
      <cylinderGeometry args={[w / 2, w / 2, baseH, 40]} />
      {o(2.2)}
    </mesh>
  ) : (
    <mesh position={[0, baseH / 2, 0]} material={paper}>
      <boxGeometry args={[w, baseH, d]} />
      {o(2.2)}
    </mesh>
  );

  const Lid = round ? (
    <mesh material={paper}>
      <cylinderGeometry args={[w / 2 + 0.015, w / 2 + 0.015, lidH, 40]} />
      {o(2.2)}
    </mesh>
  ) : (
    <mesh material={paper}>
      <boxGeometry args={[w + 0.03, lidH, d + 0.03]} />
      {o(2.2)}
    </mesh>
  );

  if (opened) {
    return (
      <group>
        {Body}
        {/* tapa apoyada contra el regalo */}
        <group position={[w / 2 + lidH * 0.6, (d * 0.55) / 2 + 0.02, 0]} rotation={[0, 0, -1.25]}>
          {Lid}
        </group>
        {/* polaroid asomando */}
        <group position={[0, baseH + 0.06, 0]} rotation={[-0.12, 0, 0.08]}>
          <mesh material={toon("#fbfaf7")}>
            <boxGeometry args={[Math.min(w, 0.3) * 0.8, Math.min(w, 0.3) * 0.95, 0.008]} />
            {o(1.4)}
          </mesh>
          <mesh position={[0, Math.min(w, 0.3) * 0.07, 0.0055]}>
            <planeGeometry args={[Math.min(w, 0.3) * 0.68, Math.min(w, 0.3) * 0.68]} />
            {photo ? <meshBasicMaterial map={photo} /> : <meshBasicMaterial color="#e8d6c0" />}
          </mesh>
        </group>
      </group>
    );
  }

  return (
    <group>
      {Body}
      <group position={[0, h - lidH / 2, 0]}>{Lid}</group>
      {/* cinta cruzada */}
      {round ? (
        <mesh position={[0, baseH / 2, 0]} material={ribbon}>
          <cylinderGeometry args={[w / 2 + 0.006, w / 2 + 0.006, rib, 40]} />
          {o(1.4)}
        </mesh>
      ) : (
        <>
          <mesh position={[0, h / 2, 0]} material={ribbon}>
            <boxGeometry args={[w + 0.04, h + 0.012, rib]} />
            {o(1.4)}
          </mesh>
          <mesh position={[0, h / 2, 0]} material={ribbon}>
            <boxGeometry args={[rib, h + 0.012, d + 0.04]} />
            {o(1.4)}
          </mesh>
        </>
      )}
      <group position={[0, h + 0.03, 0]} rotation={[-0.5, 0, 0]}>
        <Bow color={spec.ribbon} scale={Math.min(w, d) * 4.2} ink={ink} />
      </group>
    </group>
  );
}
