"use client";
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { useModel, type Piece } from "./Model";
import { glowTexture, rng } from "./textures";

// El salón. La luz viene horneada (scripts/modelos/hornear-salon.mjs) en cuatro grupos: base (lámpara y luna),
// chimenea, lucecitas del árbol y tele. Aquí solo se suman, así el fuego parpadea sin calcular sombras en el móvil.

const U = {
  uFire: { value: new THREE.Color() },
  uTree: { value: new THREE.Color() },
  uTv: { value: new THREE.Color() },
  uTime: { value: 0 },
  uOn: { value: 0 }, // la sala se enciende poco a poco al cargar
};
const GLSL = /* glsl */ `
uniform vec3 uFire, uTree, uTv; uniform float uOn;
vec3 decL( vec3 v ) { return 3.0 * pow( v, vec3( 2.2 ) ); }
// reflejo aproximado de la sala: techo cálido, suelo oscuro, fuego al fondo, ventanas azules y el árbol en el centro
vec3 room( vec3 r, vec3 p, float rough ) {
  float e = mix( 90.0, 3.0, sqrt( rough ) );
  vec3 c = mix( vec3( 0.10, 0.035, 0.03 ), vec3( 0.62, 0.45, 0.30 ), smoothstep( -0.35, 0.9, r.y ) );
  c += uFire * 3.2 * pow( max( dot( r, normalize( vec3( 0.0, 0.5, -6.4 ) - p ) ), 0.0 ), e );
  c += vec3( 0.55, 0.75, 1.3 ) * 1.6 * ( pow( max( dot( r, normalize( vec3( 5.6, 2.6, -5.4 ) - p ) ), 0.0 ), e ) + pow( max( dot( r, normalize( vec3( -5.6, 2.6, -5.4 ) - p ) ), 0.0 ), e ) );
  c += uTree * 1.5 * pow( max( dot( r, normalize( vec3( 0.0, 1.8, 0.0 ) - p ) ), 0.0 ), e * 0.6 );
  c += vec3( 1.0, 0.82, 0.6 ) * 2.4 * pow( max( dot( r, normalize( vec3( 0.0, 5.4, 1.5 ) - p ) ), 0.0 ), e );
  return c;
}
float bayer( vec2 p ) { vec2 q = floor( mod( p, 4.0 ) ); float a = mod( q.x + q.y * 2.0, 4.0 ), b = mod( floor( q.x * 0.5 ) + floor( q.y * 0.5 ) * 2.0, 4.0 ); return ( a * 4.0 + b + 0.5 ) / 16.0; }
`;

