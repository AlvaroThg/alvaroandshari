"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import Tree2D, { TREE2D } from "./Tree2D";
import Gift2D, { GIFT_PX } from "./Gift2D";
import Snow from "../Snow";
import Ambient2D from "./Ambient2D";
import { GIFTS, type GiftSpec } from "@/lib/gifts";
import type { TreeConfig } from "@/lib/tree";
import type { DayView } from "@/lib/calendar";

// Escena en 2D: ilustración con el árbol en el centro y los regalos alrededor.
// Los de atrás quedan medio tapados por el árbol; hay que buscarlos con la vista.

const VB_W = 1000, VB_H = 720, GROUND = 640, TREE_S = 1.4;

function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const read = () => setNarrow(window.innerWidth / window.innerHeight < 0.85);
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  return narrow;
}

// En 2D no se puede girar la escena: todos los regalos van en filas DELANTE del árbol,
// mezclados (sin orden de número) y sin taparse entre sí.
type Spot = { g: GiftSpec; x: number; y: number; s: number; row: number };
function layout2D(narrow: boolean): Spot[] {
  let seed = 77;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const order = [...GIFTS].sort(() => rand() - 0.5);
  const s = narrow ? 0.74 : 0.9;
  const rows = narrow ? [GROUND - 6, GROUND + 50, GROUND + 106, GROUND + 162] : [GROUND - 4, GROUND + 56, GROUND + 116];
  const span = narrow ? [VB_W / 2 - 262, VB_W / 2 + 262] : [VB_W / 2 - 400, VB_W / 2 + 400];
  const widthOf = (g: GiftSpec) => (g.w * GIFT_PX + g.d * GIFT_PX * 0.32 * 0.75 + 14) * s;
  const perRow = Math.ceil(order.length / rows.length);
  const out: Spot[] = [];
  rows.forEach((y, ri) => {
    const items = order.slice(ri * perRow, (ri + 1) * perRow);
    const total = items.reduce((a, g) => a + widthOf(g), 0);
    const gap = Math.max(4, (span[1] - span[0] - total) / (items.length + 1));
    let x = span[0] + gap;
    items.forEach((g) => {
      const w = widthOf(g);
      out.push({ g, x: x + w / 2 - 6 * s, y: y + (rand() - 0.5) * 8, s: s * (1 + ri * 0.04), row: ri });
      x += w + gap;
    });
  });
  return out;
}

export default function GiftScene2D({
  tree,
  days,
  focused,
  onPick,
  onClear,
  ink = true,
  onPhoto,
}: {
  onPhoto?: (day: number) => void;
  tree: TreeConfig;
  days: DayView[];
  focused: number | null;
  onPick: (day: number) => void;
  onClear: () => void;
  ink?: boolean;
}) {
  const narrow = useNarrow();
  const rects = useRef(new Map<number, DOMRect>());
  const [vp, setVp] = useState({ w: 1000, h: 800 });
  useEffect(() => {
    const read = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);

  const photos = useMemo(
    () => days.filter((d) => d.openedAt && d.photo).map((d) => `/api/days/${d.day}/photo?size=thumb&v=${d.photo!.v}`),
    [days],
  );
  const viewOf = (day: number) => days.find((d) => d.day === day);
  const spots = useMemo(() => layout2D(narrow), [narrow]);

  const renderGift = ({ g, ...p }: Spot) => {
    const v = viewOf(g.day);
    const opened = !!v?.openedAt && !!v?.unlocked;
    return (
      <g
        key={g.day}
        className="gift2d"
        transform={`translate(${p.x} ${p.y}) scale(${p.s})`}
        style={{ opacity: focused === g.day ? 0 : 1 }}
        onClick={(e) => {
          if (focused !== null) return;
          rects.current.set(g.day, (e.currentTarget as SVGGElement).getBoundingClientRect());
          onPick(g.day);
        }}
      >
        <Gift2D spec={g} uid="s" ink={ink} opened={opened} photoUrl={v?.photo ? `/api/days/${g.day}/photo?size=thumb&v=${v.photo.v}` : null} />
      </g>
    );
  };

  const focusSpec = focused ? GIFTS.find((g) => g.day === focused) : null;
  const fv = focusSpec ? viewOf(focusSpec.day) : null;
  // Tamaño del regalo enfocado: proporcional a su tamaño real.
  const unit = Math.min(vp.w, vp.h) * 0.46;
  // mismo factor para todos: un regalo el doble de grande se ve el doble de grande
  const focusScale = unit / GIFT_PX;
  const origin = focused ? rects.current.get(focused) : undefined;
  // margen arriba para la cabecera (título y cuenta regresiva) y abajo para el texto de ayuda
  const vb = narrow ? `225 -330 550 1330` : `0 -330 ${VB_W} 1230`;

  return (
    <div className={`scene2d amb-${tree.ambient}`}>
      <svg className="scene2d-svg" viewBox={vb} preserveAspectRatio="xMidYMid meet" onClick={(e) => e.target === e.currentTarget && focused !== null && onClear()}>
        <Ambient2D kind={tree.ambient} narrow={narrow} ink={ink} ground={GROUND} cx={VB_W / 2} front={narrow ? 925 : 868} />
        <g transform={`translate(${VB_W / 2 - (TREE2D.w * TREE_S) / 2} ${GROUND - (TREE2D.skirt + TREE2D.top) * TREE_S}) scale(${TREE_S})`}>
          <Tree2D config={tree} photos={photos} ink={ink} width={TREE2D.w} height={TREE2D.h + TREE2D.top} onPhoto={onPhoto} />
        </g>
        {spots.map(renderGift)}
      </svg>
      {tree.ambient !== "salon" && <Snow count={60} className="snow-scene" />}

      <AnimatePresence>
        {focusSpec && (
          <>
            <motion.div key="veil" className="veil2d" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClear} />
            <motion.div
              key={`f${focusSpec.day}`}
              className="focus2d"
              initial={
                origin
                  ? { x: origin.left + origin.width / 2 - vp.w / 2, y: origin.top + origin.height / 2 - vp.h * 0.4, scale: 0.35, opacity: 0.6 }
                  : { scale: 0.4, opacity: 0 }
              }
              animate={{ x: 0, y: 0, scale: 1, opacity: 1, rotate: [0, -3, 3, -2, 0] }}
              exit={{ scale: 0.4, opacity: 0, transition: { duration: 0.25 } }}
              transition={{ type: "spring", stiffness: 110, damping: 16, rotate: { duration: 2.6, repeat: Infinity, ease: "easeInOut" } }}
            >
              <svg
                viewBox={`${-focusSpec.w * GIFT_PX * 0.75} ${-(focusSpec.h + focusSpec.d * 0.4) * GIFT_PX - 45} ${focusSpec.w * GIFT_PX * 1.6 + 20} ${(focusSpec.h + focusSpec.d * 0.4) * GIFT_PX + 60}`}
                width={(focusSpec.w * GIFT_PX * 1.6 + 20) * focusScale}
                height={((focusSpec.h + focusSpec.d * 0.4) * GIFT_PX + 60) * focusScale}
              >
                <Gift2D
                  spec={focusSpec}
                  uid="f"
                  ink={ink}
                  opened={!!fv?.openedAt && !!fv?.unlocked}
                  photoUrl={fv?.photo ? `/api/days/${focusSpec.day}/photo?size=thumb&v=${fv.photo.v}` : null}
                />
              </svg>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
