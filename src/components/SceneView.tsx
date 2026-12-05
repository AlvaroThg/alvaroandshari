"use client";
import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import OpenModal from "./OpenModal";
import { ChristmasCountdown, formatShort, parts, useServerNow } from "./Countdown";
import { Holly, Mistletoe } from "./Decor";
import { formatDayLong, unlockAt, type DayView } from "@/lib/calendar";
import { AMBIENTS, MODES, type TreeConfig } from "@/lib/tree";
import type { HandConfig } from "@/lib/hand";

const GiftScene2D = dynamic(() => import("./two/GiftScene2D"), { ssr: false });

const GiftScene = dynamic(() => import("./three/GiftScene"), {
  ssr: false,
  loading: () => <div className="scene-loading">Preparando el árbol…</div>,
});

// Escena del árbol con los regalos: buscar, acercar, ver número y cuenta regresiva, y abrir.
export default function SceneView({
  days,
  tree: initialTree,
  year,
  serverNowIso,
  isAdmin,
  initialFocus = null,
  hand,
  onTreeChange,
  persist = false,
}: {
  persist?: boolean; // guarda en el servidor lo que Shari cambie en «Personalizar»
  onTreeChange?: (t: TreeConfig) => void;
  hand?: HandConfig;
  days: DayView[];
  tree: TreeConfig;
  year: number;
  serverNowIso: string;
  isAdmin: boolean;
  initialFocus?: number | null;
}) {
  const now = useServerNow(serverNowIso);
  const [tree, setTree] = useState(initialTree);
  const ink = tree.ink;
  const [custom, setCustom] = useState(false);
  const changeTree = (t: TreeConfig) => {
    setTree(t);
    onTreeChange?.(t);
    if (persist)
      fetch("/api/tree", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(t) }).catch(() => {});
  };
  const [list, setList] = useState(days);
  const [focused, setFocused] = useState<number | null>(initialFocus);
  const [opening, setOpening] = useState<DayView | null>(null);
  const [photoDay, setPhotoDay] = useState<number | null>(null);
  const photoView = photoDay ? list.find((d) => d.day === photoDay && d.photo) : null;
  const view = focused ? list.find((d) => d.day === focused) : null;
  const left = view && now !== null ? new Date(view.unlockAt).getTime() - now : 0;
  const canOpen = !!view && (view.unlocked || now !== null && left <= 0);

  const markOpened = useCallback(async (day: number) => {
    try {
      const res = await fetch(`/api/days/${day}/open`, { method: "POST" });
      const data = await res.json();
      if (data.openedAt) setList((l) => l.map((d) => (d.day === day ? { ...d, openedAt: data.openedAt } : d)));
    } catch {
      /* se registrará la próxima vez */
    }
  }, []);

  return (
    <div className={`scene amb-${tree.ambient}`}>
      {tree.mode === "3d" ? (
        <GiftScene tree={tree} days={list} focused={focused} onPick={setFocused} onClear={() => setFocused(null)} ink={ink} onPhoto={setPhotoDay} />
      ) : (
        <GiftScene2D tree={tree} days={list} focused={focused} onPick={setFocused} onClear={() => setFocused(null)} ink={ink} onPhoto={setPhotoDay} />
      )}

      {/* decoración y cabecera comunes a todos los ambientes */}
      <div className="scene-deco" aria-hidden="true">
        <Holly className="scene-holly l" />
        <Holly className="scene-holly r" flip />
      </div>
      {focused === null && !opening && (
        <header className="scene-head">
          <Mistletoe className="scene-mistletoe" />
          <h1 className="script">Calendario de Adviento</h1>
          <ChristmasCountdown targetIso={unlockAt(25, year).toISOString()} serverNowIso={serverNowIso} />
        </header>
      )}
      {focused === null && !opening && (
        <div className="scene-custom">
          <div className="actions">
            <a className="ghost frasco-btn" href="/actividades">Frasco</a>
            <button className="ghost" onClick={() => setCustom((v) => !v)} aria-expanded={custom}>
              Personalizar
            </button>
          </div>
          <AnimatePresence>
            {custom && (
              <motion.div className="custom-pop" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
                <div className="custom-label">Vista</div>
                {(Object.keys(MODES) as TreeConfig["mode"][]).map((m) => (
                  <button key={m} className={`chip ${tree.mode === m ? "on" : ""}`} onClick={() => changeTree({ ...tree, mode: m })}>
                    {m === "2d" ? "2D" : "3D"}
                  </button>
                ))}
                <div className="custom-label">Estilo del dibujo</div>
                {[true, false].map((v) => (
                  <button key={String(v)} className={`chip ${tree.ink === v ? "on" : ""}`} onClick={() => changeTree({ ...tree, ink: v })}>
                    {v ? "Con contorno" : "Sin contorno"}
                  </button>
                ))}
                <div className="custom-label">Ambiente</div>
                {(Object.keys(AMBIENTS) as TreeConfig["ambient"][]).map((a) => (
                  <button key={a} className={`chip ${tree.ambient === a ? "on" : ""}`} onClick={() => changeTree({ ...tree, ambient: a })}>
                    {AMBIENTS[a]}
                  </button>
                ))}
                <a className="custom-link" href="/arbol">Cambiar bolas, luces y adornos →</a>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {focused === null && <p className="scene-hint">{tree.mode === "3d" ? "Gira el árbol y busca tu regalo" : "Busca tu regalo bajo el árbol"}</p>}

      <AnimatePresence>
        {view && !opening && (
          <motion.div
            key={view.day}
            className="gift-panel"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.35 }}
          >
            <div className="gift-num script">Regalo {view.day}</div>
            {canOpen ? (
              <p className="gift-state">{view.openedAt ? "Ya lo abriste. ¿Lo vuelves a ver?" : "¡Hoy es su día!"}</p>
            ) : (
              <p className="gift-state">
                Se abre en <b>{now !== null ? formatShort(parts(left)) : "…"}</b>
                <br />
                <span className="gift-sub">{formatDayLong(view.day, year)}, 00:00</span>
              </p>
            )}
            <div className="gift-actions">
              <button className="alt" onClick={() => setFocused(null)}>Volver</button>
              {canOpen && <button onClick={() => setOpening(view)}>{view.openedAt ? "Ver" : "Abrir"}</button>}
              {!canOpen && isAdmin && (
                <button className="ghost-btn" onClick={() => setOpening(view)}>Vista previa (admin)</button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {photoView?.photo && (
          <motion.div className="photo-lightbox" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPhotoDay(null)}>
            <motion.figure initial={{ scale: 0.85, rotate: -3 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 160, damping: 16 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/days/${photoView.day}/photo?v=${photoView.photo.v}`} alt={`Foto del día ${photoView.day}`} />
              <figcaption className="script">Día {photoView.day}</figcaption>
            </motion.figure>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {opening && (
          <OpenModal
            hand={hand}
            key={opening.day}
            view={list.find((d) => d.day === opening.day) ?? opening}
            origin={null}
            firstOpen={isAdmin ? true : !opening.openedAt}
            year={year}
            onClose={() => {
              setOpening(null);
              setFocused(null);
            }}
            onOpened={() => !isAdmin && markOpened(opening.day)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
