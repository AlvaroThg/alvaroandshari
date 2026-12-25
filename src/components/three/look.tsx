"use client";
import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

// Aspecto común de la escena 3D: sombreado suave de ilustración, luz de contorno, sombras teñidas y línea de tinta.

export const INK = "#2b1a12";

const uniforms = {
  uRim: { value: new THREE.Color("#ffd9a8") }, // color de la luz de contorno
  uRimAmt: { value: 0.5 },
  uCel: { value: 0.62 }, // 0 = sombreado realista, 1 = dibujo
};
export function setRim(color: string, amount: number) {
  uniforms.uRim.value.set(color);
  uniforms.uRimAmt.value = amount;
}

type Dress = {
  attrs?: boolean; // el modelo trae color, sombra horneada y material por vértice (los .glb del taller)
  fuzz?: number; // pelusa en el borde (telas, pelaje) cuando no viene por vértice
  extra?: (s: THREE.WebGLProgramParametersWithUniforms) => void;
  key?: string;
};

const RAMP = /* glsl */ `
uniform vec3 uRim; uniform float uRimAmt; uniform float uCel;
float celRamp( float d ) {
  float w = clamp( ( d + 0.22 ) / 1.22, 0.0, 1.0 );
  float band = smoothstep( 0.12, 0.44, w );
  return mix( max( d, 0.0 ), band * ( 0.70 + 0.30 * w ), uCel );
}
`;

// Adapta un MeshStandardMaterial al estilo de la escena.
export function dress<T extends THREE.MeshStandardMaterial>(m: T, { attrs = false, fuzz = 0, extra, key = "" }: Dress = {}): T {
  if (attrs) m.vertexColors = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    if (attrs) {
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec4 aMat;\ncentroid varying vec4 vMat;")
        .replace("#include <color_pars_vertex>", "centroid varying vec4 vColor;")
        .replace("#include <normal_pars_vertex>", "centroid varying vec3 vNormal;")
        .replace("#include <color_vertex>", "#include <color_vertex>\nvMat = aMat;");
    }
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${attrs ? "centroid varying vec4 vMat;" : ""}\n${RAMP}`)
      .replace(
        "#include <lights_physical_pars_fragment>",
        THREE.ShaderChunk.lights_physical_pars_fragment.replace(/float dotNL = saturate\( dot\( geometryNormal, directLight\.direction \) \);(\s+vec3 irradiance)/, "float dotNL = celRamp( dot( geometryNormal, directLight.direction ) );$1")
          // el brillo va con la luz real: con la rampa se disparaba en ángulos rasantes (motas blancas en las agujas)
          .replace("reflectedLight.directSpecular += irradiance *", "reflectedLight.directSpecular += saturate( dot( geometryNormal, directLight.direction ) ) * directLight.color *"),
      )
      .replace(
        "#include <opaque_fragment>",
        /* glsl */ `
        {
          float fr = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 2.6 );
          float up = 0.45 + 0.55 * saturate( ( vec4( normal, 0.0 ) * viewMatrix ).y * 0.5 + 0.5 );
          outgoingLight += uRim * uRimAmt * fr * up * ( 0.12 + ${attrs ? "clamp( vMat.w, 0.0, 1.0 )" : fuzz.toFixed(3)} ) * sqrt( diffuseColor.rgb + 0.004 ) ${attrs ? "* clamp( vColor.a, 0.0, 1.0 )" : ""};
        }
        #include <opaque_fragment>`,
      );
    if (attrs) {
      s.fragmentShader = s.fragmentShader
        // «centroid»: en las agujas muy finas el antialias leía colores fuera del triángulo y salían motas blancas
        .replace("#include <color_pars_fragment>", "centroid varying vec4 vColor;")
        .replace("#include <normal_pars_fragment>", "centroid varying vec3 vNormal;")
        .replace("#include <color_fragment>", "diffuseColor.rgb *= pow( clamp( vColor.rgb, 0.0, 1.5 ), vec3( 2.2 ) );")
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp( roughness * vMat.x, 0.06, 1.0 );")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = clamp( metalness * vMat.y, 0.0, 1.0 );")
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * max( vMat.z, 0.0 ) * 4.0;")
        .replace(
          "#include <aomap_fragment>",
          /* glsl */ `
          float ao = clamp( vColor.a, 0.0, 1.0 );
          vec3 aoc = max( vec3( ao ), ( ( ao * ( 2.0404 * diffuseColor.rgb - 0.3324 ) + ( -4.7951 * diffuseColor.rgb + 0.6417 ) ) * ao + ( 2.7552 * diffuseColor.rgb + 0.6903 ) ) * ao );
          reflectedLight.indirectDiffuse *= aoc;
          reflectedLight.directDiffuse *= mix( vec3( 1.0 ), aoc, 0.55 );
          float gloss = 1.0 - 0.9 * smoothstep( 0.42, 0.62, roughnessFactor ); // telas, hojas y pelaje no brillan como plástico
          reflectedLight.indirectSpecular *= ao * ao * gloss;
          reflectedLight.directSpecular *= ao * gloss;`,
        );
    }
    extra?.(s);
  };
  m.customProgramCacheKey = () => `aas-${attrs}-${fuzz}-${key}`;
  return m;
}

// Material único para todos los modelos del taller (color, brillo y metal vienen en cada vértice).
let clayMat: THREE.MeshStandardMaterial | null = null;
export const clay = () => (clayMat ??= dress(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }), { attrs: true }));

