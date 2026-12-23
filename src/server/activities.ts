import { randomInt } from "node:crypto";
import { sql } from "./db";
import { now } from "./clock";
import { MAX_SCHEDULE_DATE, inRange, type Activity, type Draw, type Ticket } from "@/lib/activities";

// Fecha de hoy en La Paz (Tarija), como "YYYY-MM-DD".
export function todayLaPaz(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/La_Paz", year: "numeric", month: "2-digit", day: "2-digit" }).format(now());
}

type Row = {
  id: number; title: string; color: Activity["color"]; fixed_date: string | null; note: string | null;
  block_from: string | null; block_to: string | null;
  d_day: number | null; d_mode: Draw["mode"] | null; d_at: Date | null; d_sched: string | null;
};

export async function listTickets(): Promise<Ticket[]> {
  const rows = await sql()<Row[]>`
    SELECT a.id, a.title, a.color,
      to_char(a.fixed_date, 'YYYY-MM-DD') AS fixed_date, a.note,
      to_char(a.block_from, 'YYYY-MM-DD') AS block_from, to_char(a.block_to, 'YYYY-MM-DD') AS block_to,
      d.day AS d_day, d.mode AS d_mode, d.drawn_at AS d_at, to_char(d.scheduled_date, 'YYYY-MM-DD') AS d_sched
    FROM activities a LEFT JOIN activity_draws d ON d.activity_id = a.id
    ORDER BY a.position, a.id`;
  return rows.map((r) => ({
    id: r.id, title: r.title, color: r.color, fixedDate: r.fixed_date, note: r.note, blockFrom: r.block_from, blockTo: r.block_to,
    draw: r.d_day ? { activityId: r.id, day: r.d_day, mode: r.d_mode!, drawnAt: r.d_at!.toISOString(), scheduledDate: r.d_sched } : null,
  }));
}

// Lo que todavía puede salir hoy: no sorteado y, si tiene fecha fija, que no haya pasado.
export function eligible(tickets: Ticket[], today = todayLaPaz()) {
  return tickets.filter((t) => !t.draw && (!t.fixedDate || t.fixedDate >= today));
}

// Saca (o elige) la actividad del día. Si ya hay una para ese día, devuelve esa (no se puede volver a tirar).
// La transacción decide y guarda; la lectura final se hace después de confirmar.
export async function drawForDay(day: number, mode: Draw["mode"], pickId?: number): Promise<{ ticket: Ticket | null; error?: string }> {
  const result = await sql().begin(async (tx) => {
    await tx`LOCK TABLE activity_draws IN EXCLUSIVE MODE`;
    const existing = await tx<{ activity_id: number }[]>`SELECT activity_id FROM activity_draws WHERE day = ${day}`;
    if (existing[0]) return { id: existing[0].activity_id };
    const pool = eligible(await listTickets());
    if (!pool.length) return { error: "El frasco está vacío" };
    const chosen = mode === "elegida" ? pool.find((t) => t.id === pickId) : pool[randomInt(pool.length)];
    if (!chosen) return { error: "Esa actividad ya no está en el frasco" };
    await tx`INSERT INTO activity_draws (activity_id, day, mode, scheduled_date, scheduled_at)
      VALUES (${chosen.id}, ${day}, ${mode}, ${chosen.fixedDate}, ${chosen.fixedDate ? new Date() : null})`;
    return { id: chosen.id };
  });
  if ("error" in result) return { ticket: null, error: result.error };
  return { ticket: (await listTickets()).find((t) => t.id === result.id) ?? null };
}

// Días de viaje: los rangos «no se puede agendar» de cualquier actividad valen para TODAS las citas
// (si estamos de viaje, no hacemos ninguna).
export function tripRanges(tickets: Ticket[]): [string, string][] {
  return tickets.flatMap((t) => (t.blockFrom && t.blockTo ? [[t.blockFrom, t.blockTo] as [string, string]] : []));
}

// Agenda la cita en el calendario: desde hoy, fuera de los días de viaje, y no se cambia una fecha fija.
// dryRun (vista previa de admin): valida igual, pero no guarda.
export async function scheduleTicket(activityId: number, date: string, dryRun = false): Promise<string | null> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "Fecha inválida";
  const tickets = await listTickets();
  const t = tickets.find((x) => x.id === activityId);
  if (!t) return "Esa cita no existe";
  if (!dryRun && !t.draw) return "Ese vale todavía no salió del frasco";
  if (t.fixedDate) return "Esta cita ya tiene su fecha";
  if (date < todayLaPaz()) return "Elige una fecha desde hoy";
  if (date > MAX_SCHEDULE_DATE) return "Elige una fecha más cercana";
  if (tripRanges(tickets).some(([a, b]) => inRange(date, a, b))) return "Ese día no se puede: estaremos de viaje.";
  if (dryRun) return null;
  await sql()`UPDATE activity_draws SET scheduled_date = ${date}, scheduled_at = now() WHERE activity_id = ${activityId}`;
  return null;
}

// Desde el panel: Alvaro pone, cambia o quita la fecha de un vale que ya salió, sin las reglas de Shari
// (puede ser cualquier día). Si el vale tenía fecha fija, esa fecha fija pasa a ser la nueva;
// si la quita, el vale queda «por agendar» y Shari puede elegirla en el calendario.
export async function adminSetSchedule(activityId: number, date: string | null): Promise<string | null> {
  if (date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return "Fecha inválida";
  const t = (await listTickets()).find((x) => x.id === activityId);
  if (!t) return "Esa cita no existe";
  if (!t.draw) return "Ese vale todavía no salió del frasco";
  await sql().begin(async (tx) => {
    await tx`UPDATE activity_draws SET scheduled_date = ${date}, scheduled_at = ${date ? new Date() : null} WHERE activity_id = ${activityId}`;
    if (t.fixedDate) await tx`UPDATE activities SET fixed_date = ${date} WHERE id = ${activityId}`;
  });
  return null;
}
