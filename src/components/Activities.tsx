"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "motion/react";
import { MAX_SCHEDULE_DATE, TICKET_COLORS, formatIsoLong, inRange, isoAdd, type Ticket } from "@/lib/activities";

type Mini = { id: number; title: string; color: "dorado" | "rojo" };
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const short = (t: string) => t.replace(/^d[ií]a de (ir al |ir a |hacer )?/i, "").trim();

// ---------- El vale (ticket) ----------
export function Vale({ t, small = false, hideDate = false, kicker = "Vale por" }: { t: Pick<Ticket, "title" | "color" | "note"> & { draw?: Ticket["draw"]; fixedDate?: string | null }; small?: boolean; hideDate?: boolean; kicker?: string }) {
  const c = TICKET_COLORS[t.color];
  const date = t.draw?.scheduledDate ?? t.fixedDate ?? null;
  return (
    <div className={`vale ${small ? "small" : ""}`} style={{ ["--vbg" as string]: c.bg, ["--vink" as string]: c.ink, ["--vstub" as string]: c.stub }}>
      <div className="vale-main">
        <div className="vale-kicker">
          <span>{kicker}</span>
          <span className="vale-stars" aria-hidden="true">★ ★ ★</span>
        </div>
        <div className="vale-title">{t.title}</div>
        {!small && !hideDate && (
          <div className="vale-date">
            Fecha: <b>{date ? cap(formatIsoLong(date)) : "por agendar"}</b>
          </div>
        )}
        {!small && t.note && <p className="vale-note">{t.note}</p>}
        {!small && date && (
          // Sello que «cae» sobre el vale cuando ya tiene fecha (se repite si la fecha cambia).
          <motion.span
            key={date}
            className="vale-stamp"
            initial={{ scale: 2.6, opacity: 0, rotate: -30 }}
            animate={{ scale: 1, opacity: 0.95, rotate: -4 }}
            transition={{ type: "spring", stiffness: 380, damping: 16, delay: 0.25 }}
          >
            Agendado ✓
          </motion.span>
        )}
      </div>
      <div className="vale-stub">
        <span>
          Alvaro &amp; Shari
          {t.draw && <><br />N.º {String(t.draw.day).padStart(2, "0")}</>}
        </span>
      </div>
      <span className="vale-shine" aria-hidden="true" />
    </div>
  );
}

// ---------- Calendario para agendar ----------
const WEEK = ["L", "M", "M", "J", "V", "S", "D"];
export function DatePicker({ min, marked, onPick, busy }: { min: string; marked: [string, string][]; onPick: (iso: string) => void; busy?: boolean }) {
  const [month, setMonth] = useState(min.slice(0, 7)); // "YYYY-MM"
  const [sel, setSel] = useState<string | null>(null);
  const [warn, setWarn] = useState<{ day: string; n: number } | null>(null); // día de viaje que tocó (para sacudirlo)
  const days = useMemo(() => {
    const first = `${month}-01`;
    const dow = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7; // lunes = 0
    const out: (string | null)[] = Array(dow).fill(null);
    for (let d = first; d.slice(0, 7) === month; d = isoAdd(d, 1)) out.push(d);
    return out;
  }, [month]);
  const shift = (k: number) => {
    const d = new Date(`${month}-15T12:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + k);
    setMonth(d.toISOString().slice(0, 7));
  };
  const label = new Intl.DateTimeFormat("es-BO", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-15T12:00:00Z`));
  return (
    <div className="picker">
      <div className="picker-head">
        <button onClick={() => shift(-1)} disabled={month <= min.slice(0, 7)} aria-label="Mes anterior">‹</button>
        <b>{cap(label)}</b>
        <button onClick={() => shift(1)} disabled={month >= MAX_SCHEDULE_DATE.slice(0, 7)} aria-label="Mes siguiente">›</button>
      </div>
      <div className="picker-grid">
        {WEEK.map((w, i) => <span key={i} className="picker-w">{w}</span>)}
        {days.map((d, i) => {
          if (!d) return <span key={i} />;
          const past = d < min || d > MAX_SCHEDULE_DATE;
          const trip = !past && marked.some(([a, b]) => inRange(d, a, b));
          const shaking = warn?.day === d;
          return (
            <button
              key={shaking ? `${d}-${warn.n}` : d}
              className={`picker-d ${sel === d ? "on" : ""} ${trip ? "trip" : ""} ${shaking ? "shake" : ""}`}
              disabled={past}
              aria-label={trip ? `${Number(d.slice(8))}: estaremos de viaje` : undefined}
              onClick={() => {
                if (trip) { setSel(null); setWarn({ day: d, n: (warn?.n ?? 0) + 1 }); return; }
                setWarn(null);
                setSel(d);
              }}
            >
              {Number(d.slice(8))}
              {trip && <small>viaje</small>}
            </button>
          );
        })}
      </div>
      {marked.length > 0 && <p className="picker-legend">Los días marcados con «viaje» estaremos en Santa Cruz.</p>}
      <AnimatePresence mode="wait">
        {warn && (
          <motion.p key={warn.n} className="picker-warn" role="alert" initial={{ opacity: 0, y: -6, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}>
            ✈️ Ese día no se puede: estaremos de viaje. Elige otro día.
          </motion.p>
        )}
      </AnimatePresence>
      <motion.button key={sel ?? "none"} className="btn-tree" disabled={!sel || busy} onClick={() => sel && onPick(sel)} initial={sel ? { scale: 0.92 } : false} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 14 }}>
        {sel ? `Agendar para el ${formatIsoLong(sel)}` : "Elige un día"}
      </motion.button>
    </div>
  );
}

