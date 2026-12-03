/*
 * Sonidos fabricados con Web Audio: no hay archivos que se puedan romper ni que tarden en cargar.
 * Todo pasa por un compresor y una reverberación de estadio, para que suene a sitio y no a pitido.
 * El contexto se crea con el primer toque, como exigen los navegadores.
 */
import { getSettings } from './settings';
import { onStored } from './storage';

export type Sound =
  | 'tap' | 'whistle' | 'goal' | 'correct' | 'wrong' | 'card' | 'rumble' | 'flare' | 'reveal'
  | 'kick' | 'save' | 'miss';

let ctx: AudioContext | undefined;
let sfxBus: GainNode | undefined;
let musicBus: GainNode | undefined;
/** Envío a la reverberación: lo que tenga que sonar "en el estadio" */
let roomSend: GainNode | undefined;
let noiseBuffer: AudioBuffer | undefined;
let pinkBuffer: AudioBuffer | undefined;
let stopMusic: (() => void) | undefined;

function levels() {
  const s = getSettings();
  const master = s.muted ? 0 : s.volume / 100;
  return { sfx: master * (s.sfx / 100), music: master * (s.music / 100) };
}

/** Aplica los volúmenes y enciende o apaga el ambiente. */
export function syncAudio() {
  if (!ctx || !sfxBus || !musicBus) return;
  const { sfx, music } = levels();
  sfxBus.gain.setTargetAtTime(sfx, ctx.currentTime, 0.02);
  musicBus.gain.setTargetAtTime(music * 0.5, ctx.currentTime, 0.4);
  if (music > 0 && !stopMusic) stopMusic = ambience(ctx, musicBus);
  if (music === 0 && stopMusic) {
    stopMusic();
    stopMusic = undefined;
  }
}

/** Eco de un estadio grande: ruido que se apaga en un par de segundos, distinto en cada oído. */
function impulse(context: AudioContext, seconds: number) {
  const length = Math.floor(context.sampleRate * seconds);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 3.2);
  }
  return buffer;
}

/** Debe llamarse desde un toque del usuario. */
export function unlockAudio() {
  if (!ctx) {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return;
    ctx = new Context();
    // Compresor final: nada satura aunque suenen varias cosas a la vez
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 10;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    limiter.connect(ctx.destination);
    sfxBus = ctx.createGain();
    musicBus = ctx.createGain();
    sfxBus.connect(limiter);
    musicBus.connect(limiter);
    const room = ctx.createConvolver();
    room.buffer = impulse(ctx, 2.2);
    roomSend = ctx.createGain();
    roomSend.gain.value = 0.32;
    roomSend.connect(room).connect(sfxBus);

    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const white = noiseBuffer.getChannelData(0);
    for (let i = 0; i < white.length; i++) white[i] = Math.random() * 2 - 1;
    // Ruido rosa: más cuerpo en graves, suena a gente y no a radio sin sintonizar
    pinkBuffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const pink = pinkBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < pink.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      pink[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
      b6 = w * 0.115926;
    }
    onStored(syncAudio);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void ctx?.suspend();
      else void ctx?.resume();
    });
    syncAudio();
  }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
}

/** Salida de un sonido: seco y, si `wet`, también con eco de estadio. */
function out(node: AudioNode, wet = 0) {
  node.connect(sfxBus!);
  if (wet) {
    const send = ctx!.createGain();
    send.gain.value = wet;
    node.connect(send).connect(roomSend!);
  }
}

interface Env {
  attack?: number;
  /** Cuánto se mantiene antes de apagarse */
  hold?: number;
}

function tone(freq: number, at: number, length: number, gain: number, type: OscillatorType = 'sine', slideTo?: number, wet = 0, env: Env = {}) {
  const o = ctx!.createOscillator();
  const g = ctx!.createGain();
  const start = ctx!.currentTime + at;
  const attack = env.attack ?? 0.006;
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + length);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + attack);
  if (env.hold) g.gain.setValueAtTime(gain, start + attack + env.hold);
  g.gain.exponentialRampToValueAtTime(0.0001, start + length);
  o.connect(g);
  out(g, wet);
  o.start(start);
  o.stop(start + length + 0.05);
  return o;
}

