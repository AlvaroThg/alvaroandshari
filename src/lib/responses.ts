// Contenido y respuestas de «Elige entre dos» y «Tú eliges el plan» (sin datos personales).

export type ChoiceRound = { a: string; b: string; guess?: "a" | "b" | null };
export type ChoicePick = { a: string; b: string; pick: "a" | "b"; guess: "a" | "b" | null };
export type PlanCategory = { name: string; options: string[] };
export type PlanPick = { name: string; value: string; custom: boolean };

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function cleanRounds(raw: unknown): ChoiceRound[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((r): ChoiceRound => {
      const o = (r ?? {}) as Record<string, unknown>;
      const guess = o.guess === "a" || o.guess === "b" ? o.guess : null;
      return { a: str(o.a), b: str(o.b), guess };
    })
    .filter((r) => r.a && r.b)
    .slice(0, 30);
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

// «Playa / Montaña» → una ronda por línea.
export function parseRoundsText(text: string): ChoiceRound[] {
  return cleanRounds(
    text.split(/\r?\n/).map((line) => {
      const parts = line.split(/\s*[/|]\s*/);
      return parts.length >= 2 ? { a: parts[0], b: parts.slice(1).join(" / ") } : null;
    }).filter(Boolean),
  );
}
