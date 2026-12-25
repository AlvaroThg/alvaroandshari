"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { useModel, type Piece } from "./Model";
import { glowTexture, rng } from "./textures";

// Escenarios al aire libre (bosque y plaza). El sol o la luna, el cielo, las farolas y los rebotes vienen horneados
// (scripts/modelos/hornear-exterior.mjs). Aquí se dibujan con niebla y se aparta lo que taparía el árbol.

export type Air = {
  R: number; // media anchura del mapa de luz del suelo
  sun: [number, number, number];
  glow: string; // color hacia el sol o la luna
  fog: string;
  range: [number, number, number]; // dónde empieza, dónde termina y cuánto tapa la niebla
  sky: [string, string]; // arriba y horizonte
  ground: string;
  paint?: boolean; // el suelo trae su propio color (adoquines)
  night?: boolean;
  tall?: Record<string, number>; // altura de los objetos repetidos
};

const COMMON = /* glsl */ `
uniform float uTime, uOn; uniform vec3 uFog, uGlow, uSun, uRange, uSky, uLow;
vec3 decL( vec3 v ) { return 3.0 * pow( v, vec3( 2.2 ) ); }
float bayer( vec2 p ) { vec2 q = floor( mod( p, 4.0 ) ); float a = mod( q.x + q.y * 2.0, 4.0 ), b = mod( floor( q.x * 0.5 ) + floor( q.y * 0.5 ) * 2.0, 4.0 ); return ( a * 4.0 + b + 0.5 ) / 16.0; }
vec3 air( vec3 c, vec3 p ) { vec3 d = p - cameraPosition; float l = length( d ); return mix( c, uFog + uGlow * 0.35 * pow( max( dot( d / l, uSun ), 0.0 ), 5.0 ), uRange.z * smoothstep( uRange.x, uRange.y, l ) ); }
// 1 = se ve; 0 = está entre la cámara y el árbol y sobresale de la línea de visión
float keep( vec2 q, float top ) { float r = length( q ); float c = dot( cameraPosition.xz, q / max( r, 0.001 ) ), line = cameraPosition.y * ( r - 3.2 ) / max( c - 3.2, 0.2 ); return 1.0 - smoothstep( -0.9, 0.5, c - r ) * smoothstep( -0.3, 0.6, top - line ); }
vec3 sky( vec3 r, float rough ) { return mix( uLow, mix( uFog, uSky, smoothstep( 0.05, 0.8, r.y ) ), smoothstep( -0.25, 0.15, r.y ) ) + uGlow * 2.6 * pow( max( dot( r, uSun ), 0.0 ), mix( 140.0, 4.0, sqrt( rough ) ) ); }
`;
const END = `gl_FragColor.rgb *= uOn;
#include <tonemapping_fragment>
#include <colorspace_fragment>`;

type Uniforms = Record<string, THREE.IUniform>;
const useAir = (a: Air) =>
  useMemo<Uniforms>(() => {
    const c = (h: string) => ({ value: new THREE.Color(h) });
    return { uTime: { value: 0 }, uOn: { value: 0.12 }, uFog: c(a.fog), uGlow: c(a.glow), uSun: { value: new THREE.Vector3(...a.sun).normalize() }, uRange: { value: new THREE.Vector3(...a.range) }, uSky: c(a.sky[0]), uLow: c(a.ground) };
  }, [a]);

