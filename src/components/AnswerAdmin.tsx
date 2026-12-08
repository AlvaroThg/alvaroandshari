"use client";
import { useEffect, useState } from "react";

type Answer = { answer: string; createdAt: string; updatedAt: string; reply: string | null; replyAt: string | null };
const fmt = (iso: string) => new Date(iso).toLocaleString("es-BO", { timeZone: "America/La_Paz", dateStyle: "medium", timeStyle: "short" });

// En el panel: lo que Shari respondió y tu contestación (ella la ve debajo de su respuesta).
export default function AnswerAdmin({ day }: { day: number }) {
  const [a, setA] = useState<Answer | null | undefined>(undefined);
  const [reply, setReply] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/admin/answers/${day}`).then((r) => (r.ok ? r.json() : null)).then((d) => {
      setA(d?.answer ?? null);
      setReply(d?.answer?.reply ?? "");
    }).catch(() => setA(null));
  }, [day]);

  async function save() {
    const r = await fetch(`/api/admin/answers/${day}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reply }) });
    const d = await r.json().catch(() => ({}));
    if (r.ok) setA(d.answer);
    setMsg(r.ok ? (reply.trim() ? "Respuesta enviada ✓ (ya la puede ver)" : "Respuesta quitada") : d.error || "Error");
  }

  return (
    <fieldset className="voice-rec">
      <legend>Lo que respondió Shari</legend>
      {a === undefined ? <p className="lead" style={{ margin: 0 }}>Cargando…</p> : !a ? (
        <p className="lead" style={{ margin: 0 }}>Todavía no respondió.</p>
      ) : (
        <>
          <blockquote className="answer-quote">{a.answer}</blockquote>
          <small style={{ color: "var(--mute)" }}>
            Enviada el {fmt(a.createdAt)}{a.updatedAt.slice(0, 16) !== a.createdAt.slice(0, 16) && ` · corregida el ${fmt(a.updatedAt)}`}
          </small>
          <label>Tu respuesta para ella (opcional; la verá debajo de lo que escribió)
            <textarea value={reply} onChange={(e) => setReply(e.target.value)} />
          </label>
          <div className="actions">
            <button className="btn" onClick={save}>{a.reply ? "Actualizar mi respuesta" : "Enviarle mi respuesta"}</button>
            {a.replyAt && <small style={{ color: "var(--mute)" }}>Respondiste el {fmt(a.replyAt)}</small>}
            {msg && <span>{msg}</span>}
          </div>
        </>
      )}
    </fieldset>
  );
}
