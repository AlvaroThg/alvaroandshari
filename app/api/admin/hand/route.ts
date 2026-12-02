import { NextResponse } from "next/server";
import { currentUser } from "@/server/auth";
import { removeLightBackground } from "@/server/handImage";
import { getSetting, setSetting } from "@/server/settings";
import { deleteObject, putObject } from "@/server/storage";
import { parseHand } from "@/lib/hand";

// POST multipart (file + flip): sube una foto de mano, le quita el fondo y la guarda.
// Devuelve la imagen procesada para elegir el punto de agarre.
export async function POST(req: Request) {
  const user = await currentUser();
  if (user?.role !== "admin") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Falta la imagen" }, { status: 400 });
  if (file.size > 20 * 1024 * 1024) return NextResponse.json({ error: "La imagen pesa más de 20 MB" }, { status: 400 });
  let out;
  try {
    out = await removeLightBackground(Buffer.from(await file.arrayBuffer()), { flip: form.get("flip") === "1" });
  } catch {
    return NextResponse.json({ error: "No pude leer esa imagen" }, { status: 400 });
  }
  const key = `assets/hand-${Date.now()}.png`;
  await putObject(key, out.data, "image/png");
  const prev = await getSetting<string>("hand_key");
  await setSetting("hand_key", key);
  if (prev) await deleteObject(prev);
  return NextResponse.json({ ok: true, src: `/api/hand/image?v=${Date.now()}`, aspect: out.info.width / out.info.height });
}

// PUT json: guarda la mano elegida (prediseñada o subida) con su punto de agarre y tamaño.
export async function PUT(req: Request) {
  const user = await currentUser();
  if (user?.role !== "admin") return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const hand = parseHand(await req.json().catch(() => null));
  if (!hand) return NextResponse.json({ error: "Datos de la mano inválidos" }, { status: 400 });
  await setSetting("hand", hand);
  return NextResponse.json({ ok: true });
}
