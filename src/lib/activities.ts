// Frasco de actividades (vales) compartido entre servidor y navegador.

export type ActivityColor = "dorado" | "rojo";

export type Activity = {
  id: number;
  title: string;
  color: ActivityColor;
  fixedDate: string | null; // "YYYY-MM-DD": fecha ya decidida (no se elige en el calendario)
  note: string | null; // recordatorio que se muestra en el vale
  blockFrom: string | null; // fechas que NO se pueden elegir para esta actividad
  blockTo: string | null;
};

export type Draw = {
  activityId: number;
  day: number; // día del calendario (ruleta) en que salió
  mode: "ruleta" | "elegida";
  drawnAt: string;
  scheduledDate: string | null;
};

export type Ticket = Activity & { draw: Draw | null };

// Hasta cuándo se puede agendar una cita.
export const MAX_SCHEDULE_DATE = "2027-01-31";

export const isoAdd = (iso: string, days: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export const inRange = (iso: string, from: string | null, to: string | null) => !!from && !!to && iso >= from && iso <= to;

export function formatIsoLong(iso: string) {
  return new Intl.DateTimeFormat("es-BO", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
}

export const TICKET_COLORS: Record<ActivityColor, { bg: string; ink: string; stub: string }> = {
  dorado: { bg: "#e0b13f", ink: "#4a3000", stub: "#c9962a" },
  rojo: { bg: "#c8102e", ink: "#ffffff", stub: "#9e0b22" },
};