// ---------- Línea de tinta: casco que se expande en píxeles, más fina a lo lejos ----------
const inkRes = { value: new THREE.Vector2(800, 800) };
const inkCache = new Map<string, THREE.ShaderMaterial>();
export function inkMaterial(px = 1.6, bias = 0.0, color = INK, flat = false) {
  const k = `${px}|${bias}|${color}|${flat}`;
  let m = inkCache.get(k);
  if (!m) {
    m = new THREE.ShaderMaterial({
      side: flat ? THREE.DoubleSide : THREE.BackSide,
      fog: true,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), color: { value: new THREE.Color(color) }, px: { value: px }, bias: { value: bias }, res: inkRes },
      vertexShader: /* glsl */ `
        uniform float px; uniform float bias; uniform vec2 res;
        #include <fog_pars_vertex>
        void main() {
          vec4 p = vec4( position, 1.0 ); vec3 n = normal;
          #ifdef USE_INSTANCING
            p = instanceMatrix * p; n = mat3( instanceMatrix ) * n;
          #endif
          vec4 mvPosition = modelViewMatrix * p;
          vec3 vn = normalize( normalMatrix * n );
          vec4 c = projectionMatrix * mvPosition;
          float k = px * clamp( 8.5 / max( -mvPosition.z, 0.1 ), 0.5, 1.6 );
          c.xy += normalize( vn.xy + vec2( 1e-5 ) ) * k / res * 2.0 * c.w;
          vec4 b = projectionMatrix * vec4( mvPosition.xy, mvPosition.z - bias, 1.0 );
          c.z = b.z / b.w * c.w;
          gl_Position = c;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 color;
        #include <fog_pars_fragment>
        void main() {
          gl_FragColor = vec4( color, 1.0 );
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    inkCache.set(k, m);
  }
  return m;
}

export function Ink({ geometry, px = 1.6, bias = 0 }: { geometry: THREE.BufferGeometry; px?: number; bias?: number }) {
  return <mesh geometry={geometry} material={inkMaterial(px, bias)} raycast={() => null} />;
}

// ---------- Reflejos: una sala pequeña con ventanas, fuego y lucecitas que solo se ve en las bolas y cintas ----------
const ENVS = {
  calido: { base: "#4a2c1c", floor: "#5b1a1a", panels: [["#ffe3b8", 9, [0, 5, 3], [5, 0.1, 3]], ["#ff9440", 14, [-4.5, -0.5, -3], [1.6, 2, 0.1]], ["#a9c4ff", 7, [4.8, 1.6, -2], [0.1, 3, 2.2]], ["#fff1da", 10, [-3.2, 3.2, 4.6], [1.6, 2.4, 0.1]], ["#fff1da", 10, [-1.2, 3.2, 4.8], [1.6, 2.4, 0.1]]] },
  claro: { base: "#c9d3de", floor: "#e9edf2", panels: [["#ffffff", 7, [0, 5, 2], [6, 0.1, 4]], ["#ffffff", 9, [-3.6, 2.6, 4.4], [2, 3, 0.1]], ["#ffe9c9", 7, [4.4, 1.6, 2], [0.1, 3, 2.4]], ["#ffffff", 9, [-1.2, 2.6, 4.7], [2, 3, 0.1]]] },
  noche: { base: "#1a2447", floor: "#6f7da6", panels: [["#9db7ff", 5, [0, 5, 2], [5, 0.1, 4]], ["#ffd08a", 13, [-4, 1.4, 3.4], [1.2, 1.6, 0.1]], ["#ffd08a", 13, [4, 1.4, 3], [1.2, 1.6, 0.1]], ["#dfe8ff", 8, [2.2, 3.4, 4.6], [1.4, 1.4, 0.1]]] },
} as const;
export type EnvKind = keyof typeof ENVS;

export function Reflections({ kind, intensity = 0.55 }: { kind: EnvKind; intensity?: number }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const size = useThree((s) => s.size);
  useEffect(() => { inkRes.value.set(size.width, size.height); }, [size]);
  const target = useMemo(() => {
    const e = ENVS[kind], room = new THREE.Scene(), geo = new THREE.BoxGeometry(1, 1, 1), trash: THREE.Material[] = [];
    const put = (color: string, power: number, at: readonly number[], s: readonly number[], side: THREE.Side = THREE.FrontSide) => {
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side });
      trash.push(m);
      const q = new THREE.Mesh(geo, m);
      q.position.set(at[0], at[1], at[2]);
      q.scale.set(s[0], s[1], s[2]);
      room.add(q);
    };
    put(e.base, 0.55, [0, 1.5, 0], [11, 9, 11], THREE.BackSide);
    put(e.floor, 0.5, [0, -2.6, 0], [10, 0.1, 10]);
    e.panels.forEach(([c, p, at, s]) => put(c, p, at, s));
    if (kind !== "claro") ["#ff5a4a", "#ffd24a", "#57d977", "#58a8ff", "#ff8ade", "#ffd994"].forEach((c, i) => put(c, 9, [Math.sin(i * 1.9) * 3.4, 0.2 + (i % 3) * 0.9, 2.4 + Math.cos(i * 2.3) * 1.6], [0.16, 0.16, 0.16]));
    const pm = new THREE.PMREMGenerator(gl), rt = pm.fromScene(room, 0.012);
    pm.dispose();
    geo.dispose();
    trash.forEach((m) => m.dispose());
    return rt;
  }, [gl, kind]);
  useEffect(() => {
    scene.environment = target.texture;
    scene.environmentIntensity = intensity;
    return () => { scene.environment = null; target.dispose(); };
  }, [scene, target, intensity]);
  return null;
}