// ---------- Ruleta ----------
// Parte el nombre corto en 1 o 2 renglones para que se lea grande dentro de cada gajo.
function wheelLines(title: string): string[] {
  const words = short(title).split(/\s+/);
  const lines: string[] = [];
  for (const w of words) {
    const last = lines[lines.length - 1];
    if (last && (last + " " + w).length <= 11) lines[lines.length - 1] = `${last} ${w}`;
    else lines.push(w);
  }
  return lines.length > 2 ? [lines[0], lines.slice(1).join(" ")] : lines;
}

// La rueda gira como un bloque HTML (rotación alrededor de su centro, sin depender del origen de
// transformación de SVG). El aro y las luces quedan quietos; la flecha «salta» al pasar cada separador.
function Wheel({ items, target, onDone }: { items: Mini[]; target: number | null; onDone: () => void }) {
  const n = items.length;
  const seg = 360 / n;
  const rot = useMotionValue(0);
  const kick = useTransform(rot, (v) => {
    if (v <= 0) return 0;
    const f = (v % seg) / seg; // 0 = un separador justo bajo la flecha
    return -26 * Math.max(0, 1 - f / 0.32);
  });
  useEffect(() => {
    if (target === null) return;
    const i = items.findIndex((x) => x.id === target);
    const end = 360 * 7 - (i + 0.5) * seg; // el centro del gajo queda bajo la flecha (arriba)
    // Pequeño impulso hacia atrás y luego el giro largo que frena despacio.
    const ctl = animate(rot, [0, -14, end], { duration: 6.2, times: [0, 0.07, 1], ease: ["easeOut", [0.1, 0.75, 0.18, 1]] });
    ctl.then(onDone);
    return () => ctl.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);
  const R = 140;
  const pt = (deg: number, r = R) => [150 + r * Math.sin((deg * Math.PI) / 180), 150 - r * Math.cos((deg * Math.PI) / 180)];
  const fs = n > 8 ? 13 : 15;
  return (
    <motion.div className="wheel-wrap" initial={{ scale: 0.6, opacity: 0, rotate: -20 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 140, damping: 14 }}>
      <svg viewBox="0 0 300 300" className="wheel-layer" aria-hidden="true">
        <circle cx={150} cy={150} r={149} fill="#2b1a12" />
        {Array.from({ length: 24 }, (_, i) => {
          const [x, y] = pt(i * 15, 145);
          return <circle key={i} cx={x} cy={y} r={3.2} fill="#ffe08a" className="wheel-bulb" style={{ animationDelay: `${(i % 3) * 0.25}s` }} />;
        })}
      </svg>
      <motion.div className="wheel-layer wheel-disc" style={{ rotate: rot }}>
        <svg viewBox="0 0 300 300" role="img" aria-label="Ruleta con las citas del frasco">
          {items.map((it, i) => {
            const a0 = i * seg, a1 = (i + 1) * seg;
            const [x0, y0] = pt(a0, 138), [x1, y1] = pt(a1, 138);
            const col = TICKET_COLORS[it.color];
            const fill = it.color === "dorado" ? (i % 2 ? "#ebc65f" : "#e0b13f") : i % 2 ? "#b30e29" : "#c8102e";
            const mid = a0 + seg / 2;
            const [tx, ty] = pt(mid, R * 0.58);
            const lines = wheelLines(it.title);
            const ang = mid > 180 ? mid + 90 : mid - 90; // texto a lo largo del radio, siempre legible
            return (
              <g key={it.id}>
                <path d={`M150,150 L${x0},${y0} A138,138 0 ${seg > 180 ? 1 : 0} 1 ${x1},${y1} Z`} fill={fill} stroke="#fff8ec" strokeWidth={3} />
                <text x={tx} y={ty} fill={col.ink} fontSize={fs} fontWeight={700} textAnchor="middle" transform={`rotate(${ang} ${tx} ${ty})`} style={{ fontFamily: "var(--font-serif)" }}>
                  {lines.map((l, k) => (
                    <tspan key={k} x={tx} dy={k === 0 ? `${0.35 - (lines.length - 1) * 0.55}em` : "1.1em"}>{l}</tspan>
                  ))}
                </text>
              </g>
            );
          })}
          <circle cx={150} cy={150} r={24} fill="#fff8ec" stroke="#2b1a12" strokeWidth={3} />
          <path d="M150,160 C140,152 138,146 143,142 C146,140 149,141 150,144 C151,141 154,140 157,142 C162,146 160,152 150,160Z" fill="#c8102e" />
        </svg>
      </motion.div>
      <motion.div className="wheel-pointer" style={{ x: "-50%", rotate: kick }} aria-hidden="true" />
    </motion.div>
  );
}

export function Confetti() {
  const bits = useMemo(() => Array.from({ length: 36 }, (_, i) => ({ l: (i * 37) % 100, d: (i % 9) * 0.12, c: ["#c8102e", "#e0b13f", "#1f7a4a", "#ffffff"][i % 4], r: (i * 47) % 360 })), []);
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b, i) => <i key={i} style={{ left: `${b.l}%`, animationDelay: `${b.d}s`, background: b.c, transform: `rotate(${b.r}deg)` }} />)}
    </div>
  );
}

