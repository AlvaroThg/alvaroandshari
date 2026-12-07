"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import type { DayView } from "@/lib/calendar";

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Paragraphs({ text }: { text?: string }) {
  if (!text) return null;
  return <>{text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p.trim()}</p>)}</>;
}

// Carrete: el rollo de cinta crece o se achica con el progreso; el centro gira mientras suena.
function Reel({ cx, cy, r, playing, speed }: { cx: number; cy: number; r: number; playing: boolean; speed: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#4a2c1a" />
      <circle cx={cx} cy={cy} r={Math.max(17, r - 3)} fill="none" stroke="#6b4329" strokeWidth={1.5} opacity={0.6} />
      <g className="reel-hub" style={{ transformOrigin: `${cx}px ${cy}px`, animationPlayState: playing ? "running" : "paused", animationDuration: `${speed}s` }}>
        <circle cx={cx} cy={cy} r={15} fill="#fff8ec" stroke="#2b1a12" strokeWidth={2} />
        {Array.from({ length: 6 }, (_, k) => (
          <rect key={k} x={cx - 2} y={cy - 15} width={4} height={6} rx={1} fill="#2b1a12" transform={`rotate(${k * 60} ${cx} ${cy})`} />
        ))}
        <circle cx={cx} cy={cy} r={5} fill="#2b1a12" />
      </g>
    </g>
  );
}

function Cassette({ progress, playing, label }: { progress: number; playing: boolean; label: string }) {
  const rMin = 19, rMax = 42;
  const left = rMin + (rMax - rMin) * (1 - progress);
  const right = rMin + (rMax - rMin) * progress;
  return (
    <motion.svg viewBox="0 0 320 204" className="cassette" role="img" aria-label="Casete con la nota de voz" animate={playing ? { y: [0, -3, 0], rotate: [0, -0.6, 0.6, 0] } : { y: 0, rotate: 0 }} transition={playing ? { repeat: Infinity, duration: 2.4, ease: "easeInOut" } : { duration: 0.3 }}>
      <rect x={4} y={4} width={312} height={196} rx={16} fill="#c8102e" stroke="#2b1a12" strokeWidth={4} />
      {[[18, 18], [302, 18], [18, 186], [302, 186]].map(([x, y], k) => (
        <g key={k}><circle cx={x} cy={y} r={5} fill="#9e0b22" stroke="#2b1a12" strokeWidth={1.5} /><path d={`M${x - 3},${y} H${x + 3}`} stroke="#2b1a12" strokeWidth={1.5} /></g>
      ))}
      {/* etiqueta */}
      <rect x={28} y={20} width={264} height={128} rx={8} fill="#fff8ec" stroke="#2b1a12" strokeWidth={2} />
      <rect x={28} y={20} width={264} height={14} rx={6} fill="#e0b13f" />
      <text x={160} y={56} textAnchor="middle" className="cassette-label">{label}</text>
      <path d="M44,66 H276" stroke="#e7c9cf" strokeWidth={1.5} />
      {/* ventana con los carretes */}
      <rect x={62} y={78} width={196} height={60} rx={30} fill="#2b1a12" />
      <rect x={70} y={84} width={180} height={48} rx={24} fill="#3b2418" />
      <Reel cx={110} cy={108} r={Math.min(left, 24)} playing={playing} speed={1.2 + (1 - progress) * 0.9} />
      <Reel cx={210} cy={108} r={Math.min(right, 24)} playing={playing} speed={1.2 + progress * 0.9} />
      <rect x={140} y={100} width={40} height={16} rx={3} fill="#5a3a22" opacity={0.7} />
      {/* parte de abajo */}
      <path d="M70,200 L88,160 H232 L250,200" fill="#9e0b22" stroke="#2b1a12" strokeWidth={3} />
      {[112, 142, 178, 208].map((x) => <circle key={x} cx={x} cy={182} r={5} fill="#2b1a12" />)}
    </motion.svg>
  );
}

function Hearts() {
  const bits = useMemo(() => Array.from({ length: 14 }, (_, i) => ({ l: 8 + ((i * 53) % 84), d: (i % 7) * 0.18, s: 16 + ((i * 7) % 14) })), []);
  return (
    <div className="hearts" aria-hidden="true">
      {bits.map((b, i) => <i key={i} style={{ left: `${b.l}%`, animationDelay: `${b.d}s`, fontSize: b.s }}>❤</i>)}
    </div>
  );
}

