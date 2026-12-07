"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { AudioInfo } from "@/lib/calendar";

// Formatos preferidos: AAC en MP4 suena en todos lados (iPhone incluido). WebM queda de respaldo.
const MIME_PREFS = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/webm"];
const BARS = 72;

export const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// Duración y forma de onda (72 barras, 0–1) a partir del audio.
async function analyze(blob: Blob): Promise<{ duration: number; peaks: number[] }> {
  const ctx = new AudioContext();
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer());
    const ch = buf.getChannelData(0);
    const step = Math.max(1, Math.floor(ch.length / BARS));
    const raw: number[] = [];
    for (let b = 0; b < BARS; b++) {
      let sum = 0;
      const from = b * step;
      const to = Math.min(ch.length, from + step);
      for (let k = from; k < to; k++) sum += ch[k] * ch[k];
      raw.push(Math.sqrt(sum / Math.max(1, to - from)));
    }
    const max = Math.max(...raw, 1e-6);
    return { duration: buf.duration, peaks: raw.map((v) => Math.round((v / max) * 100) / 100) };
  } finally {
    ctx.close();
  }
}

export default function VoiceRecorder({ day, audio }: { day: number; audio?: AudioInfo | null }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "rec" | "ready" | "busy">("idle");
  const [secs, setSecs] = useState(0);
  const [level, setLevel] = useState(0);
  const [take, setTake] = useState<{ blob: Blob; url: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const rec = useRef<{ mr: MediaRecorder; stream: MediaStream; ctx: AudioContext; raf: number; t0: number } | null>(null);

  useEffect(() => () => stopAll(), []); // al salir, suelta el micrófono
  useEffect(() => () => { if (take) URL.revokeObjectURL(take.url); }, [take]);

  function stopAll() {
    const r = rec.current;
    if (!r) return;
    cancelAnimationFrame(r.raf);
    r.stream.getTracks().forEach((t) => t.stop());
    r.ctx.close();
    rec.current = null;
  }

  async function start() {
    setMsg(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      return setMsg("Este navegador no puede grabar. Prueba con Chrome, o sube un archivo de audio.");
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch {
      return setMsg("No tengo permiso para usar el micrófono. Actívalo en el candado de la barra de direcciones.");
    }
    const mimeType = MIME_PREFS.find((m) => MediaRecorder.isTypeSupported(m));
    const mr = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 128_000 } : undefined);
    const chunks: Blob[] = [];
    mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    mr.onstop = () => {
      const blob = new Blob(chunks, { type: (mr.mimeType || mimeType || "audio/webm").split(";")[0] });
      setTake({ blob, url: URL.createObjectURL(blob) });
      setState("ready");
    };
    // Medidor de nivel en vivo.
    const ctx = new AudioContext();
    const an = ctx.createAnalyser();
    an.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(an);
    const data = new Uint8Array(an.fftSize);
    const t0 = performance.now();
    const loop = () => {
      an.getByteTimeDomainData(data);
      let peak = 0;
      for (const v of data) peak = Math.max(peak, Math.abs(v - 128) / 128);
      setLevel(peak);
      setSecs((performance.now() - t0) / 1000);
      if (rec.current) rec.current.raf = requestAnimationFrame(loop);
    };
    rec.current = { mr, stream, ctx, raf: 0, t0 };
    mr.start(250);
    setTake(null);
    setSecs(0);
    setState("rec");
    rec.current.raf = requestAnimationFrame(loop);
  }

  function stop() {
    const r = rec.current;
    if (!r) return;
    r.mr.stop();
    stopAll();
    setLevel(0);
  }

  async function upload(blob: Blob, name: string) {
    setState("busy");
    setMsg("Preparando el audio…");
    let meta = { duration: 0, peaks: [] as number[] };
    try { meta = await analyze(blob); } catch { /* si el navegador no lo decodifica, se sube sin forma de onda */ }
    const fd = new FormData();
    fd.append("file", new File([blob], name, { type: blob.type }));
    fd.append("meta", JSON.stringify(meta));
    setMsg("Subiendo…");
    const res = await fetch(`/api/admin/days/${day}/audio`, { method: "POST", body: fd });
    const d = await res.json().catch(() => ({}));
    setState(res.ok ? "idle" : take ? "ready" : "idle");
    setMsg(res.ok ? `Audio guardado ✓ (${fmtTime(Math.round(meta.duration))})` : d.error || "Error al subir");
    if (res.ok) { setTake(null); router.refresh(); }
  }

  async function remove() {
    if (!window.confirm("¿Borrar la nota de voz de este día?")) return;
    const res = await fetch(`/api/admin/days/${day}/audio`, { method: "DELETE" });
    setMsg(res.ok ? "Audio borrado" : "No se pudo borrar");
    if (res.ok) router.refresh();
  }

  return (
    <fieldset className="voice-rec">
      <legend>Nota de voz</legend>
      {audio ? (
        <div className="voice-current">
          <span className="pill ok">Guardada · {fmtTime(Math.round(audio.duration))}</span>
          <audio controls preload="none" src={`/api/days/${day}/audio?v=${audio.v}`} />
          <button className="btn red" onClick={remove} disabled={state === "busy" || state === "rec"}>Borrar</button>
        </div>
      ) : (
        <p className="lead" style={{ margin: 0 }}>Todavía no hay audio para este día.</p>
      )}

      <div className="voice-controls">
        {state === "rec" ? (
          <>
            <button className="rec-btn on" onClick={stop} aria-label="Detener grabación"><span /></button>
            <div className="rec-live">
              <b className="rec-dot">● Grabando</b> <span className="rec-time">{fmtTime(secs)}</span>
              <div className="rec-meter"><i style={{ width: `${Math.min(100, level * 140)}%` }} /></div>
              <small>Pulsa el cuadrado para terminar.</small>
            </div>
          </>
        ) : (
          <>
            <button className="rec-btn" onClick={start} disabled={state === "busy"} aria-label="Grabar"><span /></button>
            <div className="rec-live">
              <b>{take ? "Escucha la toma antes de guardarla" : audio ? "Grabar otra (reemplaza la actual)" : "Pulsa el botón rojo para grabar"}</b>
              <small>Se graba en AAC (suena en iPhone y Android). Busca un lugar silencioso 🤫</small>
            </div>
          </>
        )}
      </div>

      {take && state !== "rec" && (
        <div className="voice-take">
          <audio controls src={take.url} />
          <div className="actions">
            <button className="btn" disabled={state === "busy"} onClick={() => upload(take.blob, `dia-${day}.${take.blob.type.includes("mp4") ? "m4a" : "webm"}`)}>Guardar este audio</button>
            <button className="btn light" disabled={state === "busy"} onClick={() => { setTake(null); start(); }}>Volver a grabar</button>
            <button className="btn light" disabled={state === "busy"} onClick={() => setTake(null)}>Descartar</button>
          </div>
        </div>
      )}

      <label className="voice-file">
        …o sube un archivo (M4A de la grabadora del celular, MP3, WAV)
        <input type="file" accept="audio/*" disabled={state === "busy" || state === "rec"} onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f, f.name); e.target.value = ""; }} />
      </label>
      {msg && <p className="builder-msg" style={{ margin: 0 }}>{msg}</p>}
    </fieldset>
  );
}