// ---------- muebles ----------
function bakedMaterial(perFragment: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uFade: { value: 1 } },
    vertexShader: /* glsl */ `
      ${GLSL}
      attribute vec4 color; attribute vec4 aMat; attribute vec4 aL1; attribute vec4 aL2;
      centroid varying vec3 vC, vL, vN, vP; centroid varying vec4 vM;
      void main() {
        vC = pow( color.rgb, vec3( 2.2 ) ); vM = aMat; vN = normal; vP = position;
        vec4 g = 3.0 * pow( vec4( aL1.a, aL2.xy, 0.0 ), vec4( 2.2 ) );
        vL = decL( aL1.rgb ) + g.x * uFire + g.y * uTree + g.z * uTv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL}
      uniform float uFade; centroid varying vec3 vC, vL, vN, vP; centroid varying vec4 vM;
      void main() {
        float f = uFade;
        ${perFragment ? "f = min( f, smoothstep( 0.35, -0.55, dot( cameraPosition.xz - vP.xz, normalize( vP.xz ) ) ) );" : ""}
        if ( f < 0.999 && bayer( gl_FragCoord.xy ) > f ) discard;
        vec3 n = normalize( vN ), v = normalize( cameraPosition - vP );
        float nv = max( dot( n, v ), 0.0 ), fr = pow( 1.0 - nv, 4.0 ), rough = clamp( vM.x, 0.05, 1.0 ), metal = clamp( vM.y, 0.0, 1.0 ), lum = dot( vL, vec3( 0.4, 0.45, 0.15 ) );
        vec3 c = vC * vL * ( 1.0 - metal * 0.8 );
        float gloss = 1.0 - 0.92 * smoothstep( 0.4, 0.75, rough );
        vec3 f0 = mix( vec3( 0.045 ), vC * 1.15, metal );
        c += room( reflect( -v, n ), vP, rough ) * ( f0 + ( 1.0 - f0 ) * fr * 0.5 ) * gloss * min( 1.0, 0.25 + lum * 1.1 );
        c += vL * sqrt( vC + 0.004 ) * clamp( vM.w, 0.0, 1.0 ) * pow( 1.0 - nv, 2.4 ) * 0.55; // pelusa de telas
        c += vC * max( vM.z, 0.0 ) * 3.2;
        gl_FragColor = vec4( c * uOn, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function Furniture({ pieces }: { pieces: Piece[] }) {
  const list = useMemo(
    () =>
      pieces.map((p) => {
        const plane = Array.isArray(p.plane) ? p.plane : null;
        return { p, plane, dir: plane ? [Math.sin(plane[0]), -Math.cos(plane[0])] : null, mat: bakedMaterial(p.plane === null) };
      }),
    [pieces],
  );
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ camera }) => {
    list.forEach((q, i) => {
      const m = refs.current[i];
      if (!m || !q.plane || !q.dir) return;
      const s = camera.position.x * q.dir[0] + camera.position.z * q.dir[1];
      const f = 1 - THREE.MathUtils.smoothstep(s, q.plane[1] - 0.9, q.plane[1]);
      q.mat.uniforms.uFade.value = f;
      m.visible = f > 0.02;
    });
  });
  return (
    <>
      {list.map((q, i) => (
        <mesh key={q.p.name} ref={(m) => { refs.current[i] = m; }} geometry={q.p.geometry} material={q.mat} raycast={() => null} />
      ))}
    </>
  );
}

// ---------- suelo, alfombra y paredes ----------
const canvasTexture = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
};
const hex = (a: string, b: string, t: number) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

// tarima de roble con vetas, nudos y juntas
const planks = () =>
  canvasTexture(1024, 1024, (g) => {
    const r = rng(4), H = 128 / 1.6;
    for (let row = 0; row < 1024 / H; row++) {
      let x = -r() * 500;
      const y = row * H;
      while (x < 1024) {
        const w = 340 + r() * 380, base = hex("#8a5430", "#b67a47", r());
        for (const dx of [0, -1024]) {
          g.save();
          g.beginPath();
          g.rect(x + dx, y, w, H);
          g.clip();
          g.fillStyle = base;
          g.fillRect(x + dx, y, w, H);
          const s = rng(Math.round(x * 7 + row * 131));
          for (let k = 0; k < 26; k++) {
            const yy = y + s() * H, a = 2 + s() * 7, f = 0.004 + s() * 0.012, ph = s() * 9;
            g.strokeStyle = s() > 0.35 ? `rgba(70,34,14,${0.05 + s() * 0.16})` : `rgba(255,214,160,${0.04 + s() * 0.1})`;
            g.lineWidth = 0.8 + s() * 2.6;
            g.beginPath();
            for (let q = 0; q <= w; q += 18) g.lineTo(x + dx + q, yy + Math.sin(q * f + ph) * a);
            g.stroke();
          }
          if (s() > 0.55) { const kx = x + dx + w * (0.2 + s() * 0.6), ky = y + H * (0.3 + s() * 0.4); for (let q = 5; q > 0; q--) { g.fillStyle = `rgba(64,30,12,${0.12 + (5 - q) * 0.07})`; g.beginPath(); g.ellipse(kx, ky, q * 4.5, q * 2.2, 0.1, 0, 7); g.fill(); } }
          g.fillStyle = "rgba(255,225,180,0.16)"; g.fillRect(x + dx, y + 2, w, 2.5);
          g.fillStyle = "rgba(34,14,6,0.75)"; g.fillRect(x + dx, y + H - 3, w, 3); g.fillRect(x + dx + w - 3, y, 3, H);
          g.restore();
        }
        x += w;
      }
    }
  });

// papel pintado: rayas anchas con ramitas y bayas
const wallpaper = () =>
  canvasTexture(512, 512, (g) => {
    g.fillStyle = "#3a6b55"; g.fillRect(0, 0, 512, 512);
    g.fillStyle = "#437a61"; for (const x of [0, 256]) g.fillRect(x, 0, 128, 512);
    g.fillStyle = "#c9a14a"; for (const x of [0, 126, 256, 382]) g.fillRect(x, 0, 2.5, 512);
    const sprig = (x: number, y: number, a: number) => { g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = "#93bd95"; g.lineWidth = 3; g.lineCap = "round"; g.beginPath(); g.moveTo(0, 46); g.quadraticCurveTo(6, 0, 0, -46); g.stroke(); g.fillStyle = "#86b58a"; for (let i = -3; i <= 3; i++) for (const q of [-1, 1]) { g.save(); g.translate(2, i * 12); g.rotate(q * 0.9); g.beginPath(); g.ellipse(0, -13, 3.6, 12, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = "#d9b25a"; for (const [u, v] of [[-7, 50], [7, 52], [0, 58]]) { g.beginPath(); g.arc(u, v, 4.6, 0, 7); g.fill(); } g.restore(); };
    for (const x of [64, 320]) for (const y of [64, 320]) sprig(x, y, 0.12);
    for (const x of [192, 448]) for (const y of [192, 448]) sprig(x, y, -0.12);
    g.fillStyle = "#e8cf8a"; for (const [x, y] of [[192, 64], [448, 64], [192, 320], [448, 320], [64, 192], [320, 192], [64, 448], [320, 448]]) { g.save(); g.translate(x, y); for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 4); g.fillRect(-1, -9, 2, 18); } g.restore(); }
  });

// alfombra nórdica: anillos con copos, renos, pinos y flecos
const RUG = 3.72;
const rug = () =>
  canvasTexture(2048, 2048, (g) => {
    const S = 1024 / 4.0, C = 1024;
    g.translate(C, C);
    const ring = (r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r * S, 0, Math.PI * 2); g.fill(); };
    const each = (n: number, r: number, f: (i: number) => void, off = 0) => { for (let i = 0; i < n; i++) { g.save(); g.rotate(((i + off) / n) * Math.PI * 2); g.translate(0, -r * S); f(i); g.restore(); } };
    g.strokeStyle = "#f3e3c4"; g.lineWidth = 5; g.lineCap = "round";
    each(230, RUG, () => { g.beginPath(); g.moveTo(0, 6); g.lineTo((Math.random() - 0.5) * 5, -0.17 * S); g.stroke(); }); // flecos
    ring(RUG, "#7d1226"); ring(RUG - 0.07, "#f1e1c1"); ring(RUG - 0.13, "#a3182f"); ring(2.86, "#f1e1c1"); ring(2.8, "#1d5a3f"); ring(2.42, "#f1e1c1"); ring(2.36, "#a3182f"); ring(1.55, "#f1e1c1"); ring(1.49, "#7d1226");
    const cream = "#f6e9cd";
    const flake = (R: number) => { g.strokeStyle = cream; g.lineWidth = R * 0.14; for (let k = 0; k < 6; k++) { g.save(); g.rotate((k / 6) * Math.PI * 2); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R); for (const [a, b] of [[0.45, 0.3], [0.72, 0.22]]) { g.moveTo(0, -R * a); g.lineTo(R * b, -R * (a + b * 0.8)); g.moveTo(0, -R * a); g.lineTo(-R * b, -R * (a + b * 0.8)); } g.stroke(); g.restore(); } };
    const tree = (h: number) => { g.fillStyle = cream; for (let k = 0; k < 3; k++) { const y = -h * 0.5 + k * h * 0.24, w = h * (0.17 + k * 0.1); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + h * 0.36); g.lineTo(-w, y + h * 0.36); g.fill(); } g.fillRect(-h * 0.05, h * 0.32, h * 0.1, h * 0.16); };
    const deer = (h: number, q: number) => {
      g.save(); g.scale(q * h, h); g.fillStyle = g.strokeStyle = cream; g.lineJoin = "round";
      g.beginPath(); g.moveTo(-0.36, -0.1); g.quadraticCurveTo(-0.1, -0.16, 0.14, -0.13); g.quadraticCurveTo(0.24, -0.2, 0.27, -0.36); g.lineTo(0.3, -0.45); g.quadraticCurveTo(0.38, -0.47, 0.42, -0.42); g.lineTo(0.55, -0.35); g.quadraticCurveTo(0.56, -0.3, 0.49, -0.3); g.lineTo(0.4, -0.31); g.quadraticCurveTo(0.36, -0.14, 0.27, 0.0); g.quadraticCurveTo(0.24, 0.07, 0.12, 0.08); g.quadraticCurveTo(-0.08, 0.05, -0.2, 0.09); g.quadraticCurveTo(-0.38, 0.08, -0.36, -0.1); g.fill(); // cuerpo, cuello y cabeza
      g.beginPath(); g.moveTo(-0.35, -0.09); g.lineTo(-0.45, -0.14); g.lineTo(-0.38, -0.01); g.fill(); // rabito
      const leg = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number) => { g.lineWidth = 0.075; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.lineWidth = 0.048; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
      leg(0.2, 0.03, 0.3, 0.2, 0.22, 0.34); leg(0.12, 0.05, 0.13, 0.24, 0.15, 0.44); leg(-0.25, 0.04, -0.21, 0.22, -0.27, 0.44); leg(-0.3, 0.02, -0.36, 0.2, -0.46, 0.38);
      g.lineWidth = 0.036; g.beginPath(); g.moveTo(0.32, -0.45); g.quadraticCurveTo(0.2, -0.56, 0.22, -0.76); g.moveTo(0.23, -0.58); g.lineTo(0.12, -0.66); g.moveTo(0.25, -0.54); g.lineTo(0.33, -0.7); g.moveTo(0.36, -0.46); g.quadraticCurveTo(0.42, -0.58, 0.4, -0.72); g.moveTo(0.4, -0.58); g.lineTo(0.5, -0.66); g.stroke(); // astas
      g.restore();
    };
    const stand = (f: () => void) => { g.save(); g.rotate(Math.PI); f(); g.restore(); }; // con los pies hacia fuera
    each(36, 3.22, (i) => { if (i % 3 === 0) flake(0.23 * S); else if (i % 3 === 1) stand(() => tree(0.44 * S)); else { g.fillStyle = "#e3b34f"; g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, R = (k % 2 ? 0.07 : 0.17) * S; g.lineTo(Math.sin(a) * R, -Math.cos(a) * R); } g.fill(); } });
    each(22, 2.6, (i) => stand(() => { g.translate(0, 0.035 * S); deer(0.3 * S, i % 2 ? 1 : 1); }));
    each(72, 2.89 - 0.02, () => { g.fillStyle = "#a3182f"; g.beginPath(); g.moveTo(0, -12); g.lineTo(9, 8); g.lineTo(-9, 8); g.fill(); });
    each(20, 1.96, (i) => (i % 2 ? flake(0.26 * S) : stand(() => tree(0.48 * S))));
    // trama de lana
    g.globalAlpha = 0.09; g.strokeStyle = "#1a0508"; g.lineWidth = 2; for (let r = 0.03; r < RUG; r += 0.03) { g.beginPath(); g.arc(0, 0, r * S, 0, Math.PI * 2); g.stroke(); }
    g.globalAlpha = 0.07; g.strokeStyle = "#ffffff"; for (let r = 0.045; r < RUG; r += 0.06) { g.beginPath(); g.arc(0, 0, r * S, 0, Math.PI * 2); g.stroke(); }
  });

function useLight(name: string, wrap: boolean) {
  const [a, b] = useLoader(THREE.TextureLoader, [`/models/${name}-a.webp`, `/models/${name}-b.webp`]);
  return useMemo(() => {
    for (const t of [a, b]) { t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.needsUpdate = true; }
    return { la: { value: a }, lb: { value: b } };
  }, [a, b, wrap]);
}
const LIT = /* glsl */ `
uniform sampler2D la, lb;
vec3 baked( vec2 uv ) { vec3 g = decL( texture2D( lb, uv ).rgb ); return decL( texture2D( la, uv ).rgb ) + g.x * uFire + g.y * uTree + g.z * uTv; }
`;
const VERT = /* glsl */ `varying vec3 vP; void main() { vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1.0 ); }`;

function Shell() {
  const floorL = useLight("salon-suelo", false), wallL = useLight("salon-pared", true);
  const mats = useMemo(() => {
    const mk = (map: THREE.Texture, light: object, frag: string, extra: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...light, map: { value: map } }, vertexShader: VERT, fragmentShader: `${GLSL}${LIT}\nuniform sampler2D map; varying vec3 vP;\nvoid main() {\n${frag}\ngl_FragColor.rgb *= uOn;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`, ...extra });
    return {
      floor: mk(planks(), floorL, /* glsl */ `
        vec3 L = baked( vP.xz / 16.2 + 0.5 ), v = normalize( cameraPosition - vP ); vec4 t = texture2D( map, vP.xz / 3.2 );
        float fr = pow( 1.0 - v.y, 4.0 ); vec3 r = reflect( -v, vec3( 0.0, 1.0, 0.0 ) ); r.x += ( t.g - 0.2 ) * 0.10;
        vec3 c = t.rgb * L + room( normalize( r ), vP, 0.28 ) * ( 0.05 + 0.4 * fr ) * min( 1.0, 0.2 + dot( L, vec3( 0.4 ) ) );
        gl_FragColor = vec4( c, 1.0 );`),
      rug: mk(rug(), floorL, /* glsl */ `
        vec4 t = texture2D( map, vP.xz / 8.0 + 0.5 ); if ( t.a < 0.35 ) discard;
        vec3 L = baked( vP.xz / 16.2 + 0.5 ), v = normalize( cameraPosition - vP );
        gl_FragColor = vec4( t.rgb * L * ( 1.0 + 0.35 * pow( 1.0 - v.y, 2.0 ) ), 1.0 );`),
      wall: mk(wallpaper(), wallL, /* glsl */ `
        float a = atan( vP.x, -vP.z ); vec3 L = baked( vec2( a / 6.2831853, vP.y / 6.0 ) );
        vec3 t = vP.y < 1.32 ? pow( vec3( 0.945, 0.89, 0.785 ), vec3( 2.2 ) ) : texture2D( map, vec2( a * 5.7295, vP.y / 1.4 ) ).rgb;
        gl_FragColor = vec4( t * L, 1.0 );`, { side: THREE.BackSide }),
    };
  }, [floorL, wallL]);
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={mats.floor} raycast={() => null}><circleGeometry args={[8, 96]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} material={mats.rug} raycast={() => null}><circleGeometry args={[RUG + 0.2, 96]} /></mesh>
      <mesh position={[0, 3, 0]} material={mats.wall} raycast={() => null}><cylinderGeometry args={[8, 8, 6, 128, 1, true]} /></mesh>
    </>
  );
}

// ---------- vista por las ventanas ----------
const landscape = () =>
  canvasTexture(512, 640, (g) => {
    const r = rng(8), s = g.createLinearGradient(0, 0, 0, 640);
    s.addColorStop(0, "#0d1a45"); s.addColorStop(0.55, "#2c4a8c"); s.addColorStop(0.78, "#6d86c4"); g.fillStyle = s; g.fillRect(0, 0, 512, 640);
    for (let i = 0; i < 110; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; g.beginPath(); g.arc(r() * 512, r() * 340, 0.6 + r() * 1.4, 0, 7); g.fill(); }
    const m = g.createRadialGradient(370, 130, 20, 370, 130, 170); m.addColorStop(0, "rgba(255,250,225,0.75)"); m.addColorStop(1, "rgba(160,190,255,0)"); g.fillStyle = m; g.fillRect(0, 0, 512, 400);
    g.fillStyle = "#fffbe9"; g.beginPath(); g.arc(370, 130, 34, 0, 7); g.fill(); g.fillStyle = "rgba(214,206,190,0.6)"; for (const [x, y, q] of [[360, 120, 8], [382, 138, 6], [372, 150, 4]]) { g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }
    const hill = (y: number, a: number, f: number, p: number, c1: string, c2: string) => { const q = g.createLinearGradient(0, y - a, 0, 640); q.addColorStop(0, c1); q.addColorStop(1, c2); g.fillStyle = q; g.beginPath(); g.moveTo(0, 640); for (let x = 0; x <= 512; x += 8) g.lineTo(x, y + Math.sin(x * f + p) * a + Math.sin(x * f * 2.3 + p) * a * 0.35); g.lineTo(512, 640); g.fill(); };
    const pine = (x: number, y: number, h: number, c: string, snow: string) => { for (let k = 0; k < 4; k++) { const yy = y - h + k * h * 0.22, w = h * (0.12 + k * 0.075); for (const [col, dy, q] of [[c, 0, 1], [snow, -h * 0.02, 0.72]] as const) { g.fillStyle = col; g.beginPath(); g.moveTo(x, yy + dy); g.quadraticCurveTo(x + w * 0.35 * q, yy + h * 0.2 * q, x + w * q, yy + h * 0.3 * q + dy); g.quadraticCurveTo(x, yy + h * (q === 1 ? 0.26 : 0.15), x - w * q, yy + h * 0.3 * q + dy); g.quadraticCurveTo(x - w * 0.35 * q, yy + h * 0.2 * q, x, yy + dy); g.fill(); } } };
    hill(410, 26, 0.012, 1, "#8fa6da", "#a9bdea");
    for (let i = 0; i < 16; i++) pine(r() * 512, 440 + r() * 20, 46 + r() * 26, "#33508a", "#9fb6e6");
    hill(468, 22, 0.014, 3, "#c3d3f6", "#dfe9ff");
    // casita con las luces encendidas
    g.fillStyle = "#4a2d2a"; g.fillRect(118, 440, 78, 48); g.fillStyle = "#f3f7ff"; g.beginPath(); g.moveTo(104, 444); g.lineTo(157, 402); g.lineTo(210, 444); g.fill(); g.fillStyle = "#6a3b31"; g.fillRect(174, 398, 12, 26); g.fillStyle = "#ffd06a"; for (const x of [130, 164]) g.fillRect(x, 454, 18, 16);
    const w = g.createRadialGradient(157, 470, 4, 157, 470, 90); w.addColorStop(0, "rgba(255,200,100,0.5)"); w.addColorStop(1, "rgba(255,200,100,0)"); g.fillStyle = w; g.fillRect(60, 390, 200, 160);
    for (const [x, y, h] of [[60, 540, 130], [300, 520, 100], [410, 560, 170], [470, 545, 130], [250, 560, 84], [10, 560, 160]]) pine(x, y, h, "#1f3f58", "#e6eeff");
    hill(566, 14, 0.016, 5, "#eaf1ff", "#ffffff");
  });

function WindowView({ a, map }: { a: number; map: THREE.Texture }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: U.uTime, map: { value: map }, off: { value: a > 0 ? 0 : 0.35 } },
        vertexShader: "varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( vP, 1.0 ); }",
        fragmentShader: /* glsl */ `
          uniform sampler2D map; uniform float uTime, off; varying vec2 vUv; varying vec3 vP;
          float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
          void main() {
            vec3 v = normalize( vP - cameraPosition ); vec2 t = normalize( vec2( -vP.z, vP.x ) );
            vec2 uv = vUv + vec2( dot( v.xz, t ) * 0.22, 0.04 + v.y * 0.1 ); uv.x = off > 0.1 ? 1.0 - uv.x : uv.x; // paralaje: el paisaje está lejos
            vec3 c = texture2D( map, vec2( uv.x, clamp( uv.y, 0.01, 0.99 ) ) ).rgb * 1.25;
            for ( int i = 0; i < 3; i ++ ) {
              float s = 7.0 + float( i ) * 5.0; vec2 p = vUv * vec2( s, s * 1.27 ); p.y += uTime * ( 0.9 + float( i ) * 0.25 ); p.x += sin( uTime * 0.5 + p.y * 0.8 + float( i ) * 2.0 ) * 0.35;
              vec2 id = floor( p ), f = fract( p ) - 0.5; float k = h( id + float( i ) * 17.0 ); vec2 q = f - vec2( k - 0.5, h( id + 3.1 ) - 0.5 ) * 0.7;
              c += vec3( 0.85, 0.92, 1.0 ) * smoothstep( 0.11, 0.03, length( q ) ) * step( 0.35, k ) * ( 0.95 - float( i ) * 0.25 );
            }
            float g = max( abs( vUv.x - 0.5 ), abs( vUv.y - 0.5 ) ) * 2.0; c += vec3( 0.25, 0.32, 0.5 ) * pow( g, 9.0 ); // escarcha en los bordes
            gl_FragColor = vec4( c, 1.0 );
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    [a, map],
  );
  return (
    <mesh position={[Math.sin(a) * 7.83, 2.55, -Math.cos(a) * 7.83]} rotation={[0, -a, 0]} material={mat} raycast={() => null}>
      <planeGeometry args={[2.02, 2.56]} />
    </mesh>
  );
}

