// Valida los datos de una actividad que llegan desde el panel.
const isoOrNull = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

export function parseActivityInput(v: unknown) {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  const title = typeof o.title === "string" ? o.title.trim().slice(0, 120) : "";
  if (!title) return null;
  return {
    title,
    color: o.color === "dorado" ? "dorado" : "rojo",
    fixedDate: isoOrNull(o.fixedDate),
    note: typeof o.note === "string" && o.note.trim() ? o.note.trim().slice(0, 600) : null,
    blockFrom: isoOrNull(o.blockFrom),
    blockTo: isoOrNull(o.blockTo),
  };
}
