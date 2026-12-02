"use client";
import dynamic from "next/dynamic";
import { useState } from "react";
import { DEFAULT_TREE, EXTRAS, FINISHES, LIGHTS, MODES, PALETTES, TOPPERS, type Extra, type TreeConfig } from "@/lib/tree";
import Tree2D from "./two/Tree2D";

const TreeStage = dynamic(() => import("./three/TreeStage"), { ssr: false, loading: () => <p>Cargando árbol…</p> });

function Group<T extends string>({ label, options, value, onChange }: { label: string; options: Record<T, string>; value: T; onChange: (v: T) => void }) {
  return (
    <fieldset className="lab-group">
      <legend>{label}</legend>
      {(Object.keys(options) as T[]).map((k) => (
        <button key={k} type="button" className={`chip ${value === k ? "on" : ""}`} aria-pressed={value === k} onClick={() => onChange(k)}>
          {options[k]}
        </button>
      ))}
    </fieldset>
  );
}

// Laboratorio del árbol (solo admin): para validar el diseño antes del día 4.
export default function TreeLab({ photos }: { photos: string[] }) {
  const [cfg, setCfg] = useState<TreeConfig>(DEFAULT_TREE);
  const [ink, setInk] = useState(true);
  const pal = Object.fromEntries(Object.entries(PALETTES).map(([k, v]) => [k, v.label])) as Record<TreeConfig["palette"], string>;
  const lig = Object.fromEntries(Object.entries(LIGHTS).map(([k, v]) => [k, v.label])) as Record<TreeConfig["lights"], string>;
  const toggle = (e: Extra) =>
    setCfg((c) => ({ ...c, extras: c.extras.includes(e) ? c.extras.filter((x) => x !== e) : [...c.extras, e] }));
  return (
    <div className="lab">
      <div className="lab-stage" data-ready="1">
        {cfg.mode === "3d" ? <TreeStage config={cfg} photos={photos} ink={ink} /> : <Tree2D className="tree2d" config={cfg} photos={photos} ink={ink} />}
      </div>
      <div className="lab-panel">
        <Group label="Modelo" options={MODES} value={cfg.mode} onChange={(mode) => setCfg({ ...cfg, mode })} />
        <fieldset className="lab-group">
          <legend>Estilo de dibujo</legend>
          <button type="button" className={`chip ${ink ? "on" : ""}`} aria-pressed={ink} onClick={() => setInk(true)}>Dibujo animado (con contorno)</button>
          <button type="button" className={`chip ${!ink ? "on" : ""}`} aria-pressed={!ink} onClick={() => setInk(false)}>Ilustración suave (sin contorno)</button>
        </fieldset>
        <Group label="Bolas" options={pal} value={cfg.palette} onChange={(palette) => setCfg({ ...cfg, palette })} />
        <Group label="Acabado" options={FINISHES} value={cfg.finish} onChange={(finish) => setCfg({ ...cfg, finish })} />
        <Group label="Luces" options={lig} value={cfg.lights} onChange={(lights) => setCfg({ ...cfg, lights })} />
        <Group label="Punta del árbol" options={TOPPERS} value={cfg.topper} onChange={(topper) => setCfg({ ...cfg, topper })} />
        <fieldset className="lab-group">
          <legend>Extras</legend>
          {(Object.keys(EXTRAS) as Extra[]).map((e) => (
            <button key={e} type="button" className={`chip ${cfg.extras.includes(e) ? "on" : ""}`} aria-pressed={cfg.extras.includes(e)} onClick={() => toggle(e)}>
              {EXTRAS[e]}
            </button>
          ))}
        </fieldset>
      </div>
    </div>
  );
}