// ---------- fuego ----------
function Flames() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { uTime: U.uTime },
        vertexShader: "attribute vec2 aK; varying vec2 vUv, vK; void main() { vUv = uv; vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
        fragmentShader: /* glsl */ `
          uniform float uTime; varying vec2 vUv, vK;
          float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
          float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( h( i ), h( i + vec2( 1, 0 ) ), f.x ), mix( h( i + vec2( 0, 1 ) ), h( i + vec2( 1, 1 ) ), f.x ), f.y ); }
          void main() {
            vec2 p = vec2( ( vUv.x - 0.5 ) * 2.0, vUv.y ); float t = uTime * 1.5 + vK.x * 7.0;
            p.x += ( n( vec2( p.x * 1.6 + vK.x * 5.0, p.y * 2.2 - t ) ) - 0.5 ) * 0.75 * p.y;
            float tongues = 0.62 + 0.38 * sin( p.x * 7.5 + vK.x * 9.0 + sin( t * 0.7 ) ); float top = ( 0.52 + 0.48 * n( vec2( p.x * 2.6 + vK.x * 3.0, t * 0.8 ) ) ) * tongues * ( 1.0 - p.x * p.x );
            float d = top - p.y * 0.98 - ( n( vec2( p.x * 5.0, p.y * 4.0 - t * 1.7 ) ) - 0.5 ) * 0.22;
            vec3 c = mix( vec3( 1.0, 0.16, 0.02 ), vec3( 1.0, 0.45, 0.05 ), smoothstep( 0.04, 0.16, d ) ); c = mix( c, vec3( 1.0, 0.78, 0.22 ), smoothstep( 0.2, 0.34, d ) ); c = mix( c, vec3( 1.0, 0.97, 0.75 ), smoothstep( 0.42, 0.6, d ) );
            float a = smoothstep( 0.0, 0.05, d ) * smoothstep( 0.0, 0.06, vUv.y );
            gl_FragColor = vec4( c * vK.y, a );
            #include <colorspace_fragment>
          }`,
      }),
    [],
  );
  const geo = useMemo(() => {
    const pos: number[] = [], uv: number[] = [], k: number[] = [], idx: number[] = [];
    [[0, 0.15, -6.9, 1.6, 1.3, 0, 0.85], [-0.2, 0.18, -6.74, 1.2, 1.02, 0.18, 1.15], [0.24, 0.18, -6.66, 1.1, 0.92, -0.2, 1.25], [0.02, 0.18, -6.56, 0.95, 0.68, 0, 1.4]].forEach(([x, y, z, w, h, r, b], i) => {
      const c = Math.cos(r) * w * 0.5, s = Math.sin(r) * w * 0.5, o = i * 4;
      pos.push(x - c, y, z + s, x + c, y, z - s, x + c, y + h, z - s, x - c, y + h, z + s); uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      for (let q = 0; q < 4; q++) k.push(i * 0.37, b);
      idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("aK", new THREE.Float32BufferAttribute(k, 2)); g.setIndex(idx);
    return g;
  }, []);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => { if (ref.current) ref.current.visible = camera.position.z > -6.4; });
  return <mesh ref={ref} geometry={geo} material={mat} raycast={() => null} renderOrder={1} />;
}

