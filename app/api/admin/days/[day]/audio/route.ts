import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { getDayRow, parseDay } from "@/server/days";
import { sql } from "@/server/db";
import { deleteObject, putObject } from "@/server/storage";
import { parseAudioMeta } from "@/lib/calendar";

const MAX_BYTES = 30 * 1024 * 1024;
const EXT: Record<string, string> = {
  "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/aac": "aac", "audio/mpeg": "mp3", "audio/mp3": "mp3",
  "audio/webm": "webm", "audio/ogg": "ogg", "audio/wav": "wav", "audio/x-wav": "wav", "audio/wave": "wav",
};

async function admin(params: Promise<{ day: string }>) {
  const user = await currentUser();
  if (user?.role !== "admin") return { error: NextResponse.json({ error: "No autorizado" }, { status: 401 }) };
  const day = parseDay((await params).day);
  if (!day) return { error: NextResponse.json({ error: "Día inválido" }, { status: 404 }) };
  return { day };
}

// Sube la nota de voz de un día (grabada en el panel o un archivo). La forma de onda y la duración
// las calcula el navegador al grabar/elegir el archivo.
export async function POST(req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await admin(params);
  if ("error" in g) return g.error;
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Falta el audio" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "El audio pesa más de 30 MB" }, { status: 400 });
  const type = (file.type || "").split(";")[0].trim().toLowerCase();
  const ext = EXT[type];
  if (!ext) return NextResponse.json({ error: `Formato no admitido (${type || "desconocido"}). Usa M4A, MP3, WAV o graba aquí.` }, { status: 400 });
  let meta;
  try {
    meta = parseAudioMeta(JSON.parse(String(form.get("meta") ?? "{}")));
  } catch {
    meta = parseAudioMeta(null);
  }

  const key = `days/${g.day}/audio-${Date.now()}.${ext}`;
  try {
    await putObject(key, Buffer.from(await file.arrayBuffer()), type);
  } catch (e) {
    console.error("[audio] error subiendo al bucket", e);
    return NextResponse.json({ error: "No pude guardar el audio en el almacenamiento" }, { status: 502 });
  }
  const prev = await getDayRow(g.day);
  await sql()`UPDATE days SET audio_key = ${key}, audio_type = ${type}, audio_meta = ${sql().json(meta)}, updated_at = now() WHERE day = ${g.day}`;
  if (prev?.audio_key) await deleteObject(prev.audio_key);
  return NextResponse.json({ ok: true, ...meta });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ day: string }> }) {
  const g = await admin(params);
  if ("error" in g) return g.error;
  const prev = await getDayRow(g.day);
  await sql()`UPDATE days SET audio_key = NULL, audio_type = NULL, audio_meta = NULL, updated_at = now() WHERE day = ${g.day}`;
  if (prev?.audio_key) await deleteObject(prev.audio_key);
  return NextResponse.json({ ok: true });
}
