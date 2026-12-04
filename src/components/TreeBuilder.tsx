"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import Tree2D from "./two/Tree2D";
import { Holly } from "./Decor";
import {
  AMBIENTS, EXTRAS, FINISHES, LIGHTS, PALETTES, RIBBONS, TOPPERS,
  type Extra, type TreeConfig,
} from "@/lib/tree";

const TreeStage = dynamic(() => import("./three/TreeStage"), { ssr: false, loading: () => <p className="builder-loading">Preparando el árbol…</p> });

type Step = { title: string; hint?: string; body: (c: TreeConfig, set: (p: Partial<TreeConfig>) => void) => React.ReactNode };

function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className={`opt ${on ? "on" : ""}`} aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  );
}

const Swatches = ({ colors }: { colors: string[] }) => (
  <span className="swatches" aria-hidden="true">
    {colors.slice(0, 5).map((c, i) => <i key={i} style={{ background: c }} />)}
  </span>
);

const STEPS: Step[] = [
  {
    title: "¿Cómo quieres nuestro árbol?",
    hint: "Así se verá todo tu calendario a partir de hoy. Podrás cambiarlo después en «Personalizar».",
    body: (c, set) => (
      <div className="opts two">
        <Choice on={c.mode === "2d"} onClick={() => set({ mode: "2d" })}><b>Ilustración 2D</b><small>Como un dibujo de cuento</small></Choice>
        <Choice on={c.mode === "3d"} onClick={() => set({ mode: "3d" })}><b>Árbol 3D</b><small>Lo giras con el dedo</small></Choice>
      </div>
    ),
  },
  {
    title: "Las bolas",
    body: (c, set) => (
      <div className="opts">
        {(Object.keys(PALETTES) as TreeConfig["palette"][]).map((k) => (
          <Choice key={k} on={c.palette === k} onClick={() => set({ palette: k })}>
            <Swatches colors={PALETTES[k].colors} />
            {PALETTES[k].label}
          </Choice>
        ))}
      </div>
    ),
  },
  {
    title: "¿Brillantes o mate?",
    body: (c, set) => (
      <div className="opts">
        {(Object.keys(FINISHES) as TreeConfig["finish"][]).map((k) => (
          <Choice key={k} on={c.finish === k} onClick={() => set({ finish: k })}>{FINISHES[k]}</Choice>
        ))}
      </div>
    ),
  },
  {
    title: "Las luces",
    body: (c, set) => (
      <div className="opts">
        {(Object.keys(LIGHTS) as TreeConfig["lights"][]).map((k) => (
          <Choice key={k} on={c.lights === k} onClick={() => set({ lights: k })}>
            {LIGHTS[k].colors.length > 0 && <Swatches colors={LIGHTS[k].colors} />}
            {LIGHTS[k].label}
          </Choice>
        ))}
      </div>
    ),
  },
  {
    title: "Color de la cinta",
    hint: "Para la guirnalda y los lazos.",
    body: (c, set) => (
      <div className="opts">
        {(Object.keys(RIBBONS) as TreeConfig["ribbon"][]).map((k) => (
          <Choice key={k} on={c.ribbon === k} onClick={() => set({ ribbon: k, extras: c.extras.includes("guirnalda") ? c.extras : [...c.extras, "guirnalda"] })}>
            <Swatches colors={[RIBBONS[k].color]} />
            {RIBBONS[k].label}
          </Choice>
        ))}
      </div>
    ),
  },
  {
    title: "La punta del árbol",
    body: (c, set) => (
      <div className="opts">
        {(Object.keys(TOPPERS) as TreeConfig["topper"][]).map((k) => (
          <Choice key={k} on={c.topper === k} onClick={() => set({ topper: k })}>{TOPPERS[k]}</Choice>
        ))}
      </div>
    ),
  },
  {
    title: "Adornos extra",
    hint: "Puedes elegir varios (o ninguno).",
    body: (c, set) => (
      <div className="opts">
        {(Object.keys(EXTRAS) as Extra[]).map((k) => {
          const on = c.extras.includes(k);
          return (
            <Choice key={k} on={on} onClick={() => set({ extras: on ? c.extras.filter((e) => e !== k) : [...c.extras, k] })}>
              {on ? "✓ " : ""}{EXTRAS[k]}
            </Choice>
          );
        })}
      </div>
    ),
  },
  {
    title: "El estilo del dibujo",
    body: (c, set) => (
      <div className="opts two">
        <Choice on={c.ink} onClick={() => set({ ink: true })}><b>Con contorno</b><small>Líneas como de dibujo animado</small></Choice>
        <Choice on={!c.ink} onClick={() => set({ ink: false })}><b>Sin contorno</b><small>Más suave, de cuento</small></Choice>
      </div>
    ),
  },
  {
    title: "¿Dónde ponemos el árbol?",
    body: (c, set) => (
      <div className="opts">
        {(Object.keys(AMBIENTS) as TreeConfig["ambient"][]).map((k) => (
          <Choice key={k} on={c.ambient === k} onClick={() => set({ ambient: k })}>{AMBIENTS[k]}</Choice>
        ))}
      </div>
    ),
  },
];

