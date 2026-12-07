import { currentUser } from "@/server/auth";
import { getDayRow, isUnlocked, parseDay } from "@/server/days";
import { getObject } from "@/server/storage";

// La nota de voz solo sale del bucket con sesión y con el día desbloqueado (o si es el admin).
// Responde a peticiones por rangos (206): Safari en iPhone no reproduce audio sin ellas.
export async function GET(req: Request, { params }: { params: Promise<{ day: string }> }) {
  const user = await currentUser();
  if (!user) return new Response("No autorizado", { status: 401 });
  const day = parseDay((await params).day);
  if (!day) return new Response("No encontrado", { status: 404 });
  if (user.role !== "admin" && !isUnlocked(day)) return new Response("No encontrado", { status: 404 });
  const row = await getDayRow(day);
  if (!row?.audio_key) return new Response("No encontrado", { status: 404 });

  let data: Uint8Array;
  try {
    const obj = await getObject(row.audio_key);
    data = obj.body instanceof Uint8Array ? obj.body : new Uint8Array(await new Response(obj.body).arrayBuffer());
  } catch (e) {
    console.error("[audio] error leyendo del bucket", e);
    return new Response("No disponible", { status: 502 });
  }

  const size = data.byteLength;
  const base = {
    "Content-Type": row.audio_type || "audio/mp4",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=86400",
  };
  const m = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  if (!m) return new Response(data as BodyInit, { headers: { ...base, "Content-Length": String(size) } });

  let start = m[1] ? Number(m[1]) : NaN;
  let end = m[2] ? Number(m[2]) : size - 1;
  if (Number.isNaN(start)) { start = Math.max(0, size - end); end = size - 1; } // bytes=-N (los últimos N)
  end = Math.min(end, size - 1);
  if (start > end || start >= size) {
    return new Response(null, { status: 416, headers: { ...base, "Content-Range": `bytes */${size}` } });
  }
  return new Response(data.subarray(start, end + 1) as BodyInit, {
    status: 206,
    headers: { ...base, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
  });
}
