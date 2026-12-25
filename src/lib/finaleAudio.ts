// Sonido del gran final, sintetizado en el momento con Web Audio (no hay archivos de audio).
// Debe crearse DENTRO de un toque: si no, el celular deja el audio bloqueado.

export type FinaleAudio = {
  boom: (size: number, pan: number) => void;
  whistle: (seconds: number, pan: number) => void;
  crackle: (pan: number) => void;
  bell: (step: number) => void;
  shimmer: () => void;
  whoosh: (seconds: number) => void;
  startMusic: () => void;
  musicLevel: (level: "normal" | "low" | "full") => void;
  setFxMuted: (m: boolean) => void;
  setMusicMuted: (m: boolean) => void;
  pause: () => void;
  resume: () => void;
  close: () => void;
};

const MAX_BOOMS = 6; // cuántos estallidos pueden sonar a la vez
const MAX_CRACKLES = 4;
const MAX_WHISTLES = 3;

// «Noche de paz» (F. X. Gruber, 1818; dominio público), completa: un compás de 3 tiempos por renglón, con
// su acorde. Cada nota es [MIDI, tiempos].
type Chord = "C" | "F" | "G";
const SONG: [Chord, [number, number][]][] = [
  ["C", [[67, 1.5], [69, 0.5], [67, 1]]], ["C", [[64, 3]]],
  ["C", [[67, 1.5], [69, 0.5], [67, 1]]], ["C", [[64, 3]]],
  ["G", [[74, 2], [74, 1]]], ["G", [[71, 3]]],
  ["C", [[72, 2], [72, 1]]], ["C", [[67, 3]]],
  ["F", [[69, 2], [69, 1]]], ["F", [[72, 1.5], [71, 0.5], [69, 1]]],
  ["C", [[67, 1.5], [69, 0.5], [67, 1]]], ["C", [[64, 3]]],
  ["F", [[69, 2], [69, 1]]], ["F", [[72, 1.5], [71, 0.5], [69, 1]]],
  ["C", [[67, 1.5], [69, 0.5], [67, 1]]], ["C", [[64, 3]]],
  ["G", [[74, 2], [74, 1]]], ["G", [[77, 1.5], [74, 0.5], [71, 1]]],
  ["C", [[72, 3]]], ["C", [[76, 3]]],
  ["C", [[72, 1], [67, 1], [64, 1]]], ["G", [[67, 1.5], [65, 0.5], [62, 1]]],
  ["C", [[60, 3]]], ["C", []],
];
const CHORDS: Record<Chord, number[]> = { C: [48, 60, 64, 67], F: [53, 60, 65, 69], G: [55, 59, 65, 67] };
const BEAT = 0.4;
const LEVEL = { normal: 1, low: 0.4, full: 1.5 };
const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

let current: AudioContext | null = null; // el último audio abierto

type AudioSessionNav = Navigator & { audioSession?: { type: string } };

