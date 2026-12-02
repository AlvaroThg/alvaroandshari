"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { formatShort, parts, useServerNow } from "./Countdown";
import { MotifIcon } from "./Decor";
import OpenModal from "./OpenModal";
import { TILES } from "@/lib/layout";
import { formatDayLong, type DayView } from "@/lib/calendar";
import type { HandConfig } from "@/lib/hand";

type Active = { view: DayView; origin: DOMRect | null; firstOpen: boolean };

const isBig = (area: string) => {
  const [r1, c1, r2, c2] = area.split("/").map((n) => Number(n.trim()));
  return (r2 - r1) * (c2 - c1) >= 4;
};

export default function Calendar({
  days,
  year,
  isAdmin,
  serverNowIso,
  hand,
}: {
  hand?: HandConfig;
  days: DayView[];
  year: number;
  isAdmin: boolean;
  serverNowIso: string;
}) {
  const router = useRouter();
  const now = useServerNow(serverNowIso);
  const [list, setList] = useState(days);
  const [active, setActive] = useState<Active | null>(null);
  const [toast, setToast] = useState<number | null>(null); // día cuyo contador se muestra
  const [shake, setShake] = useState<number | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  useEffect(() => setList(days), [days]);

  const showToast = (day: number) => {
    setToast(day);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  };

  // A medianoche (hora de La Paz) el siguiente regalo se desbloquea solo, sin recargar.
  const nextUnlock = list.find((d) => !d.unlocked)?.unlockAt;
  useEffect(() => {
    if (now !== null && nextUnlock && now >= new Date(nextUnlock).getTime()) router.refresh();
  }, [now, nextUnlock, router]);

  const toastDay = toast ? list.find((d) => d.day === toast) : null;
  const toastText =
    toastDay && now !== null
      ? `El regalo ${toastDay.day} se abre en ${formatShort(parts(new Date(toastDay.unlockAt).getTime() - now))}`
      : null;

  const open = (v: DayView, el: HTMLElement) => {
    if (!v.unlocked && !isAdmin) {
      setShake(v.day);
      window.setTimeout(() => setShake(null), 500);
      showToast(v.day);
      return;
    }
    // Precarga la foto para que esté lista cuando termine el vuelo.
    if (v.photo) {
      const img = new Image();
      img.src = `/api/days/${v.day}/photo?v=${v.photo.v}`;
    }
    setActive({ view: v, origin: el.getBoundingClientRect(), firstOpen: isAdmin ? true : !v.openedAt });
  };

  const markOpened = useCallback(async (day: number) => {
    try {
      const res = await fetch(`/api/days/${day}/open`, { method: "POST" });
      const data = await res.json();
      if (data.openedAt) setList((l) => l.map((d) => (d.day === day ? { ...d, openedAt: data.openedAt } : d)));
    } catch {
      /* si falla, se registrará la próxima vez */
    }
  }, []);

  return (
    <>
      <div className="grid">
        {list.map((v) => {
          const spec = TILES[v.day];
          const opened = !!v.openedAt && (v.unlocked || isAdmin);
          const ready = v.unlocked && !v.openedAt;
          const state = opened ? "opened" : ready ? "ready" : v.unlocked ? "" : "locked";
          const big = isBig(spec.desk);
          return (
            <motion.button
              key={v.day}
              type="button"
              className={`tile ${spec.color} ${state} ${big ? "big" : ""}`}
              style={{ ["--desk" as string]: spec.desk, ["--mob" as string]: spec.mob }}
              animate={shake === v.day ? { x: [0, -7, 7, -5, 5, 0] } : { x: 0 }}
              transition={{ duration: 0.45 }}
              onClick={(e) => open(v, e.currentTarget)}
              aria-label={`Día ${v.day}${v.unlocked ? "" : " (todavía cerrado)"}`}
            >
              {opened ? (
                <>
                  {v.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`/api/days/${v.day}/photo?size=thumb&v=${v.photo.v}`} alt="" loading="lazy" />
                  ) : (
                    <span className="nophoto"><MotifIcon m={spec.motif} className="motif" /></span>
                  )}
                  <span className="num">{v.day}</span>
                </>
              ) : (
                <>
                  {ready && <><span className="ribbon-v" /><span className="ribbon-h" /></>}
                  <span className="num">{v.day}</span>
                  <MotifIcon m={spec.motif} className="motif" />
                  {ready && <span className="badge">Ábreme</span>}
                </>
              )}
            </motion.button>
          );
        })}
      </div>

      <AnimatePresence>
        {active && (
          <OpenModal
            hand={hand}
            key={active.view.day}
            view={list.find((d) => d.day === active.view.day) ?? active.view}
            origin={active.origin}
            firstOpen={active.firstOpen}
            year={year}
            onClose={() => setActive(null)}
            onOpened={() => !isAdmin && markOpened(active.view.day)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toastText && toastDay && (
          <motion.div className="toast" role="status" initial={{ opacity: 0, y: 12, x: "-50%" }} animate={{ opacity: 1, y: 0, x: "-50%" }} exit={{ opacity: 0, y: 12, x: "-50%" }}>
            <span className="toast-main">{toastText}</span>
            <span className="toast-sub">{formatDayLong(toastDay.day, year)}, 00:00</span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
