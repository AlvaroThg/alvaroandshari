"use client";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import ChristmasTree from "./ChristmasTree";
import type { TreeConfig } from "@/lib/tree";

// Escena del árbol: estudio blanco, luz principal cálida (sombreado de dibujo) y sombra suave en el suelo.
export default function TreeStage({
  config,
  photos,
  ink = true,
  autoRotate = true,
  className,
  transparent = false,
}: {
  transparent?: boolean; // sin fondo ni suelo blanco: deja ver el fondo de la página (ambiente)
  config: TreeConfig;
  photos?: string[];
  ink?: boolean;
  autoRotate?: boolean;
  className?: string;
}) {
  return (
    <div className={className} style={{ position: "relative", width: "100%", height: "100%" }}>
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 2.2, 6.6], fov: 38 }}
        gl={{ antialias: true, toneMapping: THREE.NoToneMapping, preserveDrawingBuffer: true, alpha: transparent }}
        onCreated={({ gl }) => gl.setClearColor("#ffffff", transparent ? 0 : 1)}
      >
        <ambientLight intensity={0.9} color="#fff6ea" />
        <directionalLight position={[3.5, 6, 5]} intensity={2.1} color="#fff3df" />
        <directionalLight position={[-4, 2, -3]} intensity={0.35} color="#dfe9ff" />
        <ChristmasTree config={config} photos={photos} ink={ink} />
        {!transparent && (
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[14, 64]} />
            <meshBasicMaterial color="#ffffff" toneMapped={false} />
          </mesh>
        )}
        <ContactShadows position={[0, 0.005, 0]} opacity={0.35} scale={7} blur={2.4} far={4} resolution={512} color="#5a3a2a" />
        <OrbitControls
          target={[0, 1.8, 0]}
          enablePan={false}
          minDistance={3.4}
          maxDistance={8}
          minPolarAngle={Math.PI * 0.28}
          maxPolarAngle={Math.PI * 0.5}
          autoRotate={autoRotate}
          autoRotateSpeed={0.6}
          enableDamping
        />
      </Canvas>
    </div>
  );
}
