// Configuración del árbol que Shari arma el día 4 (compartida por servidor y navegador).

export type Mode = "2d" | "3d";
export type Ambient = "estudio" | "salon" | "bosque" | "ciudad";
export type Ribbon = "dorado" | "rojo" | "plata" | "blanco" | "verde" | "rosa" | "morado" | "lila" | "turquesa" | "guindo" | "fucsia";
export type Palette = "clasica" | "nieve" | "rosa" | "esmeralda" | "morado" | "vintage";
export type Finish = "brillo" | "mate" | "mixto";
export type Lights = "calidas" | "multicolor" | "blancas" | "ninguna";
export type Topper = "estrella" | "belen" | "cristal" | "lazo" | "corazon";
export type Extra = "guirnalda" | "lazos" | "bastones" | "pinas" | "nieve" | "polaroids";

export type TreeConfig = {
  mode: Mode; // 2D (ilustración) o 3D: define cómo se ve toda la página después del día 4
  ambient: Ambient; // fondo/escenario: estudio blanco, salón con chimenea o exterior nevado
  ribbon: Ribbon; // color de la cinta (guirnalda y lazos)
  ink: boolean; // contorno de tinta (línea oscura alrededor de cada pieza) o ilustración suave sin línea
  palette: Palette;
  finish: Finish;
  lights: Lights;
  topper: Topper;
  extras: Extra[];
};

export const DEFAULT_TREE: TreeConfig = {
  mode: "3d",
  ambient: "estudio",
  ribbon: "dorado",
  ink: true,
  palette: "clasica",
  finish: "mixto",
  lights: "calidas",
  topper: "estrella",
  extras: ["guirnalda", "lazos"],
};

export const PALETTES: Record<Palette, { label: string; colors: string[] }> = {
  clasica: { label: "Clásica roja y dorada", colors: ["#b3122b", "#d4a640", "#7e0f1f", "#e3c06a"] },
  nieve: { label: "Nieve: blanco y plata", colors: ["#f4f1ea", "#c9ced6", "#a9c7de", "#e6e9ee"] },
  rosa: { label: "Rosa y oro rosado", colors: ["#e8a0b0", "#d8a48f", "#efd9b4", "#c9768a"] },
  esmeralda: { label: "Esmeralda y oro", colors: ["#1d6b4f", "#d4a640", "#f3ead6", "#0f4d38"] },
  morado: { label: "Morado y dorado", colors: ["#5b2a86", "#7d3fb0", "#d4a640", "#b48ad6", "#3e1a5e"] },
  vintage: { label: "Vintage multicolor", colors: ["#b3122b", "#2f6b3a", "#d4a640", "#2f4f8f", "#f3ead6"] },
};

export const MODES: Record<Mode, string> = { "2d": "Árbol en 2D (ilustración)", "3d": "Árbol en 3D" };

export const AMBIENTS: Record<Ambient, string> = {
  estudio: "Estudio blanco con nieve",
  salon: "Salón acogedor con chimenea",
  bosque: "Bosque nevado",
  ciudad: "Ciudad nevada de noche",
};

export const RIBBONS: Record<Ribbon, { label: string; color: string }> = {
  dorado: { label: "Dorado", color: "#e3b740" },
  rojo: { label: "Rojo", color: "#c8102e" },
  plata: { label: "Plata", color: "#c9ced6" },
  blanco: { label: "Blanco", color: "#fbf8f2" },
  verde: { label: "Verde", color: "#1f7a4a" },
  rosa: { label: "Rosa", color: "#f2a7bd" },
  morado: { label: "Morado", color: "#6b2fa0" },
  lila: { label: "Lila", color: "#c3a6e6" },
  turquesa: { label: "Turquesa", color: "#2ec4b6" },
  guindo: { label: "Guindo", color: "#7b1630" },
  fucsia: { label: "Fucsia", color: "#e0218a" },
};

export const FINISHES: Record<Finish, string> = { brillo: "Brillantes", mate: "Mate", mixto: "Mezcla" };

export const LIGHTS: Record<Lights, { label: string; colors: string[] }> = {
  calidas: { label: "Cálidas", colors: ["#ffcf7a", "#ffc061", "#ffd994"] },
  multicolor: { label: "Multicolor", colors: ["#ff4b4b", "#ffd24a", "#4bd06a", "#4aa3ff", "#ff7ad9"] },
  blancas: { label: "Blancas", colors: ["#eaf3ff", "#ffffff", "#dbe9ff"] },
  ninguna: { label: "Sin luces", colors: [] },
};

export const TOPPERS: Record<Topper, string> = {
  estrella: "Estrella dorada",
  belen: "Estrella de Belén",
  cristal: "Estrella de cristal",
  lazo: "Gran lazo rojo",
  corazon: "Corazón (el nuestro)",
};

export const EXTRAS: Record<Extra, string> = {
  guirnalda: "Guirnalda dorada",
  lazos: "Lazos rojos",
  bastones: "Bastones de caramelo",
  pinas: "Piñas",
  nieve: "Nieve en las ramas",
  polaroids: "Nuestras fotos colgadas",
};

// Valida lo que llega del navegador antes de guardarlo.
export function parseTreeConfig(v: unknown): TreeConfig | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const inKeys = <T extends string>(x: unknown, rec: Record<T, unknown>): x is T => typeof x === "string" && x in rec;
  if (!inKeys(o.palette, PALETTES) || !inKeys(o.finish, FINISHES) || !inKeys(o.lights, LIGHTS) || !inKeys(o.topper, TOPPERS)) return null;
  const mode: Mode = o.mode === "2d" ? "2d" : "3d";
  // "exterior" (versión anterior) pasa a ser la ciudad de noche
  const ambient: Ambient = o.ambient === "exterior" ? "ciudad" : inKeys(o.ambient, AMBIENTS) ? o.ambient : "estudio";
  const ribbon: Ribbon = inKeys(o.ribbon, RIBBONS) ? o.ribbon : "dorado";
  const extras = Array.isArray(o.extras) ? o.extras.filter((e): e is Extra => inKeys(e, EXTRAS)) : [];
  return { mode, ambient, ribbon, ink: o.ink !== false, palette: o.palette, finish: o.finish, lights: o.lights, topper: o.topper, extras: [...new Set(extras)] };
}
