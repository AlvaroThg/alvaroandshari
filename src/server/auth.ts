import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { sql } from "./db";
import { env } from "./env";

export const SESSION_COOKIE = "aas_session";
const SESSION_DAYS = 60;

export type User = { id: string; email: string; name: string; role: "admin" | "shari" };

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
let dummyHash: string | null = null;
const getDummyHash = () => (dummyHash ??= bcrypt.hashSync("not-a-real-password", 12));

// Límite simple de intentos de login (un solo proceso: suficiente para este monolito).
const attempts = new Map<string, { n: number; until: number }>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

export function isRateLimited(key: string): boolean {
  const a = attempts.get(key);
  return !!a && a.until > Date.now() && a.n >= MAX_ATTEMPTS;
}
function registerFailure(key: string) {
  const a = attempts.get(key);
  if (!a || a.until < Date.now()) attempts.set(key, { n: 1, until: Date.now() + WINDOW_MS });
  else a.n++;
}

export async function login(email: string, password: string, rateKey: string): Promise<User | null> {
  if (isRateLimited(rateKey)) return null;
  const db = sql();
  const rows = await db<(User & { password_hash: string })[]>`
    SELECT id, email, name, role, password_hash FROM users WHERE email = ${email.trim().toLowerCase()}`;
  const row = rows[0];
  // Comparamos siempre (aunque no exista) para no revelar qué emails existen por el tiempo de respuesta.
  const ok = await bcrypt.compare(password, row?.password_hash ?? getDummyHash());
  if (!row || !ok) {
    registerFailure(rateKey);
    return null;
  }
  attempts.delete(rateKey);

  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await db`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (${hashToken(token)}, ${row.id}, ${expires})`;
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: "lax",
    path: "/",
    expires,
  });
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await sql()`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`;
  jar.delete(SESSION_COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const rows = await sql()<User[]>`
    SELECT u.id, u.email, u.name, u.role
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${hashToken(token)} AND s.expires_at > now()`;
  return rows[0] ?? null;
}

export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}

export async function requireAdmin(): Promise<User> {
  const u = await requireUser();
  if (u.role !== "admin") redirect("/");
  return u;
}