// resplandores: velas, lámpara, brasas y motas de polvo dorado
function Glows({ velas }: { velas: [number, number, number][] }) {
  const pts = useMemo(() => {
    const p: number[] = [], k: number[] = [], c: number[] = [], add = (x: number, y: number, z: number, size: number, col: string, amp: number, drift = 0) => { const q = new THREE.Color(col); p.push(x, y, z); k.push(size, amp, drift, p.length * 0.37); c.push(q.r, q.g, q.b); };
    velas.forEach(([x, y, z]) => add(x, y, z, 0.5, "#ff9a3a", 0.75));
    add(Math.sin(-2.02) * 7.1, 1.78, -Math.cos(-2.02) * 7.1, 2.1, "#ff9d45", 0.5);
    add(0, 0.55, -6.4, 2.9, "#ff6a1c", 0.55); add(0, 0.42, -6.3, 1.5, "#ff9a3a", 0.5);
    add(Math.sin(1.45) * 6.95, 1.36, -Math.cos(1.45) * 6.95, 2.8, "#5f86d8", 0.16);
    const r = rng(6);
    for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = 1.7 + r() * 4.6; add(Math.sin(a) * d, 0.5 + r() * 4, Math.cos(a) * d, 0.035 + r() * 0.03, "#ffcf87", 0.8, 0.5 + r()); }
    for (let i = 0; i < 16; i++) add((r() - 0.5) * 0.9, 0.3, -6.65 + r() * 0.2, 0.035, "#ff8a2a", 1.6, -1 - r());
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("aK", new THREE.Float32BufferAttribute(k, 4)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
    return g;
  }, [velas]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uTime: U.uTime, map: { value: glowTexture() }, uH: { value: 800 } },
        vertexShader: /* glsl */ `
          attribute vec4 aK; attribute vec3 color; uniform float uTime, uH; varying vec3 vC;
          void main() {
            vec3 p = position; float t = uTime, a = aK.y;
            if ( aK.z > 0.0 ) { p.x += sin( t * 0.21 * aK.z + aK.w ) * 0.5; p.y += sin( t * 0.17 + aK.w * 2.0 ) * 0.4; p.z += cos( t * 0.19 * aK.z + aK.w ) * 0.5; a *= 0.35 + 0.65 * pow( 0.5 + 0.5 * sin( t * 0.9 + aK.w * 5.0 ), 2.0 ); }
            else if ( aK.z < 0.0 ) { float q = fract( t * 0.32 * -aK.z + aK.w ); p.y += q * 1.0; p.x += sin( q * 9.0 + aK.w * 3.0 ) * 0.1; a *= 1.0 - q; }
            else a *= 0.86 + 0.14 * sin( t * 7.0 + aK.w * 11.0 ) * sin( t * 4.3 + aK.w * 5.0 );
            float s = smoothstep( 0.35, -0.55, dot( cameraPosition.xz - p.xz, normalize( p.xz + 0.001 ) ) * step( 5.5, length( p.xz ) ) ); // junto a la pared cercana se apagan
            vC = color * a * s; vec4 mv = modelViewMatrix * vec4( p, 1.0 ); gl_Position = projectionMatrix * mv;
            gl_Position.z -= 0.0015 * gl_Position.w * step( 0.2, aK.x ); gl_PointSize = aK.x * uH * projectionMatrix[ 1 ][ 1 ] * 0.5 / -mv.z;
          }`,
        fragmentShader: "uniform sampler2D map; varying vec3 vC; void main() { float a = texture2D( map, gl_PointCoord ).a; gl_FragColor = vec4( vC * a, a ); }",
      }),
    [],
  );
  useFrame(({ gl }) => { mat.uniforms.uH.value = gl.domElement.height; });
  return <points geometry={pts} material={mat} frustumCulled={false} raycast={() => null} renderOrder={2} />;
}

