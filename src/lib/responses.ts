// Contenido y respuestas de «Elige entre dos» y «Tú eliges el plan» (sin datos personales).

// «Elige entre dos»: las preguntas las escribe ella y marca lo que prefiere; Alvaro adivina a ciegas.
// pick llega como null al admin mientras él no haya adivinado.
export type ChoicePick = { a: string; b: string; pick: "a" | "b" | null; guess: "a" | "b" | null };
export type ChoiceData = { rounds: ChoicePick[]; guessedAt: string | null };
export const CHOICE_MIN = 3;
export const CHOICE_MAX = 15;
export const CHOICE_LEN = 80;
export type PlanCategory = { name: string; options: string[] };
export type PlanPick = { name: string; value: string; custom: boolean };

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Lo que ella envía: [{a, b, pick}]. Devuelve el texto del error si algo no está bien.
export function cleanOwnRounds(raw: unknown): ChoicePick[] | string {
  if (!Array.isArray(raw)) return "Faltan las preguntas";
  const out: ChoicePick[] = [];
  for (const [i, r] of raw.entries()) {
    const o = (r ?? {}) as Record<string, unknown>;
    const a = str(o.a, CHOICE_LEN), b = str(o.b, CHOICE_LEN);
    if (!a && !b) continue;
    if (!a || !b) return `Completa las dos opciones de la pregunta ${i + 1}`;
    if (o.pick !== "a" && o.pick !== "b") return `Marca cuál prefieres en la pregunta ${i + 1}`;
    out.push({ a, b, pick: o.pick, guess: null });
  }
  if (out.length < CHOICE_MIN) return `Escribe al menos ${CHOICE_MIN} preguntas`;
  if (out.length > CHOICE_MAX) return `Máximo ${CHOICE_MAX} preguntas`;
  return out;
}

export function parseChoiceData(raw: unknown): ChoiceData | null {
  const o = (raw ?? {}) as Record<string, unknown>;
  if (!Array.isArray(o.rounds)) return null;
  const ab = (v: unknown): "a" | "b" | null => (v === "a" || v === "b" ? v : null);
  const rounds = o.rounds.map((r) => {
    const x = (r ?? {}) as Record<string, unknown>;
    return { a: str(x.a, CHOICE_LEN), b: str(x.b, CHOICE_LEN), pick: ab(x.pick), guess: ab(x.guess) };
  });
  return { rounds, guessedAt: typeof o.guessedAt === "string" ? o.guessedAt : null };
}

// Mientras Alvaro no adivine, no ve lo que ella eligió.
export const hidePicks = (d: ChoiceData): ChoiceData =>
  d.guessedAt ? d : { ...d, rounds: d.rounds.map((r) => ({ ...r, pick: null })) };

export function choiceScore(d: ChoiceData) {
  const hits = d.rounds.filter((r) => r.guess && r.guess === r.pick).length;
  return { hits, total: d.rounds.length };
}

export function cleanCategories(raw: unknown): PlanCategory[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((r) => {
      const o = (r ?? {}) as Record<string, unknown>;
      const options = Array.isArray(o.options) ? o.options.map((x) => str(x)).filter(Boolean).slice(0, 12) : [];
      return { name: str(o.name, 60), options };
    })
    .filter((c) => c.name && c.options.length)
    .slice(0, 10);
}

// Pasos genéricos para «Tú eliges el plan» cuando el panel no tiene ninguno válido
// (así el día nunca se queda en «preparando»). Nada personal: el plan de verdad se escribe en el panel.
export const DEFAULT_PLAN: PlanCategory[] = [
  { name: "Lugar", options: ["Un café bonito", "Un mirador", "El parque", "En casa, todo preparado"] },
  { name: "Comida", options: ["Pizza", "Sushi", "Algo dulce", "Cocinamos juntos"] },
  { name: "Actividad", options: ["Película", "Juegos de mesa", "Caminar y conversar", "Fotos juntos"] },
  { name: "Hora", options: ["Por la mañana", "Por la tarde", "Al atardecer", "De noche"] },
];
export const planCategories = (raw: unknown): PlanCategory[] => {
  const c = cleanCategories(raw);
  return c.length ? c : DEFAULT_PLAN;
};

// «Lugar: Parque, Cine, Cafetería» → una categoría por línea.
export function parseCategoriesText(text: string): PlanCategory[] {
  return cleanCategories(
    text.split(/\r?\n/).map((line) => {
      const i = line.indexOf(":");
      if (i < 0) return null;
      return { name: line.slice(0, i), options: line.slice(i + 1).split(",") };
    }).filter(Boolean),
  );
}

export const categoriesToText = (cats: PlanCategory[]) => cats.map((c) => `${c.name}: ${c.options.join(", ")}`).join("\n");