// Reverso de los días de nota de voz.
export function VoiceDay({ view }: { view: DayView }) {
  const c = view.content ?? {};
  const info = view.audio;
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(info?.duration ?? 0);
  const [ended, setEnded] = useState(0);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Progreso fluido mientras suena.
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const loop = () => {
      const a = ref.current;
      if (a) setT(a.currentTime);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  if (!info) {
    return (
      <div className="letter">
        <h2>{c.title ? String(c.title) : "Una nota de voz para ti"}</h2>
        <p className="pending">Tu nota de voz se está grabando… vuelve en un ratito.</p>
      </div>
    );
  }

  const total = dur || info.duration || 0;
  const progress = total ? Math.min(1, t / total) : 0;
  // 40 barras caben bien en un celular; se agrupan las 72 guardadas tomando el máximo de cada grupo.
  const BARS = 40;
  const peaks = info.peaks.length
    ? Array.from({ length: BARS }, (_, k) => {
        const from = Math.floor((k * info.peaks.length) / BARS);
        const to = Math.max(from + 1, Math.floor(((k + 1) * info.peaks.length) / BARS));
        return Math.max(...info.peaks.slice(from, to));
      })
    : Array.from({ length: BARS }, (_, k) => 0.35 + 0.3 * Math.abs(Math.sin(k * 0.7)));

  async function toggle() {
    const a = ref.current;
    if (!a) return;
    setErr(null);
    if (a.paused) {
      setLoading(true);
      try { await a.play(); } catch { setErr("No pude reproducirlo. Sube el volumen y vuelve a tocar ▶."); }
      setLoading(false);
    } else a.pause();
  }

  function seek(frac: number) {
    const a = ref.current;
    if (!a || !total) return;
    a.currentTime = Math.max(0, Math.min(total - 0.05, frac * total));
    setT(a.currentTime);
  }

  return (
    <div className="letter voice">
      <h2>{c.title ? String(c.title) : "Una nota de voz para ti"}</h2>
      <Cassette progress={progress} playing={playing} label={c.label ? String(c.label) : "Para Shari ♥"} />
      <audio
        ref={ref}
        src={`/api/days/${view.day}/audio?v=${info.v}`}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setT(total); setEnded((n) => n + 1); }}
        onLoadedMetadata={(e) => { const d = e.currentTarget.duration; if (Number.isFinite(d) && d > 0) setDur(d); }}
        onError={() => setErr("No pude cargar el audio. Revisa tu conexión y vuelve a intentarlo.")}
      />
      <div className="voice-player">
        <motion.button className={`voice-play ${playing ? "on" : ""}`} onClick={toggle} whileTap={{ scale: 0.92 }} aria-label={playing ? "Pausar" : "Reproducir"}>
          {loading ? <span className="voice-spin" /> : playing ? (
            <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></svg>
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>
          )}
        </motion.button>
        <div className="voice-wave-wrap">
          <div
            className="voice-wave"
            role="slider"
            aria-label="Posición del audio"
            aria-valuemin={0}
            aria-valuemax={Math.round(total)}
            aria-valuenow={Math.round(t)}
            tabIndex={0}
            onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); seek((e.clientX - r.left) / r.width); }}
            onKeyDown={(e) => { if (e.key === "ArrowRight") seek((t + 5) / total); if (e.key === "ArrowLeft") seek((t - 5) / total); }}
          >
            {peaks.map((p, k) => {
              const done = (k + 0.5) / peaks.length <= progress;
              return <i key={k} className={done ? "done" : ""} style={{ height: `${18 + p * 82}%`, animationDelay: `${(k % 6) * 0.08}s` }} data-live={playing && done ? "" : undefined} />;
            })}
          </div>
          <div className="voice-times"><span>{fmt(t)}</span><span>{fmt(Math.round(total))}</span></div>
        </div>
      </div>
      {err && <p className="builder-msg">{err}</p>}
      {ended > 0 && <Hearts key={ended} />}
      {ended > 0 && <p className="pending" style={{ textAlign: "center" }}>¿Otra vez? Toca ▶ 💛</p>}
      <Paragraphs text={c.note ? String(c.note) : undefined} />
      {c.signature && <div className="sign"><span className="script">{String(c.signature)}</span></div>}
    </div>
  );
}