function baked(U: Uniforms, whole: boolean, tall = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uFade: { value: 1 }, uTall: { value: tall } },
    vertexShader: /* glsl */ `
      ${COMMON}
      uniform float uFade, uTall; attribute vec4 color, aMat, aL1; centroid varying vec3 vC, vL, vN, vP; centroid varying vec4 vM; varying float vK;
      void main() {
        vec3 p = position, n = normal; vK = uFade;
        #ifdef USE_INSTANCING
          mat3 m = mat3( instanceMatrix ); float s = length( m[ 1 ] ); p = ( instanceMatrix * vec4( p, 1.0 ) ).xyz; n = m * n / s; vK = keep( instanceMatrix[ 3 ].xz, instanceMatrix[ 3 ].y + uTall * s );
        #endif
        vC = pow( color.rgb, vec3( 2.2 ) ); vM = aMat; vN = n; vP = p; vL = decL( aL1.rgb );
        gl_Position = vK < 0.03 ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * viewMatrix * vec4( p, 1.0 );
      }`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      centroid varying vec3 vC, vL, vN, vP; centroid varying vec4 vM; varying float vK;
      void main() {
        float f = vK${whole ? "" : " * keep( vP.xz, vP.y )"};
        if ( f < 0.999 && bayer( gl_FragCoord.xy ) > f ) discard;
        vec3 n = normalize( vN ), v = normalize( cameraPosition - vP );
        float nv = max( dot( n, v ), 0.0 ), fr = pow( 1.0 - nv, 4.0 ), rough = clamp( vM.x, 0.05, 1.0 ), metal = clamp( vM.y, 0.0, 1.0 ), lum = dot( vL, vec3( 0.4, 0.45, 0.15 ) );
        vec3 c = vC * vL * ( 1.0 - metal * 0.8 ), f0 = mix( vec3( 0.045 ), vC * 1.15, metal );
        c += sky( reflect( -v, n ), rough ) * ( f0 + ( 1.0 - f0 ) * fr * 0.5 ) * ( 1.0 - 0.92 * smoothstep( 0.4, 0.8, rough ) ) * min( 1.0, 0.2 + lum );
        c += vL * sqrt( vC + 0.004 ) * clamp( vM.w, 0.0, 1.0 ) * pow( 1.0 - nv, 2.4 ) * 0.4; // borde esponjoso de nieve y telas
        c += vC * max( vM.z, 0.0 ) * 3.2;
        gl_FragColor = vec4( air( c, vP ), 1.0 );
        ${END}
      }`,
  });
}

const q0 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), m0 = new THREE.Matrix4(), p0 = new THREE.Vector3(), s0 = new THREE.Vector3();
function Pieces({ pieces, U, air }: { pieces: Piece[]; U: Uniforms; air: Air }) {
  const list = useMemo(
    () =>
      pieces.filter((p) => p.name !== "suelo").map((p) => {
        const plane = Array.isArray(p.plane) ? p.plane : null, mat = baked(U, !!plane || !!p.at || p.name === "montanas", air.tall?.[p.name] ?? 3);
        let obj: THREE.Mesh;
        if (p.at) {
          const im = new THREE.InstancedMesh(p.geometry, mat, p.at.length);
          p.at.forEach(([x, y, z, ry, s], i) => im.setMatrixAt(i, m0.compose(p0.set(x, y, z), q0.setFromAxisAngle(up, ry), s0.setScalar(s))));
          im.frustumCulled = false;
          obj = im;
        } else obj = new THREE.Mesh(p.geometry, mat);
        obj.raycast = () => {};
        return { p, plane, mat, obj };
      }),
    [pieces, U, air],
  );
  useFrame(({ camera }) => {
    for (const q of list) {
      if (!q.plane) continue;
      const s = camera.position.x * Math.sin(q.plane[0]) - camera.position.z * Math.cos(q.plane[0]), f = 1 - THREE.MathUtils.smoothstep(s, q.plane[1] - 1.1, q.plane[1] - 0.1);
      q.mat.uniforms.uFade.value = f;
      q.obj.visible = f > 0.02;
    }
  });
  return <>{list.map((q) => <primitive key={q.p.name} object={q.obj} />)}</>;
}

const VERT = /* glsl */ `attribute vec4 color, aL1; varying vec3 vC, vL, vP; void main() { vC = pow( color.rgb, vec3( 2.2 ) ); vL = 3.0 * pow( aL1.rgb, vec3( 2.2 ) ); vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`;
const loadLight = (t: THREE.Texture) => { t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; };

function Ground({ piece, name, U, air: { R, paint } }: { piece: Piece; name: string; U: Uniforms; air: Air }) {
  const [light, color] = useLoader(THREE.TextureLoader, paint ? [`/models/${name}-suelo.webp`, `/models/${name}-suelo-c.webp`] : [`/models/${name}-suelo.webp`]) as (THREE.Texture | undefined)[] as [THREE.Texture, THREE.Texture | undefined];
  const mat = useMemo(() => {
    loadLight(light);
    if (color) { color.colorSpace = THREE.SRGBColorSpace; color.flipY = false; color.anisotropy = 8; color.needsUpdate = true; }
    return new THREE.ShaderMaterial({
      defines: color ? { PAINT: 1 } : {},
      uniforms: { ...U, light: { value: light }, paint: { value: color ?? null }, uR: { value: R } },
      vertexShader: VERT,
      fragmentShader: /* glsl */ `
        ${COMMON}
        uniform sampler2D light, paint; uniform float uR; varying vec3 vC, vL, vP;
        float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
        void main() {
          vec3 L = mix( decL( texture2D( light, vP.xz / ( 2.0 * uR ) + 0.5 ).rgb ), vL, smoothstep( uR * 0.86, uR * 0.98, max( abs( vP.x ), abs( vP.z ) ) ) );
          vec3 C = vC;
          #ifdef PAINT
            C = mix( texture2D( paint, vP.xz / ( 2.0 * uR ) + 0.5 ).rgb, vC, smoothstep( uR * 0.97, uR * 0.99, max( abs( vP.x ), abs( vP.z ) ) ) );
          #endif
          vec3 v = normalize( cameraPosition - vP ), c = C * L; float d = length( cameraPosition - vP );
          // destellos de la nieve
          vec2 g = vP.xz * 26.0; float k = h( floor( g ) ), s = smoothstep( 0.985, 1.0, k ) * smoothstep( 0.35, 0.05, length( fract( g ) - 0.5 ) ) * pow( 0.5 + 0.5 * sin( k * 900.0 + dot( v, vec3( 40.0, 30.0, 50.0 ) ) + uTime * 0.8 ), 6.0 );
          c += L * s * 1.3 * smoothstep( 0.3, 0.6, C.r ) * smoothstep( 16.0, 6.0, d );
          gl_FragColor = vec4( air( c, vP ), 1.0 );
          ${END}
        }`,
    });
  }, [light, color, U, R]);
  return <mesh geometry={piece.geometry} material={mat} raycast={() => null} />;
}

function Sky({ U, night }: { U: Uniforms; night: boolean }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }", fragmentShader: `${COMMON}\nvarying vec3 vP; float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); } void main() { vec3 d = normalize( vP ); vec2 g = vec2( atan( d.x, d.z ) * 26.0, d.y * 34.0 ); float k = h( floor( g ) ), st = ${night ? "1.0" : "0.0"} * step( 0.86, k ) * smoothstep( 0.16, 0.02, length( fract( g ) - 0.3 - 0.4 * vec2( h( floor( g ) + 3.0 ), h( floor( g ) + 9.0 ) ) ) ) * ( 0.6 + 0.4 * sin( uTime * 2.0 + k * 90.0 ) ); gl_FragColor = vec4( st + mix( uFog, uSky, smoothstep( 0.0, 0.55, d.y ) ) + uGlow * ( 0.35 * pow( max( dot( d, uSun ), 0.0 ), 5.0 ) + 1.2 * smoothstep( 0.9985, 0.9992, dot( d, uSun ) ) ), 1.0 );\n${END} }` }), [U, night]);
  return <mesh material={mat} raycast={() => null} renderOrder={-5}><sphereGeometry args={[180, 32, 20]} /></mesh>;
}

// río con placas de hielo a la deriva
export function River({ U, R, name, y, half, path }: { U: Uniforms; R: number; name: string; y: number; half: number; path: (x: number) => number }) {
  const light = useLoader(THREE.TextureLoader, `/models/${name}-suelo.webp`);
  const geo = useMemo(() => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], N = 140;
    for (let i = 0; i <= N; i++) { const x = -56 + (112 * i) / N, z = path(x); for (const s of [-1, 1]) { pos.push(x, y, z + s * half); uv.push(x, s * half); } if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    return g;
  }, [y, half, path]);
  const mat = useMemo(() => {
    loadLight(light);
    return new THREE.ShaderMaterial({
      uniforms: { ...U, light: { value: light }, uR: { value: R } },
      vertexShader: "varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
      fragmentShader: /* glsl */ `
        ${COMMON}
        uniform sampler2D light; uniform float uR; varying vec2 vUv; varying vec3 vP;
        float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
        float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
        void main() {
          float t = uTime, e = abs( vUv.y ); vec3 v = normalize( cameraPosition - vP );
          vec3 L = mix( decL( texture2D( light, vP.xz / ( 2.0 * uR ) + 0.5 ).rgb ), vec3( 1.1 ), smoothstep( uR * 0.86, uR * 0.98, abs( vP.x ) ) );
          float a = n( vec2( vUv.x * 1.3 - t * 0.55, vUv.y * 3.0 ) ), b = n( vec2( vUv.x * 3.4 - t * 1.1, vUv.y * 7.0 + a * 2.0 ) );
          vec3 c = mix( vec3( 0.035, 0.20, 0.30 ), vec3( 0.12, 0.42, 0.50 ), smoothstep( 0.2, 1.4, e + a * 0.5 ) ) * ( 0.45 + 0.65 * L );
          vec3 nn = normalize( vec3( ( a - 0.5 ) * 0.3, 1.0, ( b - 0.5 ) * 0.35 ) ); c += sky( reflect( -v, nn ), 0.12 ) * ( 0.10 + 0.6 * pow( 1.0 - max( dot( v, nn ), 0.0 ), 3.0 ) );
          c += vec3( 0.75, 0.9, 1.0 ) * smoothstep( 0.72, 0.8, b ) * 0.22 * L; // hilos de corriente
          // placas de hielo
          vec2 q = vec2( vUv.x - t * 0.22, vUv.y ) * 1.15, id = floor( q ); float d = 9.0, w = 9.0;
          for ( int i = -1; i <= 1; i ++ ) for ( int j = -1; j <= 1; j ++ ) { vec2 g = id + vec2( i, j ); vec2 o = q - g - 0.5 - ( vec2( h( g ), h( g + 7.3 ) ) - 0.5 ) * 0.5; float an = atan( o.y, o.x ), r = 0.2 + 0.24 * h( g + 3.1 ); r *= 1.0 + 0.13 * sin( an * 3.0 + h( g ) * 9.0 ) + 0.07 * sin( an * 7.0 + h( g ) * 5.0 ); if ( h( g + 11.7 ) > 0.42 ) d = min( d, length( o ) - r ); }
          float bank = e - ${(1.28).toFixed(2)} + 0.34 * ( n( vec2( vUv.x * 1.1, sign( vUv.y ) * 4.0 ) ) - 0.5 ) + 0.1 * ( n( vUv * vec2( 5.0, 5.0 ) ) - 0.5 ); d = min( d, -bank * 1.0 );
          float ice = smoothstep( 0.02, -0.01, d ); vec3 snow = mix( vec3( 0.55, 0.80, 0.92 ), vec3( 0.93, 0.96, 1.0 ), smoothstep( 0.0, -0.09, d ) ) * L; c = mix( c * ( 1.0 - 0.4 * smoothstep( 0.12, 0.0, d ) ), snow, ice );
          gl_FragColor = vec4( air( c, vP ), 1.0 );
          ${END}
        }`,
    });
  }, [light, U, R]);
  return <mesh geometry={geo} material={mat} raycast={() => null} />;
}

// pista de patinaje: hielo con marcas de cuchillas y reflejos de las luces
export function Ice({ U, R, name, at, rx, rz }: { U: Uniforms; R: number; name: string; at: [number, number, number]; rx: number; rz: number }) {
  const light = useLoader(THREE.TextureLoader, `/models/${name}-suelo.webp`);
  const mat = useMemo(() => {
    loadLight(light);
    return new THREE.ShaderMaterial({
      uniforms: { ...U, light: { value: light }, uR: { value: R } },
      vertexShader: "varying vec3 vP; void main() { vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1.0 ); }",
      fragmentShader: /* glsl */ `
        ${COMMON}
        uniform sampler2D light; uniform float uR; varying vec3 vP;
        float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
        float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
        float arc( vec2 p, vec2 c, float r, float w ) { return smoothstep( w, 0.0, abs( length( p - c ) - r ) ) * smoothstep( 0.35, 0.6, n( p * 1.7 + r * 9.0 ) ); }
        void main() {
          vec2 p = vP.xz; vec3 L = decL( texture2D( light, p / ( 2.0 * uR ) + 0.5 ).rgb ), v = normalize( cameraPosition - vP );
          float m = 0.0; for ( int i = 0; i < 9; i ++ ) { float k = float( i ); m += arc( p, vec2( ${at[0].toFixed(2)}, ${at[2].toFixed(2)} ) + 1.5 * ( vec2( h( vec2( k, 1.0 ) ), h( vec2( k, 2.0 ) ) ) - 0.5 ), 0.5 + 1.4 * h( vec2( k, 3.0 ) ), 0.012 ); }
          float a = n( p * 1.4 ), b = n( p * 5.0 ); vec3 c = mix( vec3( 0.36, 0.60, 0.78 ), vec3( 0.66, 0.84, 0.95 ), 0.65 * a + 0.35 * b ) * L * 1.05 + vec3( 0.8, 0.92, 1.0 ) * L * min( m, 1.0 ) * 0.5;
          vec3 r = reflect( -v, normalize( vec3( ( b - 0.5 ) * 0.04, 1.0, ( a - 0.5 ) * 0.04 ) ) ); float fr = pow( 1.0 - max( v.y, 0.0 ), 3.0 );
          for ( int i = 0; i < 8; i ++ ) { float q = ( float( i ) + 0.5 ) * 0.7853982; c += vec3( 1.0, 0.70, 0.36 ) * ( 0.25 + fr ) * 1.7 * pow( max( dot( r, normalize( vec3( sin( q ) * 7.75, 2.95, -cos( q ) * 7.75 ) - vP ) ), 0.0 ), 260.0 ); }
          c += vec3( 1.0, 0.8, 0.5 ) * ( 0.1 + 0.5 * fr ) * pow( max( dot( r, normalize( vec3( 0.0, 1.7, 0.0 ) - vP ) ), 0.0 ), 14.0 );
          gl_FragColor = vec4( air( c, vP ), 1.0 );
          ${END}
        }`,
    });
  }, [light, U, R, at]);
  return <mesh position={at} rotation={[-Math.PI / 2, 0, 0]} scale={[rx, rz, 1]} material={mat} raycast={() => null}><circleGeometry args={[1, 64]} /></mesh>;
}

// humo de chimenea: nubecitas suaves que suben y se deshacen
export function Smoke({ at, color = "#f4f1f4", power = 0.55 }: { at: [number, number, number]; color?: string; power?: number }) {
  const mats = useMemo(() => Array.from({ length: 9 }, () => new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false })), [color]), ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => ref.current?.children.forEach((s, i) => { const k = (clock.elapsedTime * 0.11 + i / 9) % 1; s.position.set(at[0] + 0.9 * k * k + Math.sin(k * 7 + i) * 0.14, at[1] + k * 3.0, at[2] + Math.cos(k * 5 + i * 2) * 0.12); s.scale.setScalar(0.45 + k * 1.75); mats[i].opacity = power * Math.min(1, k * 7) * (1 - k) ** 1.3; }));
  return <group ref={ref}>{mats.map((m, i) => <sprite key={i} material={m} raycast={() => null} />)}</group>;
}

// resplandor de faroles, ventanas y guirnaldas de bombillas
export type Glow = [x: number, y: number, z: number, size: number, color: string, amount: number];
export function Glows({ items, U, motes = 0 }: { items: Glow[]; U: Uniforms; motes?: number }) {
  const geo = useMemo(() => {
    const p: number[] = [], k: number[] = [], c: number[] = [], r = rng(6), add = (g: Glow, d = 0) => { const q = new THREE.Color(g[4]); p.push(g[0], g[1], g[2]); k.push(g[3], g[5], d, p.length * 0.37); c.push(q.r, q.g, q.b); };
    items.forEach((g) => add(g));
    for (let i = 0; i < motes; i++) { const a = r() * 6.28, d = 2 + r() * 6; add([Math.sin(a) * d, 0.5 + r() * 4, Math.cos(a) * d, 0.04 + r() * 0.03, "#ffe0a0", 0.7], 0.5 + r()); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("aK", new THREE.Float32BufferAttribute(k, 4)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
    return g;
  }, [items, motes]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, map: { value: glowTexture() }, uH: { value: 800 } },
        vertexShader: `${COMMON}\nattribute vec4 aK; attribute vec3 color; uniform float uH; varying vec3 vC; void main() { vec3 p = position; float t = uTime, a = aK.y; if ( aK.z > 0.0 ) { p += vec3( sin( t * 0.21 * aK.z + aK.w ), sin( t * 0.17 + aK.w * 2.0 ), cos( t * 0.19 * aK.z + aK.w ) ) * 0.5; a *= pow( 0.5 + 0.5 * sin( t * 0.9 + aK.w * 5.0 ), 2.0 ); } else a *= 0.93 + 0.07 * sin( t * 3.0 + aK.w * 11.0 ); vC = color * a * uOn * keep( p.xz, p.y ); vec4 mv = modelViewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * mv; gl_Position.z -= 0.0012 * gl_Position.w; gl_PointSize = aK.x * uH * projectionMatrix[ 1 ][ 1 ] * 0.5 / -mv.z; }`,
        fragmentShader: "uniform sampler2D map; varying vec3 vC; void main() { float a = texture2D( map, gl_PointCoord ).a; gl_FragColor = vec4( vC * a, a ); }",
      }),
    [U],
  );
  useFrame(({ gl }) => { mat.uniforms.uH.value = gl.domElement.height; });
  return <points geometry={geo} material={mat} frustumCulled={false} raycast={() => null} renderOrder={2} />;
}

export default function Exterior({ name, air, children }: { name: string; air: Air; children?: (U: Uniforms, spots: Record<string, number[]>) => React.ReactNode }) {
  const pieces = useModel(name), U = useAir(air), ground = pieces.find((p) => p.name === "suelo")!;
  useEffect(() => { U.uOn.value = 0.12; }, [U]);
  useFrame(({ clock }, dt) => {
    U.uTime.value = clock.elapsedTime;
    U.uOn.value += (1 - U.uOn.value) * (1 - Math.exp(-Math.min(dt, 0.05) * 3));
  });
  return (
    <>
      <Sky U={U} night={!!air.night} />
      <Ground piece={ground} name={name} U={U} air={air} />
      <Pieces pieces={pieces} U={U} air={air} />
      {children?.(U, ground.spots ?? {})}
    </>
  );
}
