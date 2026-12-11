"use client";
import type { DayContent, DayView } from "@/lib/calendar";

type Props = { day: number; days: DayView[]; content: DayContent; setContent: (c: DayContent) => void };

// Editor del cofre del aniversario: textos, los 3 retos, el código, la carta y el regalo.
export default function AnivEditor({ day, days, content, setContent }: Props) {
  const v = (k: string) => String(content[k] ?? "");
  const set = (k: string, val: unknown) => setContent({ ...content, [k]: val });
  const T = ({ k, label, area, rows, placeholder }: { k: string; label: string; area?: boolean; rows?: number; placeholder?: string }) => (
    <label>
      {label}
      {area ? (
        <textarea className="short" style={rows ? { minHeight: rows * 26 } : undefined} value={v(k)} placeholder={placeholder} onChange={(e) => set(k, e.target.value)} />
      ) : (
        <input value={v(k)} placeholder={placeholder} onChange={(e) => set(k, e.target.value)} />
      )}
    </label>
  );

  const withPhoto = days.filter((d) => d.day < day && d.photo);
  const chosen: number[] = Array.isArray(content.memoDays) ? (content.memoDays as unknown[]).map(Number) : [];
  const toggle = (d: number) => set("memoDays", chosen.includes(d) ? chosen.filter((x) => x !== d) : chosen.length >= 6 ? chosen : [...chosen, d].sort((a, b) => a - b));
  const using = chosen.length ? withPhoto.filter((d) => chosen.includes(d.day)) : withPhoto.slice(0, 6);
  const moments = v("moments").split(/\r?\n/).filter((x) => x.trim());
  const answers = v("answers").split(/[,;\n]/).filter((x) => x.trim());
  const code = v("code").replace(/\D/g, "");

  return (
    <>
      {T({ k: "title", label: "Título (opcional)", placeholder: "Feliz aniversario" })}
      {T({ k: "intro", label: "Texto del inicio (opcional)", area: true, placeholder: "Hoy es un día especial, así que tu sorpresa viene guardada en un cofre…" })}

      <fieldset className="voice-rec">
        <legend>Reto 1 · Memorama</legend>
        <small style={{ color: "var(--mute)" }}>
          Usa las fotos de los días anteriores (hasta 6). Toca para elegir; si no eliges ninguna, se usan las primeras 6. Con menos de 3 fotos, usa dibujitos.
        </small>
        {withPhoto.length ? (
          <div className="aniv-ed-photos">
            {withPhoto.map((d) => (
              <button key={d.day} type="button" className={using.some((u) => u.day === d.day) ? "on" : ""} onClick={() => toggle(d.day)} aria-pressed={chosen.includes(d.day)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/days/${d.day}/photo?size=thumb&v=${d.photo!.v}`} alt={`Foto del día ${d.day}`} />
                <span>Día {d.day}</span>
              </button>
            ))}
          </div>
        ) : <p className="pill warn" style={{ justifySelf: "start" }}>Todavía no hay fotos en los días anteriores: usará dibujitos</p>}
        <small style={{ color: "var(--mute)" }}>{using.length >= 3 ? `Memorama con ${using.length} parejas de fotos.` : "Memorama con 6 parejas de dibujitos."}</small>
      </fieldset>

      <fieldset className="voice-rec">
        <legend>Reto 2 · Una pregunta de su historia</legend>
        {T({ k: "question", label: "La pregunta", placeholder: "¿Dónde fue nuestra primera cita?" })}
        {T({ k: "answers", label: "Respuestas válidas (separadas con coma; no importan mayúsculas ni tildes)", placeholder: "…, …" })}
        {T({ k: "hint", label: "Pista (aparece tras 2 fallos; a los 3 puede rendirse y ver la respuesta)" })}
        {!(v("question").trim() && answers.length) && <small style={{ color: "var(--mute)" }}>Sin pregunta y respuesta, este reto se lo regala.</small>}
      </fieldset>

      <fieldset className="voice-rec">
        <legend>Reto 3 · Ordenar los momentos</legend>
        {T({ k: "moments", label: "Momentos en el orden real, uno por línea (3 a 7). A ella le salen mezclados.", area: true, rows: 6 })}
        <small style={{ color: "var(--mute)" }}>{moments.length >= 3 ? `${moments.length} momentos.` : "Con menos de 3 momentos, este reto se lo regala."}</small>
      </fieldset>

      <label>
        Código del candado (3 números; cada reto le da uno, en orden)
        <input value={code} inputMode="numeric" maxLength={3} placeholder="312" onChange={(e) => set("code", e.target.value.replace(/\D/g, "").slice(0, 3))} />
      </label>
      {code.length !== 3 && <small style={{ color: "var(--mute)" }}>Si no pones 3 números, se usa 3 · 1 · 2.</small>}

      <fieldset className="voice-rec">
        <legend>Dentro del cofre</legend>
        {T({ k: "letterTitle", label: "Encabezado de la carta (opcional)" })}
        {T({ k: "body", label: "La carta", area: true, rows: 9 })}
        {T({ k: "signature", label: "Firma" })}
        {T({ k: "gift", label: "Tarjeta del regalo (opcional)", placeholder: "Pídeselo a Alvaro… está más cerca de lo que crees 😉" })}
        {T({ k: "finaleSub", label: "Texto debajo de «Feliz aniversario» en los fuegos (opcional)", placeholder: "Alvaro & Shari" })}
      </fieldset>
    </>
  );
}
