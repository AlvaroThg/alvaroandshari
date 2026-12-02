"use client";
import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import OpenModal from "./OpenModal";
import { formatShort, parts, useServerNow } from "./Countdown";
import { formatDayLong, type DayView } from "@/lib/calendar";
import type { TreeConfig } from "@/lib/tree";

const GiftScene2D = dynamic(() => import("./two/GiftScene2D"), { ssr: false });

const GiftScene = dynamic(() => import("./three/GiftScene"), {
  ssr: false,
  loading: () => <div className="scene-loading">Preparando el árbol…</div>,
});

// Escena del árbol con los regalos: buscar, acercar, ver número y cuenta regresiva, y abrir.
export default function SceneView({
  days,
  tree,
  year,
  serverNowIso,
  isAdmin,
  ink = true,
  initialFocus = null,
}: {
  days: DayView[];
  tree: TreeConfig;
  year: number;
  serverNowIso: string;
  isAdmin: boolean;
  ink?: boolean;
  initialFocus?: number | null;
}) {
  const now = useServerNow(serverNowIso);
  const [list, setList] = useState(days);
  const [focused, setFocused] = useState<number | null>(initialFocus);
  const [opening, setOpening] = useState<DayView | null>(null);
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
    <div className="scene">
      {tree.mode === "3d" ? (
        <GiftScene tree={tree} days={list} focused={focused} onPick={setFocused} onClear={() => setFocused(null)} ink={ink} />
      ) : (
        <GiftScene2D tree={tree} days={list} focused={focused} onPick={setFocused} onClear={() => setFocused(null)} ink={ink} />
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
        {opening && (
          <OpenModal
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
