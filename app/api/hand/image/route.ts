import { currentUser } from "@/server/auth";
import { getSetting } from "@/server/settings";
import { getObject } from "@/server/storage";

// Imagen de la mano subida desde el panel (por ejemplo, la mano de Shari).
export async function GET() {
  const user = await currentUser();
  if (!user) return new Response("No autorizado", { status: 401 });
  const key = await getSetting<string>("hand_key");
  if (!key) return new Response("No encontrado", { status: 404 });
  try {
    const obj = await getObject(key);
    return new Response(obj.body as BodyInit, { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=86400" } });
  } catch {
    return new Response("No disponible", { status: 502 });
  }
}
