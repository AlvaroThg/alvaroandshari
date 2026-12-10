"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { DayView } from "@/lib/calendar";
import { Confetti } from "./Activities";

const REVEAL_AT = 0.55; // fracción raspada para destaparlo solo
const BRUSH = 24; // radio del «dedo» en px

function Paragraphs({ text }: { text?: string }) {
  if (!text) return null;
  return <>{text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p.trim()}</p>)}</>;
}

// Capa dorada que se raspa (canvas encima del premio).
function paintFoil(cv: HTMLCanvasElement) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = cv.clientWidth, h = cv.clientHeight;
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  const g = cv.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.globalCompositeOperation = "source-over";
  const grad = g.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, "#b8862b");
  grad.addColorStop(0.25, "#f3d27a");
  grad.addColorStop(0.5, "#c99a35");
  grad.addColorStop(0.75, "#f7dc8c");
  grad.addColorStop(1, "#a97a22");
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  // textura: rayitas diagonales y brillos
  g.globalAlpha = 0.12;
  g.strokeStyle = "#fff";
  for (let x = -h; x < w; x += 7) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.stroke(); }
  g.globalAlpha = 1;
  for (let k = 0; k < 40; k++) {
    const x = (k * 97) % w, y = (k * 53) % h, r = 1 + (k % 3);
    g.fillStyle = k % 2 ? "rgba(255,255,255,.75)" : "rgba(255,240,200,.6)";
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // texto
  g.fillStyle = "rgba(90,55,5,.85)";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `700 ${Math.round(Math.min(34, w / 9))}px Georgia, serif`;
  g.fillText("¡Rasca aquí!", w / 2, h / 2 - 10);
  g.font = `600 ${Math.round(Math.min(16, w / 20))}px system-ui, sans-serif`;
  g.fillText("con el dedo ✨", w / 2, h / 2 + 22);
}

// Sonido de raspar: ruido filtrado cuyo volumen sigue a la velocidad del dedo.
function useScratchSound() {
  const ref = useRef<{ ctx: AudioContext; gain: GainNode } | null>(null);
  const start = useCallback(() => {
    if (ref.current) return;
    try {
      const ctx = new AudioContext();
      const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 3200;
      bp.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(bp).connect(gain).connect(ctx.destination);
      src.start();
      ref.current = { ctx, gain };
    } catch { /* sin sonido */ }
  }, []);
  const level = useCallback((v: number) => {
    const r = ref.current;
    if (r) r.gain.gain.setTargetAtTime(Math.min(0.12, v), r.ctx.currentTime, 0.03);
  }, []);
  useEffect(() => () => { ref.current?.ctx.close(); }, []);
  return { start, level };
}

