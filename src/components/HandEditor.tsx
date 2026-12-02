"use client";
import { useState } from "react";
import { AnimatePresence } from "motion/react";
import OpenModal from "./OpenModal";
import { HAND_PRESETS, type HandConfig } from "@/lib/hand";
import type { DayView } from "@/lib/calendar";

// Panel para elegir la mano de la animación: prediseñadas o una foto propia (p. ej. la mano de Shari).
export default function HandEditor({ initial, sample, year }: { initial: HandConfig; sample: DayView; year: number }) {
  const [hand, setHand] = useState<HandConfig>(initial);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [flip, setFlip] = useState(false);
  const [testing, setTesting] = useState(false);

  // Vista de control: una tarjeta gris con la mano colocada igual que en la animación.
  const CARD_W = 200, CARD_H = 250;
  const hH = CARD_H * hand.h, hW = hH * hand.aspect;

  async function upload(file: File) {
    setBusy(true);
    setMsg("Quitando el fondo…");
    const fd = new FormData();
    fd.append("file", file);
    fd.append("flip", flip ? "1" : "0");
    const res = await fetch("/api/admin/hand", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg(data.error || "Error al subir");
    setHand({ src: data.src, aspect: data.aspect, gx: 0.15, gy: 0.3, h: 1 });
    setMsg("Lista. Ahora toca sobre la mano el punto donde agarra la foto y pulsa Guardar.");
  }

  async function save() {
    setBusy(true);
    const res = await fetch("/api/admin/hand", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(hand) });
    setBusy(false);
    setMsg(res.ok ? "Mano guardada ✓" : "No se pudo guardar");
  }

  return (
    <section className="hand-editor">
      <h2>Mano de la animación</h2>
      <p className="lead">Toca sobre la mano el punto que debe quedar en el borde de la foto (marcado con un círculo).</p>
      <div className="hand-grid">
        <div className="hand-preview" style={{ width: CARD_W + hW, height: Math.max(CARD_H, hH) + 20 }}>
          <div className="hand-card" style={{ width: CARD_W, height: CARD_H, top: 10 }} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={hand.src}
            alt="Mano"
            draggable={false}
            style={{ position: "absolute", width: hW, height: hH, left: CARD_W - hand.gx * hW, top: 10 + CARD_H / 2 - hand.gy * hH, cursor: "crosshair" }}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const gx = (e.clientX - r.left) / r.width, gy = (e.clientY - r.top) / r.height;
              setHand({ ...hand, gx: Math.round(gx * 1000) / 1000, gy: Math.round(gy * 1000) / 1000 });
            }}
          />
          <span className="grip-dot" style={{ left: CARD_W - 7, top: 10 + CARD_H / 2 - 7 }} />
        </div>
        <div className="form">
          <div className="actions">
            {Object.entries(HAND_PRESETS).map(([k, p]) => (
              <button key={k} type="button" className={`chip ${hand.src === p.src ? "on" : ""}`} onClick={() => setHand({ src: p.src, gx: p.gx, gy: p.gy, h: p.h, aspect: p.aspect })}>
                {p.label}
              </button>
            ))}
          </div>
          <label>
            Tamaño de la mano ({Math.round(hand.h * 100)}% del alto de la foto)
            <input type="range" min={0.5} max={1.6} step={0.01} value={hand.h} onChange={(e) => setHand({ ...hand, h: Number(e.target.value) })} />
          </label>
          <label>
            Subir foto de una mano (fondo blanco o gris liso; la mano entrando desde abajo a la derecha)
            <input type="file" accept="image/*" disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          </label>
          <label className="check">
            <input type="checkbox" checked={flip} onChange={(e) => setFlip(e.target.checked)} />
            Espejar la foto (si la mano entra desde la izquierda)
          </label>
          <div className="actions">
            <button className="btn" onClick={save} disabled={busy}>Guardar mano</button>
            <button className="btn light" onClick={() => setTesting(true)}>Probar animación</button>
            {msg && <span>{msg}</span>}
          </div>
        </div>
      </div>
      <AnimatePresence>
        {testing && <OpenModal key="hand-test" hand={hand} view={sample} origin={null} firstOpen year={year} onClose={() => setTesting(false)} />}
      </AnimatePresence>
    </section>
  );
}
