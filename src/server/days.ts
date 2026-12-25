import { sql } from "./db";
import { env } from "./env";
import { now } from "./clock";
import { parseAudioMeta, unlockAt, type DayContent, type DayType, type DayView } from "@/lib/calendar";
import type { User } from "./auth";

type DayRow = {
  day: number;
  type: DayType;
  content: DayContent;
  photo_key: string | null;
  thumb_key: string | null;
  photo_w: number | null;
  photo_h: number | null;
  audio_key: string | null;
  audio_type: string | null;
  audio_meta: unknown;
  updated_at: Date;
};

export async function getDayRow(day: number): Promise<DayRow | null> {
  const rows = await sql()<DayRow[]>`SELECT * FROM days WHERE day = ${day}`;
  return rows[0] ?? null;
}

export function isUnlocked(day: number, at = now()): boolean {
  return at.getTime() >= unlockAt(day, env.calendarYear).getTime();
}

// El servidor decide qué ve cada quien: a Shari nunca le llega el contenido de un día bloqueado.
export async function listDaysFor(user: User): Promise<DayView[]> {
  const db = sql();
  const rows = await db<DayRow[]>`SELECT * FROM days ORDER BY day`;
  const opened = await db<{ day: number; opened_at: Date }[]>`
    SELECT o.day, o.opened_at FROM openings o JOIN users u ON u.id = o.user_id WHERE u.role = 'shari'`;
  const openedMap = new Map(opened.map((o) => [o.day, o.opened_at.toISOString()]));
  const t = now();
  const withPhoto = rows.filter((r) => r.photo_key && r.photo_w && r.photo_h);
  return rows.map((r) => {
    const unlocked = isUnlocked(r.day, t);
    const canSee = unlocked || user.role === "admin";
    const view: DayView = {
      day: r.day,
      unlockAt: unlockAt(r.day, env.calendarYear).toISOString(),
      unlocked,
      openedAt: openedMap.get(r.day) ?? null,
    };
    if (canSee) {
      view.type = r.type;
      view.content = r.content;
      view.photo =
        r.photo_key && r.photo_w && r.photo_h
          ? { w: r.photo_w, h: r.photo_h, v: String(r.updated_at.getTime()) }
          : null;
      view.audio = r.audio_key ? { v: String(r.updated_at.getTime()), ...parseAudioMeta(r.audio_meta) } : null;
      if (r.type === "aniversario") {
        // Memorama: fotos de días anteriores (ya desbloqueados cuando este lo está). Las elegidas en el panel o las primeras 6.
        const chosen = Array.isArray(r.content?.memoDays) ? (r.content.memoDays as unknown[]).map(Number) : [];
        const prev = withPhoto.filter((p) => p.day < r.day);
        const pool = chosen.length ? prev.filter((p) => chosen.includes(p.day)) : prev;
        view.memo = pool.slice(0, 6).map((p) => ({ day: p.day, v: String(p.updated_at.getTime()) }));
      }
      if (r.type === "final") {
        // Gran final: la espiral con las fotos de todos los días anteriores.
        view.memo = withPhoto.filter((p) => p.day < r.day).map((p) => ({ day: p.day, v: String(p.updated_at.getTime()) }));
      }
    }
    return view;
  });
}

export function parseDay(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 25 ? n : null;
}