/** Una nota de campanilla: fundamental y armónicos que se apagan antes, como un metalófono. */
function bell(freq: number, at: number, gain: number, wet = 0.25) {
  tone(freq, at, 0.6, gain, 'sine', undefined, wet);
  tone(freq * 2.01, at, 0.3, gain * 0.35, 'sine', undefined, wet);
  tone(freq * 3.98, at, 0.12, gain * 0.15, 'sine', undefined, wet);
}

/** Ruido filtrado con forma: público, golpe, roce, viento. */
function noise(at: number, length: number, gain: number, from: number, to = from, opts: { type?: BiquadFilterType; q?: number; wet?: number; pink?: boolean; attack?: number; points?: [number, number][] } = {}) {
  const source = ctx!.createBufferSource();
  const filter = ctx!.createBiquadFilter();
  const g = ctx!.createGain();
  const start = ctx!.currentTime + at;
  source.buffer = opts.pink ? pinkBuffer! : noiseBuffer!;
  source.loop = true;
  filter.type = opts.type ?? 'bandpass';
  filter.Q.value = opts.q ?? 0.8;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + length);
  g.gain.setValueAtTime(0.0001, start);
  if (opts.points) {
    // Curva de volumen a medida: [momento relativo 0-1, volumen relativo]
    for (const [t, v] of opts.points) g.gain.linearRampToValueAtTime(Math.max(0.0001, gain * v), start + length * t);
  } else {
    g.gain.exponentialRampToValueAtTime(gain, start + (opts.attack ?? length * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, start + length);
  }
  source.connect(filter).connect(g);
  out(g, opts.wet ?? 0);
  source.start(start, Math.random() * 1.5);
  source.stop(start + length + 0.05);
}

/** El público: varias bandas de voz a la vez, cada una con su forma. */
function crowd(at: number, length: number, gain: number, points: [number, number][], pitch = 1) {
  for (const [f, q, share] of [[420, 1.4, 1], [850, 1.8, 0.8], [1700, 2.2, 0.45], [260, 1, 0.6]] as const) {
    noise(at, length, gain * share, f * pitch, f * pitch * 1.06, { q, pink: true, wet: 0.5, points });
  }
}

