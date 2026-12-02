import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

// Dos modos:
//  - S3 (Cloudflare R2 en producción): si S3_ENDPOINT está definido.
//  - Carpeta local (desarrollo): si no, guarda en UPLOAD_DIR (por defecto ./.data/uploads).
// STORAGE_DRIVER=local|s3 fuerza el modo (en desarrollo usamos local para no tocar nunca el bucket real).
const useS3 = () => (process.env.STORAGE_DRIVER ? process.env.STORAGE_DRIVER === "s3" : !!process.env.S3_ENDPOINT);
// turbopackIgnore: la carpeta local es solo para desarrollo; evita que el build empaquete todo el proyecto.
const localRoot = () => path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || ".data/uploads");

function s3conf() {
  const need = (k: string) => {
    const v = process.env[k];
    if (!v) throw new Error(`Falta la variable de entorno ${k}`);
    return v;
  };
  return {
    endpoint: need("S3_ENDPOINT"),
    region: process.env.S3_REGION || "auto",
    bucket: need("S3_BUCKET"),
    accessKeyId: need("S3_ACCESS_KEY_ID"),
    secretAccessKey: need("S3_SECRET_ACCESS_KEY"),
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== "false",
  };
}

const g = globalThis as unknown as { __s3?: S3Client };
function client(): S3Client {
  if (!g.__s3) {
    const c = s3conf();
    g.__s3 = new S3Client({
      endpoint: c.endpoint,
      region: c.region,
      forcePathStyle: c.forcePathStyle,
      credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
    });
  }
  return g.__s3;
}

function localPath(key: string) {
  const root = localRoot();
  const p = path.resolve(/*turbopackIgnore: true*/ root, key);
  if (!p.startsWith(root + path.sep)) throw new Error("Clave inválida");
  return p;
}

export async function putObject(key: string, body: Buffer, contentType: string) {
  if (useS3()) {
    await client().send(new PutObjectCommand({ Bucket: s3conf().bucket, Key: key, Body: body, ContentType: contentType }));
    return;
  }
  const p = localPath(key);
  await mkdir(/*turbopackIgnore: true*/ path.dirname(p), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ p, body);
}

export async function getObject(key: string): Promise<{ body: ReadableStream | Uint8Array; contentType: string; length?: number }> {
  if (useS3()) {
    const res = await client().send(new GetObjectCommand({ Bucket: s3conf().bucket, Key: key }));
    if (!res.Body) throw new Error("Objeto vacío");
    return { body: res.Body.transformToWebStream(), contentType: res.ContentType ?? "application/octet-stream", length: res.ContentLength };
  }
  const data = await readFile(/*turbopackIgnore: true*/ localPath(key));
  return { body: new Uint8Array(data), contentType: key.endsWith(".webp") ? "image/webp" : "application/octet-stream", length: data.length };
}

export async function deleteObject(key: string) {
  try {
    if (useS3()) await client().send(new DeleteObjectCommand({ Bucket: s3conf().bucket, Key: key }));
    else await rm(/*turbopackIgnore: true*/ localPath(key), { force: true });
  } catch (e) {
    console.warn("[storage] no se pudo borrar", key, e);
  }
}