// Reverso de los días de rasca y gana.
export function ScratchDay({ view }: { view: DayView }) {
  const c = view.content ?? {};
  const prize = typeof c.prize === "string" ? c.prize.trim() : "";
  const key = `aas-scratch-${view.day}`;
  const cv = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number; t: number } | null>(null);
  const moves = useRef(0);
  const [revealed, setRevealed] = useState(false);
  const [party, setParty] = useState(0);
  const [progress, setProgress] = useState(0);
  const sound = useScratchSound();

  useEffect(() => {
    if (localStorage.getItem(key) === "1") setRevealed(true);
  }, [key]);

  const reset = useCallback(() => {
    if (cv.current) paintFoil(cv.current);
    setProgress(0);
  }, []);

  useEffect(() => {
    if (revealed || !cv.current) return;
    reset();
    const ro = new ResizeObserver(() => reset());
    ro.observe(cv.current);
    return () => ro.disconnect();
  }, [revealed, reset]);

  const reveal = useCallback(() => {
    setRevealed(true);
    setParty((p) => p + 1);
    sound.level(0);
    localStorage.setItem(key, "1");
    navigator.vibrate?.(60);
  }, [key, sound]);

  // Mide cuánto se ha raspado (muestra cada 6 px).
  const measure = useCallback(() => {
    const el = cv.current;
    if (!el) return;
    const g = el.getContext("2d")!;
    const { data } = g.getImageData(0, 0, el.width, el.height);
    let clear = 0, total = 0;
    const step = 6 * 4 * Math.max(1, Math.round(el.width / el.clientWidth));
    for (let i = 3; i < data.length; i += step) { total++; if (data[i] < 40) clear++; }
    const f = total ? clear / total : 0;
    setProgress(f);
    if (f >= REVEAL_AT) reveal();
  }, [reveal]);

  function scratchTo(x: number, y: number) {
    const el = cv.current;
    if (!el) return;
    const g = el.getContext("2d")!;
    g.globalCompositeOperation = "destination-out";
    g.lineCap = "round";
    g.lineJoin = "round";
    g.lineWidth = BRUSH * 2;
    const p = last.current;
    g.beginPath();
    if (p) { g.moveTo(p.x, p.y); g.lineTo(x, y); g.stroke(); }
    else { g.arc(x, y, BRUSH, 0, Math.PI * 2); g.fill(); }
    const now = performance.now();
    if (p) {
      const v = Math.hypot(x - p.x, y - p.y) / Math.max(1, now - p.t);
      sound.level(v * 0.08);
    }
    last.current = { x, y, t: now };
    if (++moves.current % 8 === 0) measure();
  }

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };

  if (!prize) {
    return (
      <div className="letter">
        <h2>Rasca y gana</h2>
        <p className="pending">Tu tarjeta se está imprimiendo… vuelve en un ratito.</p>
      </div>
    );
  }

  return (
    <div className="letter scratch">
      {party > 0 && <Confetti key={party} />}
      <h2>{c.title ? String(c.title) : "Rasca y gana"}</h2>
      {!revealed && <p>{c.intro ? String(c.intro) : "Hoy te toca un premio escondido. Ráscalo con el dedo y descubre qué ganaste."}</p>}

      <div className={`scratch-card ${revealed ? "open" : ""}`}>
        <div className="scratch-ticket-top" aria-hidden="true">
          <span>★ Lotería del amor</span>
          <span>N.º {view.day}</span>
        </div>
        <div className="scratch-zone">
          <motion.div className="scratch-prize" initial={false} animate={revealed ? { scale: [0.94, 1.04, 1] } : { scale: 1 }} transition={{ duration: 0.6 }}>
            <span className="scratch-k">🎁 ¡Ganaste!</span>
            <span className="scratch-v">{prize}</span>
          </motion.div>
          <AnimatePresence>
            {!revealed && (
              <motion.canvas
                key="foil"
                ref={cv}
                className="scratch-foil"
                exit={{ opacity: 0, scale: 1.06, filter: "blur(4px)" }}
                transition={{ duration: 0.6 }}
                aria-label="Capa para raspar. También puedes usar el botón Destapar."
                onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); sound.start(); last.current = null; const [x, y] = pos(e); scratchTo(x, y); }}
                onPointerMove={(e) => { if (e.buttons || e.pointerType === "touch") { const [x, y] = pos(e); scratchTo(x, y); } }}
                onPointerUp={() => { last.current = null; sound.level(0); measure(); }}
                onPointerCancel={() => { last.current = null; sound.level(0); }}
              />
            )}
          </AnimatePresence>
        </div>
        {!revealed && (
          <div className="scratch-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (progress / REVEAL_AT) * 100)}%` }} /></div>
        )}
      </div>

      {!revealed ? (
        <p style={{ textAlign: "center", marginTop: 8 }}>
          <button className="btn-alt scratch-skip" onClick={reveal}>Destapar de golpe</button>
        </p>
      ) : (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
          <Paragraphs text={c.detail ? String(c.detail) : undefined} />
          {c.signature && <div className="sign"><span className="script">{String(c.signature)}</span></div>}
          <p style={{ textAlign: "center" }}>
            <button className="btn-alt" onClick={() => { localStorage.removeItem(key); setRevealed(false); }}>Rascar otra vez</button>
          </p>
        </motion.div>
      )}
    </div>
  );
}
