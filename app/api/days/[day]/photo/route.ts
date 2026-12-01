import { currentUser } from "@/server/auth";
import { getDayRow, isUnlocked, parseDay } from "@/server/days";
import { getObject } from "@/server/storage";

// La foto solo sale del bucket privado si hay sesión y el día ya está desbloqueado (o si es el admin).
export async function GET(req: Request, { params }: { params: Promise<{ day: string }> }) {
  const user = await currentUser();
  if (!user) return new Response("No autorizado", { status: 401 });
  const day = parseDay((await params).day);
  if (!day) return new Response("No encontrado", { status: 404 });
  if (user.role !== "admin" && !isUnlocked(day)) return new Response("No encontrado", { status: 404 });

  const row = await getDayRow(day);
  const thumb = new URL(req.url).searchParams.get("size") === "thumb";
  const key = thumb ? row?.thumb_key ?? row?.photo_key : row?.photo_key;
  if (!key) return new Response("No encontrado", { status: 404 });

  try {
    const obj = await getObject(key);
    return new Response(obj.body as BodyInit, {
      headers: {
        "Content-Type": obj.contentType,
        "Cache-Control": "private, max-age=86400",
        ...(obj.length ? { "Content-Length": String(obj.length) } : {}),
      },
    });
  } catch (e) {
    console.error("[photo] error leyendo del bucket", e);
    return new Response("No disponible", { status: 502 });
  }
}
