import bcrypt from "bcryptjs";
import { sql } from "./db";
import { DEFAULT_SCHEDULE, TOTAL_DAYS } from "@/lib/calendar";

// Migraciones idempotentes. Cada una se aplica una sola vez y queda registrada.
const MIGRATIONS: { id: number; up: string }[] = [
  {
    id: 1,
    up: `
      CREATE TABLE users (
        id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email         text NOT NULL UNIQUE,
        password_hash text NOT NULL,
        name          text NOT NULL,
        role          text NOT NULL CHECK (role IN ('admin','shari')),
        created_at    timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE sessions (
        token_hash text PRIMARY KEY,
        user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at timestamptz NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX sessions_user_idx ON sessions(user_id);
      CREATE TABLE days (
        day         int PRIMARY KEY CHECK (day BETWEEN 1 AND 25),
        type        text NOT NULL,
        content     jsonb NOT NULL DEFAULT '{}'::jsonb,
        photo_key   text,
        thumb_key   text,
        photo_w     int,
        photo_h     int,
        updated_at  timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE openings (
        day       int NOT NULL REFERENCES days(day) ON DELETE CASCADE,
        user_id   uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        opened_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (day, user_id)
      );
      CREATE TABLE events (
        id         bigserial PRIMARY KEY,
        user_id    uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        day        int REFERENCES days(day) ON DELETE SET NULL,
        kind       text NOT NULL,
        payload    jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `,
  },
  {
    id: 2,
    up: `
      CREATE TABLE settings (
        key        text PRIMARY KEY,
        value      jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `,
  },
  {
    id: 3,
    up: `
      CREATE TABLE activities (
        id          serial PRIMARY KEY,
        title       text NOT NULL,
        color       text NOT NULL DEFAULT 'rojo' CHECK (color IN ('dorado','rojo')),
        fixed_date  date,
        note        text,
        block_from  date,
        block_to    date,
        position    int NOT NULL DEFAULT 0,
        created_at  timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE activity_draws (
        id             serial PRIMARY KEY,
        activity_id    int NOT NULL UNIQUE REFERENCES activities(id) ON DELETE CASCADE,
        day            int NOT NULL UNIQUE,
        mode           text NOT NULL CHECK (mode IN ('ruleta','elegida')),
        drawn_at       timestamptz NOT NULL DEFAULT now(),
        scheduled_date date,
        scheduled_at   timestamptz
      );
    `,
  },
  {
    id: 4,
    up: `
      CREATE TABLE trivia_attempts (
        id         serial PRIMARY KEY,
        day        int NOT NULL,
        answers    jsonb NOT NULL,
        score      int NOT NULL,
        total      int NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX trivia_attempts_day ON trivia_attempts (day, created_at);
    `,
  },
  {
    id: 5,
    up: `
      ALTER TABLE days
        ADD COLUMN audio_key  text,
        ADD COLUMN audio_type text,
        ADD COLUMN audio_meta jsonb;
    `,
  },
  {
    id: 6,
    up: `
      CREATE TABLE answers (
        day        int PRIMARY KEY,
        answer     text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        reply      text,
        reply_at   timestamptz
      );
    `,
  },
  {
    id: 7,
    up: `
      CREATE TABLE day_responses (
        day        int PRIMARY KEY,
        data       jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
    `,
  },
  {
    // El 12 es el aniversario: pasa a ser el cofre y la ruleta se mueve al 13.
    // Si la carta del 13 ya estaba escrita, se pasa al aniversario (usa los mismos campos body y signature).
    id: 8,
    up: `
      UPDATE days SET type = 'aniversario', updated_at = now()
        WHERE day = 12 AND type = 'ruleta' AND NOT EXISTS (SELECT 1 FROM activity_draws WHERE day = 12);
      UPDATE days d12 SET content = d13.content, updated_at = now()
        FROM days d13
        WHERE d12.day = 12 AND d13.day = 13 AND d12.type = 'aniversario' AND d13.type = 'carta'
          AND d12.content = '{}'::jsonb AND d13.content <> '{}'::jsonb;
      UPDATE days SET type = 'ruleta', content = '{}'::jsonb, updated_at = now()
        WHERE day = 13 AND type = 'carta' AND EXISTS (SELECT 1 FROM days WHERE day = 12 AND type = 'aniversario');
    `,
  },
];

async function migrate() {
  const db = sql();
  await db`CREATE TABLE IF NOT EXISTS schema_migrations (id int PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`;
  const done = new Set((await db<{ id: number }[]>`SELECT id FROM schema_migrations`).map((r) => r.id));
  for (const m of MIGRATIONS) {
    if (done.has(m.id)) continue;
    await db.begin(async (tx) => {
      await tx.unsafe(m.up);
      await tx`INSERT INTO schema_migrations (id) VALUES (${m.id})`;
    });
    console.log(`[boot] migración ${m.id} aplicada`);
  }
}

async function seedUser(role: "admin" | "shari", name: string, email?: string, password?: string) {
  if (!email || !password) {
    console.warn(`[boot] sin credenciales para ${role}: define ${role.toUpperCase()}_EMAIL y ${role.toUpperCase()}_PASSWORD`);
    return;
  }
  const db = sql();
  const normalized = email.trim().toLowerCase();
  const existing = await db`SELECT id FROM users WHERE role = ${role}`;
  if (existing.length === 0) {
    const hash = await bcrypt.hash(password, 12);
    await db`INSERT INTO users (email, password_hash, name, role) VALUES (${normalized}, ${hash}, ${name}, ${role})`;
    console.log(`[boot] usuario ${role} creado`);
  } else if (process.env.RESET_PASSWORDS === "true") {
    const hash = await bcrypt.hash(password, 12);
    await db`UPDATE users SET email = ${normalized}, password_hash = ${hash} WHERE role = ${role}`;
    await db`DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE role = ${role})`;
    console.log(`[boot] credenciales de ${role} actualizadas`);
  }
}

async function seedDays() {
  const db = sql();
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    await db`INSERT INTO days (day, type) VALUES (${d}, ${DEFAULT_SCHEDULE[d]}) ON CONFLICT (day) DO NOTHING`;
  }
}

export async function boot() {
  try {
    await migrate();
    await seedUser("admin", "Alvaro", process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
    await seedUser("shari", "Shari", process.env.SHARI_EMAIL, process.env.SHARI_PASSWORD);
    await seedDays();
    console.log("[boot] listo");
  } catch (e) {
    console.error("[boot] error al preparar la base de datos", e);
    throw e;
  }
}
