"use client";
import { useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { Ink, clay } from "./look";

// Carga los modelos esculpidos en scripts/modelos (public/models/*.glb, posiciones de 16 bits y sombra horneada).

export type Piece = { name: string; geometry: THREE.BufferGeometry; pivot: [number, number, number]; plane?: [number, number] | "siempre" | null; velas?: [number, number, number][]; at?: [x: number, y: number, z: number, giro: number, escala: number][]; spots?: Record<string, number[]> };

type Accessor = { bufferView: number; componentType: number; count: number; type: "SCALAR" | "VEC3" | "VEC4" };
type Json = {
  nodes: { name: string; mesh: number; translation: number[]; scale: number[]; extras: Omit<Piece, "name" | "geometry"> }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  accessors: Accessor[];
  bufferViews: { byteOffset: number; byteLength: number }[];
};

function parse(buf: ArrayBuffer): Piece[] {
  const dv = new DataView(buf), jl = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))) as Json, bin = 28 + jl;
  const raw = (i: number) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], at = bin + v.byteOffset;
    if (a.componentType === 5123) return new Uint16Array(buf, at, v.byteLength / 2);
    if (a.componentType === 5125) return new Uint32Array(buf, at, v.byteLength / 4);
    if (a.componentType === 5120) return new Int8Array(buf, at, v.byteLength);
    return new Uint8Array(buf, at, v.byteLength);
  };
  return json.nodes.map((n) => {
    const pr = json.meshes[n.mesh].primitives[0], g = new THREE.BufferGeometry(), q = raw(pr.attributes.POSITION), cnt = json.accessors[pr.attributes.POSITION].count;
    const pos = new Float32Array(cnt * 3), s = n.scale[0], piv = n.extras.pivot;
    for (let i = 0; i < cnt; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = (q[i * 4 + k] / 65535) * s + n.translation[k] - piv[k];
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(raw(pr.attributes.NORMAL), 4, true));
    g.setAttribute("color", new THREE.BufferAttribute(raw(pr.attributes.COLOR_0), 4, true));
    g.setAttribute("aMat", new THREE.BufferAttribute(raw(pr.attributes._MAT), 4, true));
    if (pr.attributes._L1 !== undefined) g.setAttribute("aL1", new THREE.BufferAttribute(raw(pr.attributes._L1), 4, true)); // luz horneada (salón)
    if (pr.attributes._L2 !== undefined) g.setAttribute("aL2", new THREE.BufferAttribute(raw(pr.attributes._L2), 4, true));
    g.setIndex(new THREE.BufferAttribute(raw(pr.indices), 1));
    g.computeBoundingSphere();
    return { ...n.extras, name: n.name, geometry: g };
  });
}

class ModelLoader extends THREE.Loader<Piece[]> {
  override load(url: string, onLoad: (d: Piece[]) => void, onProgress?: (e: ProgressEvent) => void, onError?: (e: unknown) => void) {
    const f = new THREE.FileLoader(this.manager);
    f.setResponseType("arraybuffer");
    f.load(url, (b) => { try { onLoad(parse(b as ArrayBuffer)); } catch (e) { onError?.(e); } }, onProgress, onError);
  }
}

export const useModel = (name: string) => useLoader(ModelLoader, `/models/${name}.glb`) as Piece[];
export const preloadModel = (name: string) => useLoader.preload(ModelLoader, `/models/${name}.glb`);

type Refs = Record<string, THREE.Group | null>;
// Un modelo con sus piezas móviles. Ojos y bigotes van dentro de «head» para que giren juntos.
export function Model({ name, ink = true, px = 1.5, refs }: { name: string; ink?: boolean; px?: number; refs?: React.RefObject<Refs> }) {
  const pieces = useModel(name);
  const set = (k: string) => (g: THREE.Group | null) => { if (refs) refs.current[k] = g; };
  const inHead = pieces.filter((p) => p.name === "eyes" || p.name === "whiskers"); // sin línea de tinta
  const draw = (p: Piece, outline = ink) => (
    <>
      <mesh geometry={p.geometry} material={clay()} />
      {outline && <Ink geometry={p.geometry} px={px} />}
    </>
  );
  return (
    <>
      {pieces.filter((p) => !inHead.includes(p)).map((p) => (
        <group key={p.name} position={p.pivot} ref={set(p.name)}>
          {draw(p)}
          {p.name === "head" && inHead.map((e) => <group key={e.name} ref={set(e.name)}>{draw(e, false)}</group>)}
        </group>
      ))}
    </>
  );
}