type State = { today: string; ticket: Ticket | null; pool: Mini[]; blocked: [string, string][] };

// Reverso de los días de ruleta.
export function RouletteDay({ day }: { day: number }) {
  const [st, setSt] = useState<State | null>(null);
  const [phase, setPhase] = useState<"menu" | "spin" | "pick" | "reveal" | "done">("menu");
  const [target, setTarget] = useState<number | null>(null);
  const [result, setResult] = useState<Ticket | null>(null);
  const [preview, setPreview] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<Mini | null>(null);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/days/${day}/ruleta`);
    if (!res.ok) return setMsg("No pude abrir el frasco. Inténtalo otra vez.");
    const data = (await res.json()) as State;
    setSt(data);
    if (data.ticket) { setResult(data.ticket); setPhase("done"); }
  }, [day]);
  useEffect(() => { load(); }, [load]);

  async function draw(mode: "ruleta" | "elegida", id?: number) {
    setBusy(true);
    setMsg(null);
    const res = await fetch(`/api/days/${day}/ruleta`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode, id }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok || !data.ticket) return setMsg(data.error || "No se pudo. Inténtalo otra vez.");
    setPreview(!!data.preview);
    setResult(data.ticket);
    if (mode === "ruleta") { setPhase("spin"); setTarget(data.ticket.id); }
    else setPhase("reveal");
  }

  async function schedule(date: string) {
    if (!result) return;
    setBusy(true);
    const res = await fetch(`/api/activities/${result.id}/schedule`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date }) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg(data.error || "No se pudo agendar.");
    setResult({ ...result, draw: result.draw ? { ...result.draw, scheduledDate: date } : result.draw });
    setEditing(false);
    setMsg(data.preview ? "Vista previa de admin: no se guarda." : "¡Agendado! Lo verás en tu frasco.");
  }

  if (!st) return <div className="letter"><h2>El frasco de citas</h2><p className="pending">{msg ?? "Abriendo el frasco…"}</p></div>;

  const t = result;
  const needsDate = t && !t.fixedDate && (!t.draw?.scheduledDate || editing);

  return (
    <div className="letter roulette">
      <h2>{phase === "done" || phase === "reveal" ? "¡Nos toca!" : "El frasco de citas"}</h2>

      {phase === "menu" && (
        <>
          <p>Hoy sacamos una cita del frasco. ¿La dejamos a la suerte o la eliges tú?</p>
          <div className="jar-tickets">
            {st.pool.map((p, i) => (
              <motion.div key={p.id} className="vale-float" initial={{ opacity: 0, y: 26, scale: 0.85 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.08 * i, type: "spring", stiffness: 220, damping: 16 }}>
                <Vale t={{ title: p.title, color: p.color, note: null }} small />
              </motion.div>
            ))}
          </div>
          {st.pool.length === 0 ? (
            <p className="pending">El frasco está vacío por ahora.</p>
          ) : (
            <div className="roulette-actions">
              <button className="btn-tree" disabled={busy} onClick={() => draw("ruleta")}>Girar la ruleta</button>
              <button className="btn-alt" disabled={busy} onClick={() => setPhase("pick")}>Elegir yo</button>
            </div>
          )}
        </>
      )}

      {phase === "spin" && (
        <>
          <Wheel items={st.pool} target={target} onDone={() => setPhase("reveal")} />
          <p className="pending" style={{ textAlign: "center" }}>Girando…</p>
        </>
      )}

      {phase === "pick" && (
        <>
          <p>Toca el vale que quieras:</p>
          <div className="jar-tickets pickable">
            {st.pool.map((p, i) => (
              <motion.button key={p.id} className={`vale-btn ${confirm?.id === p.id ? "chosen" : ""}`} onClick={() => setConfirm(p)} aria-label={p.title} initial={{ opacity: 0, rotate: -6, y: 14 }} animate={{ opacity: 1, rotate: 0, y: 0 }} transition={{ delay: 0.05 * i }} whileHover={{ y: -4, scale: 1.03 }} whileTap={{ scale: 0.95 }}>
                <Vale t={{ title: p.title, color: p.color, note: null }} small />
              </motion.button>
            ))}
          </div>
          <button className="btn-alt" onClick={() => setPhase("menu")}>Volver</button>
          <AnimatePresence>
            {confirm && (
              <motion.div className="confirm" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <p>¿Elegimos <b>{confirm.title}</b>? Saldrá del frasco.</p>
                <div className="roulette-actions">
                  <button className="btn-tree" disabled={busy} onClick={() => { draw("elegida", confirm.id); setConfirm(null); }}>Sí, esta</button>
                  <button className="btn-alt" onClick={() => setConfirm(null)}>Mejor otra</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      {(phase === "reveal" || phase === "done") && t && (
        <>
          {phase === "reveal" && <Confetti />}
          <div className="vale-stage">
            {phase === "reveal" && <div className="vale-burst" aria-hidden="true" />}
            <motion.div
              initial={phase === "reveal" ? { y: 120, scale: 0.35, rotate: -24, opacity: 0 } : false}
              animate={{ y: 0, scale: 1, rotate: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 150, damping: 12, mass: 0.9 }}
            >
              <Vale t={t} />
            </motion.div>
          </div>
          {needsDate ? (
            <>
              <p>¿Qué día la hacemos? Elige en el calendario:</p>
              <DatePicker
                min={st.today}
                marked={st.blocked}
                busy={busy}
                onPick={schedule}
              />
            </>
          ) : (
            !t.fixedDate && <button className="btn-alt" onClick={() => setEditing(true)}>Cambiar la fecha</button>
          )}
          <p className="pending">Guardé este vale en tu frasco (botón «Frasco», arriba a la derecha).</p>
        </>
      )}
      {preview && <p className="pending">Vista previa de admin: esto no se guarda.</p>}
      {msg && <p className="builder-msg">{msg}</p>}
    </div>
  );
}

// ---------- Vista «Actividades»: el frasco con los vales ----------
export function ActivitiesView() {
  const [data, setData] = useState<{ today: string; drawn: Ticket[]; remaining: number; blocked: [string, string][] } | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const load = useCallback(async () => {
    const res = await fetch("/api/activities");
    if (res.ok) setData(await res.json());
  }, []);
  useEffect(() => { load(); }, [load]);
  async function schedule(id: number, date: string) {
    const res = await fetch(`/api/activities/${id}/schedule`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date }) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(d.error || "No se pudo agendar.");
    setEditing(null);
    setMsg(d.preview ? "Vista previa de admin: no se guarda." : null);
    load();
  }
  if (!data) return <p className="pending">Abriendo el frasco…</p>;
  const sorted = [...data.drawn].sort((a, b) => (a.draw?.scheduledDate ?? "9999").localeCompare(b.draw?.scheduledDate ?? "9999"));
  return (
    <div className="activities">
      <svg className="jar-svg" viewBox="0 0 260 300" aria-label="Frasco de citas">
        <rect x={70} y={18} width={120} height={30} rx={8} fill="#c8955a" stroke="#2b1a12" strokeWidth={3} />
        <path d="M60,60 Q60,48 72,48 H188 Q200,48 200,60 V70 Q232,90 232,140 V250 Q232,284 198,284 H62 Q28,284 28,250 V140 Q28,90 60,70Z" fill="rgba(220,238,250,.45)" stroke="#2b1a12" strokeWidth={3} />
        {data.drawn.slice(0, 7).map((t, i) => (
          <g key={t.id} transform={`translate(${70 + (i % 3) * 45} ${150 + Math.floor(i / 3) * 40}) rotate(${(i % 2 ? 1 : -1) * 14})`}>
            <rect width={56} height={24} rx={3} fill={TICKET_COLORS[t.color].bg} stroke="#2b1a12" strokeWidth={1.5} />
          </g>
        ))}
        {Array.from({ length: Math.min(data.remaining, 7) }, (_, i) => (
          <g key={`r${i}`} transform={`translate(${60 + (i % 4) * 38} ${238 + Math.floor(i / 4) * 16}) rotate(${(i % 3) * 20 - 20})`}>
            <rect width={34} height={12} rx={2} fill="#fbf6ea" stroke="#9c7a4e" strokeWidth={1.2} />
          </g>
        ))}
        <path d="M48,90 Q40,150 50,240" stroke="#fff" strokeWidth={8} strokeLinecap="round" opacity={0.6} fill="none" />
      </svg>
      <p className="lead-c">Quedan <b>{data.remaining}</b> {data.remaining === 1 ? "cita" : "citas"} por sacar del frasco.</p>
      {sorted.length === 0 && <p className="pending">Todavía no sacaste ningún vale. ¡El próximo día de ruleta te espera!</p>}
      <div className="vales-list">
        {sorted.map((t) => (
          <div key={t.id} className="vale-item">
            <Vale t={t} />
            {!t.fixedDate && editing !== t.id && (
              <button className="btn-alt" onClick={() => setEditing(t.id)}>{t.draw?.scheduledDate ? "Cambiar la fecha" : "Agendar"}</button>
            )}
            {editing === t.id && <DatePicker min={data.today} marked={data.blocked} onPick={(d) => schedule(t.id, d)} />}
          </div>
        ))}
      </div>
      {msg && <p className="builder-msg">{msg}</p>}
    </div>
  );
}
