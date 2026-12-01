import { NextResponse } from "next/server";
import { login } from "@/server/auth";

export async function POST(req: Request) {
  let body: { email?: unknown; password?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Petición inválida" }, { status: 400 });
  }
  const email = typeof body.email === "string" ? body.email.slice(0, 200) : "";
  const password = typeof body.password === "string" ? body.password.slice(0, 200) : "";
  if (!email || !password) return NextResponse.json({ error: "Escribe tu email y contraseña" }, { status: 400 });

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const user = await login(email, password, `${ip}|${email.toLowerCase()}`);
  if (!user) return NextResponse.json({ error: "Email o contraseña incorrectos" }, { status: 401 });
  return NextResponse.json({ ok: true, role: user.role });
}