const SOUNDS: Record<Sound, () => void> = {
  // Un toque discreto, como el de los botones de un móvil
  tap: () => {
    noise(0, 0.03, 0.12, 3200, 2600, { type: 'bandpass', q: 1.2, attack: 0.002 });
    tone(1250, 0, 0.04, 0.05, 'sine', 900);
  },
  // Silbato de árbitro: tono agudo con el trino de la bolita y el soplido
  whistle: () => {
    for (const [at, length] of [[0, 0.14], [0.2, 0.55]]) {
      const o = tone(3050, at, length, 0.09, 'sine', undefined, 0.35, { attack: 0.015, hold: length - 0.08 });
      const lfo = ctx!.createOscillator();
      const depth = ctx!.createGain();
      lfo.frequency.value = 34;
      depth.gain.value = 140;
      lfo.connect(depth).connect(o.frequency);
      lfo.start(ctx!.currentTime + at);
      lfo.stop(ctx!.currentTime + at + length + 0.05);
      tone(6100, at, length, 0.012, 'sine', undefined, 0.2, { attack: 0.015, hold: length - 0.08 });
      noise(at, length, 0.05, 3000, 3000, { q: 3, attack: 0.01 });
    }
  },
  // El golpeo: un "tum" grave con el chasquido del cuero
  kick: () => {
    tone(140, 0, 0.16, 0.6, 'sine', 48, 0.2);
    noise(0, 0.05, 0.4, 1800, 700, { type: 'lowpass', q: 0.7, attack: 0.002, wet: 0.3 });
  },
  // Gol: rugido que estalla, se mantiene y se va apagando, con el eco del estadio
  goal: () => {
    crowd(0, 3.2, 0.55, [[0.05, 1], [0.35, 0.85], [0.7, 0.45], [1, 0.0001]]);
    noise(0, 0.25, 0.25, 4000, 1500, { q: 0.6, attack: 0.01, wet: 0.4 });
  },
  // Parada: "¡uuuh!" de la grada y el golpe en los guantes
  save: () => {
    noise(0, 0.08, 0.35, 900, 400, { type: 'lowpass', attack: 0.003 });
    crowd(0.05, 1.5, 0.4, [[0.15, 0.9], [0.4, 1], [1, 0.0001]], 1.15);
  },
  // Fallo: lamento que cae
  miss: () => {
    crowd(0, 1.6, 0.38, [[0.12, 1], [0.5, 0.6], [1, 0.0001]], 0.8);
  },
  correct: () => {
    bell(784, 0, 0.18);
    bell(1175, 0.09, 0.16);
  },
  // Error: dos golpecitos graves y suaves, que avisan sin molestar
  wrong: () => {
    tone(196, 0, 0.16, 0.22, 'triangle', 170, 0.15);
    tone(147, 0.12, 0.24, 0.22, 'triangle', 125, 0.15);
  },
  // Carta: el roce al sacarla y un brillo
  card: () => {
    noise(0, 0.28, 0.22, 900, 6000, { type: 'highpass', q: 0.5, attack: 0.08 });
    [1568, 2093, 2637].forEach((f, i) => bell(f, 0.16 + i * 0.06, 0.06, 0.4));
  },
  // La presentación de la plantilla: retumbo del túnel, fogonazo y entrada de cada estrella
  rumble: () => {
    noise(0, 2.2, 0.5, 70, 180, { type: 'lowpass', q: 0.7, pink: true, wet: 0.4 });
    tone(48, 0, 2, 0.3, 'sine', 62, 0.3, { attack: 0.4 });
  },
  flare: () => {
    noise(0, 0.9, 0.45, 400, 7000, { type: 'bandpass', q: 0.6, wet: 0.5, attack: 0.5 });
    tone(65, 0.6, 0.8, 0.4, 'sine', 40, 0.4);
    [523, 784, 1047, 1568].forEach((f, i) => bell(f, 0.62 + i * 0.03, 0.06, 0.5));
  },
  reveal: () => {
    noise(0, 0.45, 0.3, 3000, 300, { q: 0.7, wet: 0.4 });
    tone(82, 0.1, 0.5, 0.35, 'sine', 50, 0.3);
  },
};

export function play(sound: Sound) {
  if (!ctx || ctx.state !== 'running' || levels().sfx === 0) return;
  SOUNDS[sound]();
}

/** Ambiente de estadio: murmullo de grada que sube y baja despacio, sin música enlatada. */
function ambience(context: AudioContext, bus: GainNode) {
  const nodes: AudioScheduledSourceNode[] = [];
  const mix = context.createGain();
  mix.gain.value = 0;
  mix.gain.setTargetAtTime(1, context.currentTime, 1.5);
  mix.connect(bus);
  for (const [f, q, gain, rate] of [[300, 0.9, 0.5, 0.07], [700, 1.3, 0.3, 0.11], [1500, 2, 0.12, 0.05]] as const) {
    const source = context.createBufferSource();
    source.buffer = pinkBuffer!;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = f;
    filter.Q.value = q;
    const g = context.createGain();
    g.gain.value = gain;
    // Oleadas lentas, como una grada que comenta la jugada
    const lfo = context.createOscillator();
    const depth = context.createGain();
    lfo.frequency.value = rate;
    depth.gain.value = gain * 0.45;
    lfo.connect(depth).connect(g.gain);
    source.connect(filter).connect(g).connect(mix);
    source.start(0, Math.random() * 2);
    lfo.start();
    nodes.push(source, lfo);
  }
  return () => {
    mix.gain.setTargetAtTime(0, context.currentTime, 0.3);
    setTimeout(() => nodes.forEach((n) => n.stop()), 1200);
  };
}
