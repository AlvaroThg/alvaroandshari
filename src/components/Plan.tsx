"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { DayView } from "@/lib/calendar";
import { cleanCategories, type PlanPick } from "@/lib/responses";
import { Confetti } from "./Confetti";

type Saved = { data: PlanPick[]; createdAt: string; updatedAt: string };
type Pick = { value: string; custom: boolean } | null;

function Paragraphs({ text }: { text?: string }) {
  if (!text) return null;
  return <>{text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p.trim()}</p>)}</>;
}

const ICONS: [RegExp, string][] = [
  [/lugar|d[oó]nde|sitio/i, "📍"],
  [/comida|comer|cena|almuerzo|desayuno/i, "🍽️"],
  [/postre|dulce/i, "🍰"],
  [/bebida|tomar/i, "🥤"],
  [/actividad|hacer|plan/i, "✨"],
  [/hora|cu[aá]ndo|momento/i, "🕖"],
  [/ropa|vestir|outfit/i, "👗"],
  [/m[uú]sica|canci[oó]n/i, "🎶"],
];
const iconFor = (name: string) => ICONS.find(([re]) => re.test(name))?.[1] ?? "💝";

function Invitation({ items, stamp }: { items: { name: string; value: string }[]; stamp: boolean }) {
  return (
    <motion.div className="plan-card" initial={{ rotateX: 70, opacity: 0, y: 20 }} animate={{ rotateX: 0, opacity: 1, y: 0 }} transition={{ type: "spring", stiffness: 160, damping: 18 }}>
      <div className="plan-card-k">Invitación para una cita</div>
      <div className="plan-card-t">Shari &amp; Alvaro</div>
      <ul>
        {items.map((it, n) => (
          <motion.li key={n} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + n * 0.08 }}>
            <span className="plan-ico" aria-hidden="true">{iconFor(it.name)}</span>
            <span className="plan-name">{it.name}</span>
            <span className="plan-val">{it.value}</span>
          </motion.li>
        ))}
      </ul>
      <AnimatePresence>
        {stamp && (
          <motion.div className="plan-stamp" initial={{ scale: 2.6, opacity: 0, rotate: -30 }} animate={{ scale: 1, opacity: 1, rotate: -12 }} transition={{ type: "spring", stiffness: 380, damping: 16, delay: 0.2 }}>
            ¡Confirmado!
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// Reverso de «Tú eliges el plan»: ella arma la cita paso a paso y se la manda a Alvaro.
export function PlanDay({ view }: { view: DayView }) {
  const c = view.content ?? {};
  const cats = cleanCategories(c.categories);
  const key = `aas-plan-${view.day}`;
  const [phase, setPhase] = useState<"loading" | "intro" | "steps" | "review" | "done">("loading");
  const [step, setStep] = useState(0);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [other, setOther] = useState("");
  const [saved, setSaved] = useState<Saved | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const [party, setParty] = useState(0);
  const advancing = useRef(false);

  useEffect(() => {
    fetch(`/api/days/${view.day}/response`).then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (d?.response) {
        setSaved(d.response);
        setPhase("done");
        return;
      }
      try {
        const p = JSON.parse(localStorage.getItem(key) ?? "null");
        if (Array.isArray(p) && p.length === cats.length && p.some(Boolean)) {
          setPicks(p);
          const firstEmpty = p.findIndex((x) => !x);
          setStep(firstEmpty < 0 ? 0 : firstEmpty);
          setPhase(firstEmpty < 0 ? "review" : "steps");
          return;
        }
      } catch { /* nada */ }
      setPicks(cats.map(() => null));
      setPhase("intro");
    }).catch(() => { setPicks(cats.map(() => null)); setPhase("intro"); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.day]);

  useEffect(() => {
    if (phase === "steps" || phase === "review") {
      try { localStorage.setItem(key, JSON.stringify(picks)); } catch { /* sin espacio */ }
    }
  }, [picks, phase, key]);

  // Al entrar a un paso, si había escrito algo propio, vuelve a aparecer en el campo.
  useEffect(() => {
    const p = picks[step];
    setOther(p?.custom ? p.value : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  function setPick(p: Pick, advance: boolean) {
    const next = [...picks];
    next[step] = p;
    setPicks(next);
    if (navigator.vibrate) navigator.vibrate(12);
    // Un toque rápido doble no debe saltarse un paso.
    if (advance && !advancing.current) {
      advancing.current = true;
      setTimeout(() => { advancing.current = false; goNext(next); }, 380);
    }
  }

  function goNext(cur = picks) {
    if (!cur[step]) return;
    if (step + 1 < cats.length) setStep(step + 1);
    else setPhase("review");
  }

  async function send() {
    setBusy(true);
    setMsg(null);
    const res = await fetch(`/api/days/${view.day}/response`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ picks }) }).catch(() => null);
    const d = res ? await res.json().catch(() => ({})) : {};
    setBusy(false);
    if (!res?.ok) return setMsg(d.error || "No se pudo enviar. Revisa tu conexión: tu plan sigue guardado aquí.");
    setPreview(!!d.preview);
    setSaved(d.response);
    if (!d.preview) localStorage.removeItem(key);
    setPhase("done");
    setParty((n) => n + 1);
    if (navigator.vibrate) navigator.vibrate([30, 60, 30]);
  }

  function edit() {
    // Retoma lo que ya había elegido.
    if (saved) setPicks(cats.map((cat) => {
      const s = saved.data.find((x) => x.name === cat.name);
      return s ? { value: s.value, custom: s.custom || !cat.options.includes(s.value) } : null;
    }));
    setStep(0);
    setPhase("review");
  }

  const title = c.title ? String(c.title) : "Tú eliges el plan";

  if (!cats.length) {
    return (
      <div className="letter">
        <h2>{title}</h2>
        <p className="pending">Las opciones todavía se están preparando… vuelve en un ratito.</p>
      </div>
    );
  }

  if (phase === "loading") return <div className="letter"><h2>{title}</h2><p className="pending">Cargando…</p></div>;

  if (phase === "done" && saved) {
    return (
      <div className="letter plan">
        {party > 0 && <Confetti key={party} />}
        <h2>{title}</h2>
        <Invitation items={saved.data} stamp />
        <Paragraphs text={c.note ? String(c.note) : "Recibido. Yo me encargo del resto 😌"} />
        {c.signature && <div className="sign"><span className="script">{String(c.signature)}</span></div>}
        {preview && <p className="pill warn" style={{ justifySelf: "start" }}>Vista previa: no se guardó nada</p>}
        <p style={{ textAlign: "center" }}>
          <button className="btn-alt" onClick={edit}>Cambiar algo del plan</button>
        </p>
      </div>
    );
  }

  if (phase === "intro") {
    return (
      <div className="letter plan">
        <h2>{title}</h2>
        <Paragraphs text={c.intro ? String(c.intro) : "Hoy mandas tú: arma nuestra próxima cita a tu gusto. Elige una opción en cada paso (o escribe la tuya) y cuando esté lista, mándamela."} />
        <p style={{ textAlign: "center" }}>
          <button className="btn" onClick={() => { setStep(0); setPhase("steps"); }}>Armar la cita 💌</button>
        </p>
      </div>
    );
  }

  if (phase === "review") {
    const ready = picks.every(Boolean);
    return (
      <div className="letter plan">
        <h2>{title}</h2>
        <p>Así quedó tu plan. Toca cualquier línea para cambiarla.</p>
        <ul className="plan-review">
          {cats.map((cat, n) => (
            <li key={n}>
              <button onClick={() => { setStep(n); setPhase("steps"); }}>
                <span className="plan-ico" aria-hidden="true">{iconFor(cat.name)}</span>
                <span className="plan-name">{cat.name}</span>
                <span className="plan-val">{picks[n]?.value ?? "— elegir —"}</span>
                <span aria-hidden="true">✏️</span>
              </button>
            </li>
          ))}
        </ul>
        <p style={{ textAlign: "center" }}>
          <button className="btn" onClick={send} disabled={!ready || busy}>{busy ? "Enviando…" : saved ? "Enviar los cambios 💌" : "Enviar a Alvaro 💌"}</button>
        </p>
        {msg && <p className="pending">{msg}</p>}
      </div>
    );
  }

  // Pasos
  const cat = cats[step];
  const cur = picks[step];
  return (
    <div className="letter plan">
      <h2>{title}</h2>
      <div className="plan-progress" aria-label={`Paso ${step + 1} de ${cats.length}`}>
        <i style={{ width: `${((step + (cur ? 1 : 0)) / cats.length) * 100}%` }} />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={step} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.28 }}>
          <p className="plan-step-k">Paso {step + 1} de {cats.length}</p>
          <h3 className="plan-step-t"><span aria-hidden="true">{iconFor(cat.name)}</span> {cat.name}</h3>
          <div className="plan-chips">
            {cat.options.map((o) => (
              <motion.button
                key={o}
                className={`plan-chip ${cur && !cur.custom && cur.value === o ? "on" : ""}`}
                whileTap={{ scale: 0.93 }}
                onClick={() => setPick({ value: o, custom: false }, true)}
              >
                {o}
              </motion.button>
            ))}
          </div>
          <form
            className="plan-other"
            onSubmit={(e) => {
              e.preventDefault();
              const v = other.trim().slice(0, 120);
              if (v) setPick({ value: v, custom: true }, true);
            }}
          >
            <input value={other} maxLength={120} placeholder="✏️ Otra idea…" onChange={(e) => setOther(e.target.value)} aria-label={`Otra opción para ${cat.name}`} />
            <button className="btn-alt" type="submit" disabled={!other.trim()}>Usar</button>
          </form>
        </motion.div>
      </AnimatePresence>
      <div className="plan-nav">
        <button className="btn-alt" onClick={() => (step > 0 ? setStep(step - 1) : setPhase("intro"))}>← Atrás</button>
        <button className="btn-alt" onClick={() => goNext()} disabled={!cur}>{step + 1 < cats.length ? "Siguiente →" : "Ver mi plan →"}</button>
      </div>
    </div>
  );
}
