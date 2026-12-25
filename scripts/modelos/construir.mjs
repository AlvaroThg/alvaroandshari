// Genera los modelos en public/models. Uso: node scripts/modelos/construir.mjs [nombre…]
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { fork } from "node:child_process";
import { gzipSync } from "node:zlib";
import path from "node:path";
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, "../../public/models");
const files = ["animales.mjs", "objetos.mjs", "fauna.mjs", "gente.mjs"]; // el salón se hornea aparte: node scripts/modelos/hornear-salon.mjs
if (!process.execArgv.includes("--experimental-strip-types") && !process.env.UNO) { fork(fileURLToPath(import.meta.url), process.argv.slice(2), { execArgv: ["--experimental-strip-types", "--no-warnings"], env: { ...process.env } }).on("exit", (c) => process.exit(c ?? 0)); await new Promise(() => {}); }
const load = async () => { const all = {}; for (const f of files) { try { Object.assign(all, (await import(`./${f}`)).models); } catch (e) { if (e.code !== "ERR_MODULE_NOT_FOUND") throw e; } } return all; };
if (process.env.UNO) {
  const { bakeAO, glb, lighten } = await import("./taller.mjs");
  const t = Date.now(), def = (await load())[process.env.UNO], r = def(), parts = r.parts ?? r;
  if (r.tris) { const all = parts.reduce((a, q) => a + q.tris, 0); for (const q of parts) if (q.name !== "eyes" && q.name !== "whiskers") lighten(q, (q.tris / all) * r.tris, r.err); }
  bakeAO(parts, r.ao);
  const b = glb(parts); mkdirSync(out, { recursive: true }); writeFileSync(path.join(out, `${process.env.UNO}.glb`), b);
  console.log(`${process.env.UNO}: ${parts.reduce((a, q) => a + q.tris, 0)} tri, ${(gzipSync(b).length / 1024).toFixed(0)} KB, ${Date.now() - t} ms`);
} else {
  const names = process.argv.slice(2), all = Object.keys(await load()), list = names.length ? all.filter((n) => names.some((q) => n.startsWith(q))) : all;
  let i = 0; const next = () => new Promise((ok) => { const n = list[i++]; if (!n) return ok(); fork(fileURLToPath(import.meta.url), [], { execArgv: ["--experimental-strip-types", "--no-warnings"], env: { ...process.env, UNO: n } }).on("exit", (c) => { if (c) { console.error("ERROR en", n); process.exitCode = 1; } ok(next()); }); });
  await Promise.all(Array.from({ length: 7 }, next));
}