export function createFinaleAudio(): FinaleAudio | null {
  let ctx: AudioContext;
  try {
    ctx = new AudioContext();
  } catch {
    return null; // sin sonido: el show sigue igual
  }
  current = ctx;
  void ctx.resume().catch(() => {});
  // En iPhone, esto hace que suene aunque el interruptor lateral esté en silencio (donde esté disponible).
  const nav = navigator as AudioSessionNav;
  try { if (nav.audioSession) nav.audioSession.type = "playback"; } catch { /* no disponible */ }

  // Dos canales separados, cada uno con su botón: efectos (con compresor) y música. Al final, un limitador
  // para que juntos nunca saturen.
  const master = ctx.createGain();
  const limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -4;
  limit.knee.value = 4;
  limit.ratio.value = 18;
  limit.attack.value = 0.002;
  limit.release.value = 0.15;
  master.connect(limit).connect(ctx.destination);
  const fxOut = ctx.createGain();
  fxOut.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 18;
  comp.ratio.value = 7;
  comp.attack.value = 0.003;
  comp.release.value = 0.28;
  comp.connect(fxOut).connect(master);
  const music = ctx.createGain();
  const musicOut = ctx.createGain();
  music.connect(musicOut).connect(master);

  const sr = ctx.sampleRate;
  const noise = ctx.createBuffer(1, sr * 2, sr);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  // Crepitar: muchos chasquidos cortísimos, cada vez más separados.
  const crack = ctx.createBuffer(1, Math.round(sr * 1.3), sr);
  const cd = crack.getChannelData(0);
  for (let n = 0; n < 90; n++) {
    const at = Math.floor(Math.random() ** 1.6 * (cd.length - 600));
    const amp = (0.25 + Math.random() * 0.75) * (1 - at / cd.length);
    const len = 60 + Math.floor(Math.random() * 260);
    for (let i = 0; i < len; i++) cd[at + i] += (Math.random() * 2 - 1) * amp * Math.exp((-5 * i) / len);
  }

  let booms = 0, crackles = 0, whistles = 0;
  let closed = false, full = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  const live = () => !closed && ctx.state === "running";

  function out(pan: number, dest: AudioNode = comp): AudioNode {
    if (!ctx.createStereoPanner) return dest;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-0.8, Math.min(0.8, pan));
    p.connect(dest);
    return p;
  }

  function tone(freq: number, at: number, dur: number, vol: number, dest: AudioNode, type: OscillatorType = "sine") {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(dest);
    o.start(at);
    o.stop(at + dur + 0.05);
  }

  // Acorde sostenido, muy suave, con entrada y salida lentas.
  function pad(freq: number, at: number, dur: number) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "triangle";
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(0.028, at + 0.4);
    g.gain.setValueAtTime(0.028, at + dur - 0.1);
    g.gain.linearRampToValueAtTime(0, at + dur + 0.5);
    o.connect(g).connect(music);
    o.start(at);
    o.stop(at + dur + 0.55);
  }

  return {
    // Estallido: ruido que se va apagando de agudo a grave + un golpe de sub-grave.
    boom(size, pan) {
      if (!live() || booms >= MAX_BOOMS) return;
      booms++;
      const t = ctx.currentTime, d = 0.7 + size * 1.1, to = out(pan);
      const n = ctx.createBufferSource();
      n.buffer = noise;
      n.playbackRate.value = 0.7 + Math.random() * 0.5;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1500 + 900 * size, t);
      lp.frequency.exponentialRampToValueAtTime(110, t + d * 0.8);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.55 + 0.5 * size, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      n.connect(lp).connect(g).connect(to);
      n.start(t, Math.random() * 0.8);
      n.stop(t + d + 0.05);
      n.onended = () => { booms--; };
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.frequency.setValueAtTime(110 + 30 * size, t);
      o.frequency.exponentialRampToValueAtTime(34, t + 0.35);
      og.gain.setValueAtTime(0.0001, t);
      og.gain.exponentialRampToValueAtTime(0.5 + 0.45 * size, t + 0.01);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 0.5 + 0.3 * size);
      o.connect(og).connect(to);
      o.start(t);
      o.stop(t + 0.9);
    },
    whistle(seconds, pan) {
      if (!live() || whistles >= MAX_WHISTLES) return;
      whistles++;
      const t = ctx.currentTime;
      const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      const f = 700 + Math.random() * 300;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 2.7, t + seconds);
      lfo.frequency.value = 17;
      lg.gain.value = 28;
      lfo.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.045, t + seconds * 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
      o.connect(g).connect(out(pan));
      o.start(t); lfo.start(t);
      o.stop(t + seconds + 0.02); lfo.stop(t + seconds + 0.02);
      o.onended = () => { whistles--; };
    },
    crackle(pan) {
      if (!live() || crackles >= MAX_CRACKLES) return;
      crackles++;
      const n = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
      n.buffer = crack;
      n.playbackRate.value = 0.8 + Math.random() * 0.6;
      hp.type = "highpass";
      hp.frequency.value = 1900;
      g.gain.value = 0.3;
      n.connect(hp).connect(g).connect(out(pan));
      n.start();
      n.onended = () => { crackles--; };
    },
    // Campanita de la cuenta regresiva (sube un tono en cada número).
    bell(step) {
      if (!live()) return;
      const t = ctx.currentTime, f = [659.25, 783.99, 987.77, 1318.5][step] ?? 659.25;
      [[1, 0.3, 1.6], [2.76, 0.13, 0.9], [5.4, 0.06, 0.45], [2, 0.09, 1.2]].forEach(([k, v, d]) => tone(f * k, t, d, v, comp));
    },
    // Lluvia de campanitas mientras se escriben los nombres.
    shimmer() {
      if (!live()) return;
      const t = ctx.currentTime, scale = [72, 76, 79, 84, 88, 91, 96];
      for (let i = 0; i < 18; i++) {
        const n = scale[Math.min(scale.length - 1, Math.floor((i / 18) * scale.length + Math.random() * 1.5))];
        tone(midi(n), t + i * 0.14 + Math.random() * 0.05, 1.1, 0.055, out(Math.random() * 1.2 - 0.6));
      }
    },
    whoosh(seconds) {
      if (!live()) return;
      const t = ctx.currentTime;
      const n = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
      n.buffer = noise;
      n.loop = true;
      bp.type = "bandpass";
      bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(240, t);
      bp.frequency.exponentialRampToValueAtTime(3400, t + seconds);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.34, t + seconds * 0.92);
      g.gain.exponentialRampToValueAtTime(0.0001, t + seconds + 0.12);
      n.connect(bp).connect(g).connect(comp);
      n.start(t);
      n.stop(t + seconds + 0.2);
    },
    // Cajita de música: suena de principio a fin y vuelve a empezar hasta que se cierra el show. Se programa
    // compás por compás con un poco de adelanto, así se pausa y sigue junto con el audio.
    startMusic() {
      if (closed || timer) return;
      let bar = 0, next = ctx.currentTime + 0.25;
      const tick = () => {
        if (next < ctx.currentTime) next = ctx.currentTime + 0.05; // el navegador se quedó pegado un momento
        while (next < ctx.currentTime + 1.2) {
          const [chord, notes] = SONG[bar % SONG.length];
          let t = next;
          for (const [n, beats] of notes) {
            tone(midi(n + 12), t, 1.7, 0.13, music);
            tone(midi(n + 24), t, 0.7, 0.045, music);
            if (beats >= 2) tone(midi(n - 5), t + BEAT, 1.2, 0.035, music);
            t += beats * BEAT;
          }
          if (full) {
            // con los fuegos la música se llena: bajo, arpegio y un acorde suave que la sostiene
            const [low, a, b, c] = CHORDS[chord], bars = 3 * BEAT;
            tone(midi(low), next, 1.6, 0.1, music, "triangle");
            [a, b, c].forEach((n, i) => {
              tone(midi(n + 12), next + i * BEAT, 1, 0.032, music);
              pad(midi(n), next, bars);
            });
          }
          next += 3 * BEAT;
          bar++;
        }
      };
      tick();
      timer = setInterval(tick, 200);
    },
    musicLevel(level) {
      if (closed) return;
      if (level === "full") full = true;
      music.gain.setTargetAtTime(LEVEL[level], ctx.currentTime, 0.25);
    },
    setFxMuted(m) { if (!closed) fxOut.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.02); },
    setMusicMuted(m) { if (!closed) musicOut.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.05); },
    pause() { if (!closed) void ctx.suspend().catch(() => {}); },
    resume() { if (!closed) void ctx.resume().catch(() => {}); },
    // Se apaga en medio segundo en vez de cortarse de golpe.
    close() {
      if (closed) return;
      closed = true;
      clearInterval(timer);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
      setTimeout(() => {
        void ctx.close().catch(() => {});
        // solo si no se abrió otro show mientras tanto
        try { if (nav.audioSession && current === ctx) nav.audioSession.type = "auto"; } catch { /* no disponible */ }
      }, 600);
    },
  };
}