// ---------- tele: una peli navideña dibujada en un lienzo pequeño ----------
function TvShow() {
  const { t, draw } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 384; c.height = 216;
    const g = c.getContext("2d")!, r = rng(5), flakes = Array.from({ length: 60 }, () => [r() * 384, r() * 216, 0.8 + r() * 1.8, 14 + r() * 26]);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const pine = (x: number, y: number, h: number) => { for (let k = 0; k < 3; k++) { g.fillStyle = k % 2 ? "#1f5f52" : "#1a5348"; g.beginPath(); g.moveTo(x, y - h + k * h * 0.24); g.lineTo(x + h * (0.18 + k * 0.08), y - h * 0.55 + k * h * 0.25); g.lineTo(x - h * (0.18 + k * 0.08), y - h * 0.55 + k * h * 0.25); g.fill(); } g.fillStyle = "#eaf2ff"; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + h * 0.1, y - h * 0.78); g.lineTo(x - h * 0.1, y - h * 0.78); g.fill(); };
    const house = (x: number, y: number, w: number, c1: string) => { g.fillStyle = c1; g.fillRect(x, y - w * 0.6, w, w * 0.6); g.fillStyle = "#f4f8ff"; g.beginPath(); g.moveTo(x - w * 0.12, y - w * 0.56); g.lineTo(x + w / 2, y - w * 1.08); g.lineTo(x + w * 1.12, y - w * 0.56); g.fill(); g.fillStyle = "#ffd467"; g.fillRect(x + w * 0.15, y - w * 0.42, w * 0.22, w * 0.2); g.fillRect(x + w * 0.62, y - w * 0.42, w * 0.22, w * 0.2); };
    return {
      t: tex,
      draw(s: number) {
        const q = g.createLinearGradient(0, 0, 0, 216); q.addColorStop(0, "#1a2560"); q.addColorStop(0.7, "#5a4d9c"); q.addColorStop(1, "#c77aa8"); g.fillStyle = q; g.fillRect(0, 0, 384, 216);
        g.fillStyle = "#fff6cf"; g.beginPath(); g.arc(286, 62, 32, 0, 7); g.fill();
        // trineo con renos cruzando delante de la luna
        const x = ((s * 26) % 560) - 120, y = 78 + Math.sin(s * 0.9) * 10; g.save(); g.translate(x, y); g.rotate(-0.1 + Math.sin(s * 0.9) * 0.05); g.fillStyle = g.strokeStyle = "#241a35"; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(-34, -6); g.quadraticCurveTo(-32, 8, -8, 8); g.lineTo(-4, -2); g.lineTo(-26, -2); g.fill(); g.beginPath(); g.arc(-18, -8, 6, 0, 7); g.arc(-28, -8, 7, 0, 7); g.fill(); g.beginPath(); g.moveTo(-36, 12); g.lineTo(0, 12); g.moveTo(-4, 0); g.lineTo(66, -4); g.stroke();
        for (let i = 0; i < 3; i++) { const u = 14 + i * 22, l = Math.sin(s * 9 + i * 1.3) * 4; g.beginPath(); g.ellipse(u, -3, 7, 3.6, -0.15, 0, 7); g.fill(); g.beginPath(); g.ellipse(u + 9, -9, 3.4, 2.4, 0.2, 0, 7); g.fill(); g.beginPath(); g.moveTo(u - 5, 0); g.lineTo(u - 8 + l, 8); g.moveTo(u + 5, 0); g.lineTo(u + 8 + l, 8); g.moveTo(u + 8, -11); g.lineTo(u + 5, -18); g.moveTo(u + 9, -11); g.lineTo(u + 12, -18); g.stroke(); } g.restore();
        g.fillStyle = "#dfe8ff"; g.beginPath(); g.moveTo(0, 216); for (let i = 0; i <= 384; i += 12) g.lineTo(i, 160 + Math.sin(i * 0.02) * 12); g.lineTo(384, 216); g.fill();
        pine(40, 184, 62); pine(352, 188, 74); pine(210, 176, 44); house(92, 186, 46, "#a5453a"); house(256, 188, 40, "#3f6f8f");
        g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(0, 216); for (let i = 0; i <= 384; i += 12) g.lineTo(i, 192 + Math.sin(i * 0.026 + 2) * 7); g.lineTo(384, 216); g.fill();
        for (const f of flakes) { g.beginPath(); g.arc((f[0] + Math.sin(s + f[1]) * 6) % 384, (f[1] + s * f[3]) % 216, f[2], 0, 7); g.fill(); }
        tex.needsUpdate = true;
      },
    };
  }, []);
  useEffect(() => () => t.dispose(), [t]);
  const last = useRef(-1), ref = useRef<THREE.Mesh>(null), a = 1.45;
  useFrame(({ clock, camera }) => {
    const s = clock.elapsedTime, k = camera.position.x * Math.sin(a) - camera.position.z * Math.cos(a);
    if (ref.current) ref.current.visible = k < 6.5;
    if (k < 6.5 && s - last.current > 0.09) { last.current = s; draw(s + 9); }
  });
  return (
    <mesh ref={ref} position={[Math.sin(a) * 7.283, 1.36, -Math.cos(a) * 7.283]} rotation={[0, -a, 0]} raycast={() => null}>
      <planeGeometry args={[1.9, 1.05]} />
      <meshBasicMaterial map={t} toneMapped={false} />
    </mesh>
  );
}

