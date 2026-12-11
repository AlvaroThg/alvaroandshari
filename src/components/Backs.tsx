"use client";
import { READY_TYPES, type DayView } from "@/lib/calendar";
import { RouletteDay } from "./Activities";
import { TriviaDay } from "./Trivia";
import { VoiceDay } from "./Voice";
import { QuestionDay } from "./Question";
import { ScratchDay } from "./Scratch";
import { ChoiceDay } from "./Choice";
import { PuzzleDay } from "./Puzzle";
import { PlanDay } from "./Plan";
import { AnniversaryDay } from "./Anniversary";

function paragraphs(text?: string) {
  if (!text) return null;
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p, i) => (
      <p key={i}>
        {p.split("\n").map((line, j, arr) => (
          <span key={j}>
            {line}
            {j < arr.length - 1 && <br />}
          </span>
        ))}
      </p>
    ));
}

function Letter({ view }: { view: DayView }) {
  const c = view.content ?? {};
  const closing = typeof c.closing === "string" ? c.closing : "";
  return (
    <div className="letter">
      <h2>{c.title || "Para ti"}</h2>
      {paragraphs(c.body) ?? <p className="pending">Esta carta se está escribiendo…</p>}
      {(closing || c.signature) && (
        <div className="sign">
          {closing && <span>{closing}</span>}
          {c.signature && <span className="script">{c.signature}</span>}
        </div>
      )}
    </div>
  );
}

function Cinema({ view }: { view: DayView }) {
  const c = view.content ?? {};
  const rows: [string, string | undefined][] = [
    ["Fecha", c.date], ["Hora", c.time], ["Cine", c.cinema], ["Sala", c.room], ["Asientos", c.seats],
  ];
  return (
    <div className="letter">
      <h2>{c.ready ? "¡Nos vamos al cine!" : "Una cita en el cine"}</h2>
      <div className="ticket" role="group" aria-label="Entrada de cine">
        <div className="main">
          <div className="kicker">Entrada para dos · Alvaro &amp; Shari</div>
          <div className="movie">{c.movie || "Película sorpresa"}</div>
          <dl>
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v || "Por confirmar"}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="stub"><span>ADMITE 2</span></div>
      </div>
      {!c.ready && <p className="pending">Las entradas están en camino: en cuanto estén compradas, aparecerán aquí.</p>}
      {paragraphs(c.note)}
    </div>
  );
}

type Embed = { kind: "spotify"; src: string; h: number } | { kind: "youtube"; src: string };

// Acepta enlaces de compartir de Spotify (open.spotify.com/..., /intl-es/..., con ?si=) y URIs spotify:track:ID.
export function embedFor(url?: string): Embed | null {
  if (!url) return null;
  const sp =
    url.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode)\/([A-Za-z0-9]+)/) ||
    url.match(/^spotify:(track|album|playlist|episode):([A-Za-z0-9]+)/);
  if (sp) return { kind: "spotify", src: `https://open.spotify.com/embed/${sp[1]}/${sp[2]}?utm_source=generator`, h: 352 };
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/))([\w-]{11})/);
  if (yt) return { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${yt[1]}` };
  return null;
}

function Song({ view }: { view: DayView }) {
  const c = view.content ?? {};
  const embed = embedFor(c.url);
  return (
    <div className="letter">
      <h2>{c.title ? String(c.title) : "Tu canción de hoy"}</h2>
      {embed?.kind === "spotify" ? (
        // Bloque de Spotify: portada, nombre, artista y botón de reproducir.
        <iframe
          className="embed spotify"
          style={{ height: embed.h }}
          src={embed.src}
          title={c.song ? `Canción: ${c.song}` : "Canción en Spotify"}
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
        />
      ) : (
        <>
          <div className="song">
            <div className="vinyl" aria-hidden="true" />
            <div>
              <div className="title">{c.song || "Canción sorpresa"}</div>
              {c.artist && <div className="artist">{c.artist}</div>}
            </div>
          </div>
          {embed?.kind === "youtube" && (
            <iframe className="embed" style={{ aspectRatio: "16 / 9" }} src={embed.src} title="Canción" allow="autoplay; encrypted-media; picture-in-picture" loading="lazy" allowFullScreen />
          )}
          {!embed && c.url && (
            <p><a className="btn-link" href={c.url} target="_blank" rel="noreferrer">Escuchar</a></p>
          )}
        </>
      )}
      {paragraphs(c.why)}
    </div>
  );
}

function Final({ view }: { view: DayView }) {
  const c = view.content ?? {};
  return (
    <div className="letter">
      <h2>{c.title || "¡Feliz Navidad!"}</h2>
      {paragraphs(c.body) ?? (
        <p>Tu carta de Navidad no está aquí: está escrita a mano y te la daré en persona hoy.</p>
      )}
      {c.signature && (
        <div className="sign"><span className="script">{c.signature}</span></div>
      )}
    </div>
  );
}

function TreeDay({ view }: { view: DayView }) {
  const c = view.content ?? {};
  return (
    <div className="letter">
      <h2>{c.title || "Hoy armamos nuestro árbol"}</h2>
      {paragraphs(c.body) ?? (
        <p>
          Elige cómo quieres nuestro árbol: en 2D o en 3D, los colores de las bolas, las luces, la punta y los adornos. Cuando
          termines, tu calendario se convertirá en el árbol con todos tus regalos debajo… y tendrás que buscar cada día el tuyo.
        </p>
      )}
      <p style={{ textAlign: "center", marginTop: 18 }}>
        <a className="btn-tree" href="/arbol">Armar nuestro árbol</a>
      </p>
      {c.signature && (
        <div className="sign"><span className="script">{c.signature}</span></div>
      )}
    </div>
  );
}

export function BackContent({ view }: { view: DayView }) {
  if (!view.type || !READY_TYPES.includes(view.type)) {
    return (
      <div className="letter">
        <h2>Casi lista…</h2>
        <p className="pending">Esta sorpresa todavía se está envolviendo. Vuelve en un ratito.</p>
      </div>
    );
  }
  switch (view.type) {
    case "carta":
      return <Letter view={view} />;
    case "cine":
      return <Cinema view={view} />;
    case "cancion":
      return <Song view={view} />;
    case "arbol":
      return <TreeDay view={view} />;
    case "ruleta":
      return <RouletteDay day={view.day} />;
    case "trivia":
      return <TriviaDay view={view} />;
    case "voz":
      return <VoiceDay view={view} />;
    case "pregunta":
      return <QuestionDay view={view} />;
    case "rasca":
      return <ScratchDay view={view} />;
    case "eleccion":
      return <ChoiceDay view={view} />;
    case "puzzle":
      return <PuzzleDay view={view} />;
    case "plan":
      return <PlanDay view={view} />;
    case "aniversario":
      return <AnniversaryDay view={view} />;
    case "final":
      return <Final view={view} />;
    default:
      return null;
  }
}
