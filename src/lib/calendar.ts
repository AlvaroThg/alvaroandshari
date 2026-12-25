// Reglas del calendario compartidas entre servidor y cliente (sin datos personales).

export const TIME_ZONE = "America/La_Paz"; // Tarija usa la misma hora (UTC-4, sin horario de verano)
export const UTC_OFFSET = "-04:00";
export const TOTAL_DAYS = 25;

export type DayType =
  | "carta"
  | "cine"
  | "cancion"
  | "arbol"
  | "ruleta"
  | "trivia"
  | "voz"
  | "pregunta"
  | "rasca"
  | "eleccion"
  | "puzzle"
  | "plan"
  | "aniversario"
  | "final";

export const TYPE_LABEL: Record<DayType, string> = {
  carta: "Carta",
  cine: "Cine",
  cancion: "Canción",
  arbol: "Árbol virtual",
  ruleta: "Ruleta del frasco",
  trivia: "Trivia",
  voz: "Nota de voz",
  pregunta: "Pregunta",
  rasca: "Rasca y gana",
  eleccion: "Elige entre dos",
  puzzle: "Puzzle",
  plan: "Tú eliges el plan",
  aniversario: "Aniversario (cofre)",
  final: "Carta final + fuegos",
};

// Tipos ya construidos (Tanda 1). El resto se muestra como "en preparación".
export const READY_TYPES: DayType[] = ["carta", "cine", "cancion", "arbol", "ruleta", "trivia", "voz", "pregunta", "rasca", "eleccion", "puzzle", "plan", "aniversario", "final"];

// Orden acordado. Se puede cambiar desde el panel.
export const DEFAULT_SCHEDULE: Record<number, DayType> = {
  1: "carta", 2: "cine", 3: "cancion", 4: "arbol", 5: "ruleta", 6: "trivia", 7: "voz",
  8: "pregunta", 9: "cancion", 10: "rasca", 11: "eleccion", 12: "aniversario", 13: "ruleta",
  14: "puzzle", 15: "trivia", 16: "cine", 17: "cancion", 18: "plan", 19: "ruleta",
  20: "pregunta", 21: "eleccion", 22: "cancion", 23: "ruleta", 24: "voz", 25: "final",
};

export function unlockAt(day: number, year: number): Date {
  const dd = String(day).padStart(2, "0");
  return new Date(`${year}-12-${dd}T00:00:00${UTC_OFFSET}`);
}

export function formatDayLong(day: number, year: number): string {
  return new Intl.DateTimeFormat("es-BO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: TIME_ZONE,
  }).format(unlockAt(day, year));
}

export function daysUntil(target: Date, now: Date): number {
  return Math.max(0, Math.ceil((target.getTime() - now.getTime()) / 86_400_000));
}

// ---- Contenido por tipo ----
export type CartaContent = { title?: string; body?: string; closing?: string; signature?: string };
export type CineContent = {
  ready?: boolean;
  movie?: string;
  date?: string;
  time?: string;
  cinema?: string;
  room?: string;
  seats?: string;
  note?: string;
};
export type CancionContent = { song?: string; artist?: string; url?: string; why?: string };
export type DayContent = CartaContent & CineContent & CancionContent & Record<string, unknown>;

// Lo que recibe el navegador por cada día.
export type DayView = {
  day: number;
  unlockAt: string;
  unlocked: boolean;
  openedAt: string | null;
  // Solo presentes si el día está desbloqueado (o si quien mira es admin):
  type?: DayType;
  content?: DayContent;
  photo?: { w: number; h: number; v: string } | null;
  audio?: AudioInfo | null;
  // Aniversario (memorama) y gran final (espiral de recuerdos): fotos de días anteriores.
  memo?: { day: number; v: string }[];
};

// Nota de voz de un día: versión (para el caché), duración en segundos y forma de onda (0–1).
export type AudioInfo = { v: string; duration: number; peaks: number[] };

export function parseAudioMeta(raw: unknown): { duration: number; peaks: number[] } {
  const o = (raw && typeof raw === "object" ? raw : {}) as { duration?: unknown; peaks?: unknown };
  const d = Number(o.duration);
  const peaks = Array.isArray(o.peaks) ? o.peaks.slice(0, 200).map((p) => Math.max(0, Math.min(1, Number(p) || 0))) : [];
  return { duration: Number.isFinite(d) && d > 0 && d < 3600 ? d : 0, peaks };
}
