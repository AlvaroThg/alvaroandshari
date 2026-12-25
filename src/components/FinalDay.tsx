"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { DayView } from "@/lib/calendar";
import { createFinaleAudio, type FinaleAudio } from "@/lib/finaleAudio";
import { buildLetterPdf, type LetterPdf } from "@/lib/letterPdf";
import { Paragraphs } from "./Anniversary";
import { GrandFinale } from "./GrandFinale";

const PDF_NAME = "Feliz Navidad.pdf";

// Día 25: antes del show, un botón; después, la carta, el regalo y la carta en PDF para guardar.
export function FinalDay({ view }: { view: DayView }) {
  const c = view.content ?? {};
  const s = (k: string) => (typeof c[k] === "string" ? (c[k] as string).trim() : "");
  const key = `aas-final-${view.day}`;
  const title = s("title") || "¡Feliz Navidad!";
  const photos = useMemo(() => (view.memo ?? []).map((m) => ({ day: m.day, src: `/api/days/${m.day}/photo?size=thumb&v=${m.v}` })), [view.memo]);
  const [seen, setSeen] = useState(false);
  const [show, setShow] = useState(false);
  const audio = useRef<FinaleAudio | null>(null);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { if (localStorage.getItem(key) === "1") setSeen(true); } catch { /* nada */ }
  }, [key]);
  // Las fotos se piden ya, para que la espiral no empiece con cuadros vacíos.
  useEffect(() => { for (const p of photos) { const im = new Image(); im.src = p.src; } }, [photos]);
  useEffect(() => () => audio.current?.close(), []);

  function start() {
    audio.current?.close();
    audio.current = createFinaleAudio(); // dentro del toque: así el celular deja sonar
    setShow(true);
  }
  function finish() {
    setShow(false);
    setSeen(true);
    try { localStorage.setItem(key, "1"); } catch { /* sin espacio */ }
    audio.current?.close();
    audio.current = null;
    top.current?.closest(".back-scroll")?.scrollTo({ top: 0 });
  }

  return (
    <div className="letter final" ref={top}>
      <AnimatePresence>
        {show && <GrandFinale key="gf" photos={photos} days={view.day - 1} title={title} subtitle={s("finaleSub")} audio={audio.current} onClose={finish} />}
      </AnimatePresence>
      <h2>{title}</h2>

      {!seen ? (
        <div className="final-start">
          <Paragraphs text={s("intro") || `${view.day - 1} días después, llegó el último. Esta sorpresa se ve en grande y se escucha: sube el volumen y toca el botón cuando quieras.`} />
          <motion.button className="btn final-big" onClick={start} animate={{ scale: [1, 1.045, 1] }} transition={{ repeat: Infinity, duration: 1.7, ease: "easeInOut" }} whileTap={{ scale: 0.95 }}>
            🎆 Empezar el gran final
          </motion.button>
        </div>
      ) : (
        <>
          <motion.div className="aniv-paper" initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}>
            {s("body") ? <Paragraphs text={s("body")} /> : <p className="pending">Tu carta de Navidad todavía se está escribiendo…</p>}
            {s("signature") && <div className="sign"><span className="script">{s("signature")}</span></div>}
          </motion.div>
          {s("gift") && (
            <motion.div className="aniv-gift" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.6, type: "spring", stiffness: 200, damping: 15 }}>
              <motion.span className="aniv-gift-ico" animate={{ rotate: [0, -10, 10, -6, 6, 0] }} transition={{ repeat: Infinity, repeatDelay: 2.2, duration: 0.8 }} aria-hidden="true">🎁</motion.span>
              <b>Tu regalo te espera</b>
              <span>{s("gift")}</span>
            </motion.div>
          )}
          {!show && <PdfCard photos={photos} body={s("body")} signature={s("signature")} year={view.unlockAt.slice(0, 4)} day={view.day} />}
          <p style={{ textAlign: "center" }}><button className="btn-alt" onClick={start}>Ver el gran final otra vez ✨</button></p>
        </>
      )}
    </div>
  );
}

// La carta en PDF. Se prepara sola en segundo plano y el botón es un enlace de descarga de verdad:
// así funciona con un solo toque también en iPhone, que bloquea las descargas que no vienen de un toque.
function PdfCard({ photos, body, signature, year, day }: { photos: { src: string }[]; body: string; signature: string; year: string; day: number }) {
  const [pdf, setPdf] = useState<(LetterPdf & { url: string }) | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const list = photos.map((p) => p.src).join("|");

  useEffect(() => {
    let gone = false;
    const urls: string[] = [];
    setPdf(null);
    setError(false);
    const t = setTimeout(async () => {
      try {
        const css = getComputedStyle(document.documentElement);
        const r = await buildLetterPdf({
          photos: list ? list.split("|") : [], body, signature,
          footer: `Alvaro & Shari · ${day} de diciembre de ${year}`,
          scriptFont: css.getPropertyValue("--font-script").trim() || "cursive",
          serifFont: css.getPropertyValue("--font-serif").trim() || "serif",
        });
        const url = URL.createObjectURL(r.blob);
        urls.push(url, r.preview);
        if (gone) urls.forEach((u) => URL.revokeObjectURL(u));
        else setPdf({ ...r, url });
      } catch (e) {
        console.error("[carta] no se pudo preparar el PDF", e);
        if (!gone) setError(true);
      }
    }, 900); // después de la animación de entrada de la carta
    return () => { gone = true; clearTimeout(t); urls.forEach((u) => URL.revokeObjectURL(u)); };
  }, [list, body, signature, year, day, attempt]);

  const file = useMemo(() => (pdf ? new File([pdf.blob], PDF_NAME, { type: "application/pdf" }) : null), [pdf]);
  const canShare = !!file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

  return (
    <div className="final-pdf">
      <b>{body ? "Tu carta para guardar" : "Nuestro collage para guardar"}</b>
      {pdf ? (
        <>
          <motion.a className="final-pdf-pic" href={pdf.url} download={PDF_NAME} initial={{ opacity: 0, rotate: -5, y: 14 }} animate={{ opacity: 1, rotate: -1.5, y: 0 }} transition={{ type: "spring", stiffness: 120, damping: 13 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={pdf.preview} alt="Collage con nuestras fotos y la carta al centro" />
          </motion.a>
          <div className="final-pdf-btns">
            <a className="btn red" href={pdf.url} download={PDF_NAME}>Descargar {body ? "mi carta" : "el collage"} (PDF)</a>
            {canShare && <button className="btn-alt" onClick={() => { navigator.share({ files: [file!] }).catch(() => { /* canceló */ }); }}>Compartir o guardar</button>}
          </div>
          {pdf.missing > 0 && <small>No cargaron {pdf.missing} {pdf.missing === 1 ? "foto" : "fotos"}. <button className="final-retry" onClick={() => setAttempt((n) => n + 1)}>Intentar otra vez</button></small>}
        </>
      ) : error ? (
        <button className="btn-alt" onClick={() => setAttempt((n) => n + 1)}>No se pudo preparar. Intentar otra vez</button>
      ) : (
        <span className="final-pdf-wait">Preparando tu PDF con todas las fotos…</span>
      )}
    </div>
  );
}
