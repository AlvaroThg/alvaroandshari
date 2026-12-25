"use client";
import { useMemo } from "react";
import * as THREE from "three";

// Sombra suave en el suelo bajo cada objeto: una sola malla para todas (no hace falta dibujar la escena dos veces).
export type Blob = { x: number; z: number; w: number; d: number; rot?: number; soft?: number; strength?: number; y?: number };

// contacto oscuro junto al objeto y halo amplio desplazado hacia donde no llega la luz
export const grounded = (b: Blob): Blob[] => [{ soft: 0.42, strength: 0.6, ...b, x: b.x - 0.05, z: b.z + 0.05 }, { ...b, soft: 0.1, strength: 0.85 }];

export const blobMaterial = (color: string) =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { color: { value: new THREE.Color(color) } },
    vertexShader: /* glsl */ `
      attribute vec4 aBox; varying vec2 vP; varying vec4 vB;
      void main() {
        vB = aBox; vP = position.xy * 2.0 * ( aBox.xy + aBox.z );
        vec4 p = vec4( vP.x, 0.0, -vP.y, 1.0 );
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 color; varying vec2 vP; varying vec4 vB;
      void main() {
        float r = min( vB.x, vB.y ) * 0.35;
        vec2 q = abs( vP ) - vB.xy + r;
        float d = length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - r;
        float a = 1.0 - smoothstep( -vB.z * 0.5, vB.z, d );
        gl_FragColor = vec4( color, pow( a, 1.5 ) * vB.w );
        #include <colorspace_fragment>
      }`,
  });

export function Shadows({ items, color = "#1a0806" }: { items: Blob[]; color?: string }) {
  const mesh = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1), box = new Float32Array(items.length * 4), o = new THREE.Object3D();
    const m = new THREE.InstancedMesh(g, blobMaterial(color), items.length);
    items.forEach((b, i) => {
      box.set([b.w / 2, b.d / 2, b.soft ?? 0.3, b.strength ?? 0.8], i * 4);
      o.position.set(b.x, b.y ?? 0.036, b.z);
      o.rotation.y = b.rot ?? 0;
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    g.setAttribute("aBox", new THREE.InstancedBufferAttribute(box, 4));
    m.frustumCulled = false;
    m.renderOrder = -1;
    m.raycast = () => {};
    return m;
  }, [items, color]);
  return <primitive object={mesh} />;
}
