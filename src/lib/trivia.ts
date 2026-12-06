// Trivia: tipos, limpieza y el lector del formato «pegar texto» del panel (sin datos personales).

export type TriviaQ = { q: string; options: string[]; correct: number; memory?: string; hint?: string };
export type TriviaContent = { title?: string; intro?: string; prize?: string; questions?: TriviaQ[] };
// Lo que se guarda de cada respuesta (copia del texto, por si luego se editan las preguntas).
export type TriviaAnswer = { q: string; chosen: string | null; correct: string; ok: boolean };

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

// Deja solo preguntas jugables: texto, 2–4 opciones no vacías y una correcta válida.
export function cleanTrivia(raw: unknown): TriviaQ[] {
  if (!Array.isArray(raw)) return [];
  const out: TriviaQ[] = [];
  for (const r of raw) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    const q = str(o.q);
    const all = Array.isArray(o.options) ? o.options.map(str) : [];
    const correctText = all[Number(o.correct)] ?? "";
    const options = all.filter(Boolean).slice(0, 4);
    const correct = options.indexOf(correctText);
    if (!q || options.length < 2 || !correctText || correct < 0) continue;
    out.push({ q, options, correct, memory: str(o.memory) || undefined, hint: str(o.hint) || undefined });
  }
  return out;
}

export function triviaRank(score: number, total: number): string {
  if (!total) return "";
  const r = score / total;
  if (r === 1) return "¡Experta en nosotros!";
  if (r >= 0.75) return "¡Casi perfecta!";
  if (r >= 0.5) return "Nada mal…";
  return "Te falta repasar 😏";
}

// Comparación sin tildes, mayúsculas ni signos.
export const normText = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[¿?¡!.,;:"'«»()]/g, "").replace(/\s+/g, " ").trim();

const KEYS: Record<string, "options" | "correct" | "memory" | "hint"> = {
  opciones: "options", opcion: "options",
  correcto: "correct", correcta: "correct", respuesta: "correct",
  recuerdo: "memory",
  pista: "hint",
};

/*
  Lee el formato con el que se escriben las preguntas en el chat:
    1. ¿Pregunta?
    Opciones: a, b, c, d
    Correcto: a
    Recuerdo: … (puede seguir en varias líneas)
    Pista: …
*/
export function parseTriviaText(text: string): { questions: TriviaQ[]; problems: string[] } {
  type Draft = { q: string; options: string; correct: string; memory: string; hint: string };
  const drafts: Draft[] = [];
  let cur: Draft | null = null;
  let field: keyof Draft = "q";
  let gap = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const mq = line.match(/^(\d+)\s*[.)-]\s*(.+)$/);
    if (mq) {
      cur = { q: mq[2], options: "", correct: "", memory: "", hint: "" };
      drafts.push(cur);
      field = "q";
      gap = false;
      continue;
    }
    if (!cur) continue;
    if (!line) { gap = true; continue; }
    const mk = line.match(/^([A-Za-zÁÉÍÓÚáéíóúñÑ]+)\s*:\s*(.*)$/);
    const key = mk ? KEYS[normText(mk[1])] : undefined;
    if (mk && key) {
      field = key;
      cur[field] = mk[2].trim();
      gap = false;
      continue;
    }
    const sep = field === "memory" && gap ? "\n\n" : " ";
    cur[field] = cur[field] ? `${cur[field]}${sep}${line}` : line;
    gap = false;
  }

  const problems: string[] = [];
  const questions: TriviaQ[] = [];
  drafts.forEach((d, i) => {
    const n = i + 1;
    let q = d.q.trim();
    if (q.endsWith("?") && !q.startsWith("¿")) q = `¿${q}`;
    const options = d.options.split(",").map((o) => o.trim().replace(/\.$/, "").trim()).filter(Boolean);
    if (options.length < 2) return problems.push(`Pregunta ${n}: no encontré las opciones (línea «Opciones: a, b, c, d»).`);
    if (options.length > 4) problems.push(`Pregunta ${n}: tiene ${options.length} opciones; se usan las 4 primeras.`);
    const opts = options.slice(0, 4);
    const want = normText(d.correct);
    let correct = opts.findIndex((o) => normText(o) === want);
    if (correct < 0 && want) correct = opts.findIndex((o) => normText(o).includes(want) || want.includes(normText(o)));
    if (correct < 0) return problems.push(`Pregunta ${n}: la respuesta correcta «${d.correct}» no coincide con ninguna opción.`);
    questions.push({ q, options: opts, correct, memory: d.memory.trim() || undefined, hint: d.hint.trim() || undefined });
  });
  if (!drafts.length) problems.push("No encontré preguntas: cada una debe empezar con un número, por ejemplo «1. ¿…?».");
  return { questions, problems };
}

// Ajustes compartidos por todas las trivias (se guardan en la tabla settings, clave "trivia").
export type TriviaSettings = { prize: string; prizeMin: number; phone: string };
export const DEFAULT_TRIVIA_SETTINGS: TriviaSettings = { prize: "", prizeMin: 6, phone: "" };
export const CONFETTI_MIN = 3; // aciertos en una trivia para lanzar confeti al final
export const CALL_SECONDS = 60; // duración del comodín de la llamada

export function parseTriviaSettings(raw: unknown): TriviaSettings {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const min = Number(o.prizeMin);
  return {
    prize: str(o.prize).slice(0, 300),
    prizeMin: Number.isInteger(min) && min >= 0 && min <= 100 ? min : DEFAULT_TRIVIA_SETTINGS.prizeMin,
    phone: str(o.phone).replace(/[^\d+]/g, "").slice(0, 20),
  };
}

// Cómo va el premio acumulado entre todas las trivias (primer intento de cada día).
export type TriviaSeries = {
  days: { day: number; total: number; score: number | null }[];
  lastDay: number | null;
  isLast: boolean; // este día es la última trivia
  correct: number; // aciertos acumulados
  totalQ: number;
  min: number;
  hasPrize: boolean;
  complete: boolean; // ya jugó todas
  won: boolean;
  prize?: string; // solo si ganó
};