export default function TreeBuilder({ initial, photos, isAdmin }: { initial: TreeConfig; photos: string[]; isAdmin: boolean }) {
  const [cfg, setCfg] = useState(initial);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const set = (p: Partial<TreeConfig>) => setCfg((c) => ({ ...c, ...p }));
  const last = step === STEPS.length - 1;
  const s = STEPS[step];

  async function finish() {
    setSaving(true);
    setMsg(null);
    const res = await fetch("/api/tree", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cfg) });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setMsg(data.error || "No se pudo guardar. Inténtalo otra vez.");
    if (data.preview) return setMsg("Vista previa de admin: esto no se guarda. Shari lo verá así cuando lo arme ella.");
    setDone(true);
    window.setTimeout(() => (window.location.href = "/"), 2600);
  }

  return (
    <div className={`builder amb-${cfg.ambient}`}>
      <div className="builder-preview">
        <Holly className="builder-holly l" />
        <Holly className="builder-holly r" flip />
        {cfg.mode === "3d" ? (
          <TreeStage config={cfg} photos={photos} ink={cfg.ink} transparent />
        ) : (
          <Tree2D className="builder-tree2d" config={cfg} photos={photos} ink={cfg.ink} />
        )}
      </div>

      <div className="builder-panel">
        <h1 className="script">Arma nuestro árbol</h1>
        <div className="dots" aria-label={`Paso ${step + 1} de ${STEPS.length}`}>
          {STEPS.map((_, i) => (
            <button key={i} className={i === step ? "on" : i < step ? "past" : ""} onClick={() => setStep(i)} aria-label={`Ir al paso ${i + 1}`} />
          ))}
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} transition={{ duration: 0.22 }}>
            <h2>{s.title}</h2>
            {s.hint && <p className="hint">{s.hint}</p>}
            {s.body(cfg, set)}
          </motion.div>
        </AnimatePresence>
        {msg && <p className="builder-msg">{msg}</p>}
        <div className="builder-nav">
          <button className="alt" onClick={() => setStep((v) => Math.max(0, v - 1))} disabled={step === 0}>Atrás</button>
          {last ? (
            <button onClick={finish} disabled={saving}>{saving ? "Guardando…" : "¡Listo!"}</button>
          ) : (
            <button onClick={() => setStep((v) => v + 1)}>Siguiente</button>
          )}
        </div>
        <a className="builder-back" href="/">Volver al calendario</a>
        {isAdmin && <p className="hint">Estás como admin: puedes probarlo, pero no se guarda.</p>}
      </div>

      <AnimatePresence>
        {done && (
          <motion.div className="builder-done" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <motion.div initial={{ scale: 0.8, y: 20 }} animate={{ scale: 1, y: 0 }} transition={{ type: "spring", stiffness: 140, damping: 14 }}>
              <p className="script">¡Nuestro árbol está listo!</p>
              <p>Ahora tus regalos te esperan debajo. Búscalos…</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
