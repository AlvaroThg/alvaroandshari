import { NextResponse } from "next/server";
import sharp, { type OutputInfo } from "sharp";
import { currentUser } from "@/server/auth";
import { getDayRow, parseDay } from "@/server/days";
import { sql } from "@/server/db";
import { deleteObject, putObject } from "@/server/storage";

const MAX_BYTES = 25 * 1024 * 1024;

// Sube la foto de un día: corrige la orientación, la optimiza (webp) y genera una miniatura.
export async function POST(req: Request, { params }: { params: Promise<{ day: string }> }) {
  const user = await currentUser();
  if (user?.role !== "admin") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const day = parseDay((await params).day);
  if (!day) return NextResponse.json({ error: "Día inválido" }, { status: 404 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Falta la foto" }, { status: 400 });
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "La foto pesa más de 25 MB" }, { status: 400 });

  let full: { data: Buffer; info: OutputInfo };
  let thumb: Buffer;
  try {
    const input = Buffer.from(await file.arrayBuffer());
    full = await sharp(input).rotate().resize({ width: 2000, height: 2000, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
    thumb = await sharp(input).rotate().resize({ width: 700, height: 700, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 78 }).toBuffer();
  } catch {
    return NextResponse.json({ error: "No pude leer esa imagen (usa JPG, PNG, WEBP o HEIC compatible)" }, { status: 400 });
  }

  const stamp = Date.now();
  const photoKey = `days/${day}/photo-${stamp}.webp`;
  const thumbKey = `days/${day}/thumb-${stamp}.webp`;
  try {
    await putObject(photoKey, full.data, "image/webp");
    await putObject(thumbKey, thumb, "image/webp");
  } catch (e) {
    console.error("[upload] error subiendo al bucket", e);
    return NextResponse.json({ error: "No pude guardar la foto en el almacenamiento" }, { status: 502 });
  }

  const prev = await getDayRow(day);
  await sql()`UPDATE days SET photo_key = ${photoKey}, thumb_key = ${thumbKey},
    photo_w = ${full.info.width}, photo_h = ${full.info.height}, updated_at = now() WHERE day = ${day}`;
  if (prev?.photo_key) await deleteObject(prev.photo_key);
  if (prev?.thumb_key) await deleteObject(prev.thumb_key);

  return NextResponse.json({ ok: true, w: full.info.width, h: full.info.height });
}