// color medio de las lucecitas del árbol (tiñe el salón)
export const treeGlow = (colors: string[]) => { const c = new THREE.Color(0, 0, 0); colors.forEach((h) => c.add(new THREE.Color(h))); return c.multiplyScalar(1 / Math.max(1, colors.length)); };

export default function Salon({ lights }: { lights: string[] }) {
  const pieces = useModel("salon"), view = useMemo(() => landscape(), []);
  const velas = pieces.find((p) => p.velas)?.velas ?? [];
  const glow = useMemo(() => treeGlow(lights), [lights]);
  useEffect(() => { U.uOn.value = 0.12; }, []);
  useFrame(({ clock }, dt) => {
    U.uOn.value += (1 - U.uOn.value) * (1 - Math.exp(-Math.min(dt, 0.05) * 3));
    const t = clock.elapsedTime, f = 1 + 0.1 * Math.sin(t * 8.3) * Math.sin(t * 3.1) + 0.07 * Math.sin(t * 17.0 + Math.sin(t * 5));
    U.uTime.value = t;
    U.uFire.value.setRGB(1.0 * f, 0.4 * f, 0.1 * f);
    U.uTree.value.copy(glow).multiplyScalar(0.95 + 0.05 * Math.sin(t * 1.7));
    U.uTv.value.setRGB(0.42, 0.5 + 0.08 * Math.sin(t * 2.1), 1.0 + 0.12 * Math.sin(t * 1.3));
  });
  return (
    <>
      <Shell />
      <Furniture pieces={pieces} />
      <WindowView a={0.8} map={view} />
      <WindowView a={-0.8} map={view} />
      <TvShow />
      <Flames />
      <Glows velas={velas} />
    </>
  );
}
