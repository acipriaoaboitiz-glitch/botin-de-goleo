/*
 * La grada que anima, el gol, el «uyyy» y los toques de botones y cartas los fabrica
 * scripts/sonidos.py; el silbato, el chut, la parada y los aplausos son grabaciones (autores en
 * data/sounds.ts). Los avisos se fabrican aquí con Web Audio, igual que el repuesto de una
 * grabación que no ha llegado. El contexto se crea con el primer toque, como exigen los navegadores.
 *
 * La grada solo suena en los partidos (penaltis, faltas...). En el draft, el fantasy y la porra no
 * hay estadio: solo los toques, y el rugido de gol cuando sale una carta grande.
 */
import { getSettings } from './settings';
import { onStored } from './storage';

export type Sound =
  | 'tap' | 'whistle' | 'goal' | 'correct' | 'wrong' | 'card' | 'pick' | 'rumble' | 'flare' | 'reveal'
  | 'kick' | 'save' | 'miss' | 'denied' | 'applause' | 'sparkle';

let ctx: AudioContext | undefined;
let sfxBus: GainNode | undefined;
/** Envío a la reverberación: lo que tenga que sonar con un poco de sala */
let roomSend: GainNode | undefined;
let noiseBuffer: AudioBuffer | undefined;
let pinkBuffer: AudioBuffer | undefined;

const FILES = {
  ambiente: new URL('../assets/sonidos/ambiente.mp3', import.meta.url).href,
  gol: new URL('../assets/sonidos/gol.mp3', import.meta.url).href,
  parada: new URL('../assets/sonidos/parada.mp3', import.meta.url).href,
  silbato: new URL('../assets/sonidos/silbato.mp3', import.meta.url).href,
  chut: new URL('../assets/sonidos/chut.mp3', import.meta.url).href,
  aplausos: new URL('../assets/sonidos/aplausos.mp3', import.meta.url).href,
  uy: new URL('../assets/sonidos/uy.mp3', import.meta.url).href,
  boton: new URL('../assets/sonidos/boton.wav', import.meta.url).href,
  carta: new URL('../assets/sonidos/carta.wav', import.meta.url).href,
  sobre: new URL('../assets/sonidos/sobre.wav', import.meta.url).href,
  fichaje: new URL('../assets/sonidos/fichaje.wav', import.meta.url).href,
};
type Clip = keyof typeof FILES;
const clips: Partial<Record<Clip, AudioBuffer>> = {};
const asked = new Set<Clip>();
/** Lo que está sonando de cada grabación, para que dos rugidos no se amontonen */
const playing: Partial<Record<Clip, GainNode>> = {};
/** Cuántos partidos están pidiendo ambiente */
let fans = 0;
let bed: { bus: GainNode; stop: () => void } | undefined;

function levels() {
  const s = getSettings();
  const master = s.muted ? 0 : s.volume / 100;
  return { sfx: master * (s.sfx / 100) };
}

/** Aplica los volúmenes y enciende o apaga el ambiente. */
export function syncAudio() {
  if (!ctx || !sfxBus) return;
  const { sfx } = levels();
  sfxBus.gain.setTargetAtTime(sfx, ctx.currentTime, 0.02);
  syncCrowd();
}

/** La grada de fondo: solo durante un partido, con el volumen de los efectos. */
function syncCrowd() {
  const { sfx } = levels();
  const bus = fans > 0 && sfx > 0 ? sfxBus! : undefined;
  if (bed && bed.bus !== bus) {
    bed.stop();
    bed = undefined;
  }
  if (!bus || bed) return;
  const buffer = clips.ambiente;
  if (!buffer) return load('ambiente');
  const source = ctx!.createBufferSource();
  const g = ctx!.createGain();
  source.buffer = buffer;
  source.loop = true;
  g.gain.value = 0;
  g.gain.setTargetAtTime(0.42, ctx!.currentTime, 0.8);
  source.connect(g).connect(bus);
  source.start();
  bed = {
    bus,
    stop: () => {
      g.gain.setTargetAtTime(0, ctx!.currentTime, 0.25);
      source.stop(ctx!.currentTime + 1.2);
    },
  };
}

/** Pide el ambiente de estadio mientras dura un partido; devuelve cómo soltarlo. */
export function stadium(): () => void {
  fans++;
  syncAudio();
  return () => {
    fans--;
    syncAudio();
  };
}

/** Trae una grabación la primera vez. Con ahorro de datos no se descarga ninguna. */
function load(name: Clip) {
  if (!ctx || asked.has(name) || getSettings().saver) return;
  asked.add(name);
  fetch(FILES[name])
    .then((res) => {
      if (!res.ok) throw new Error(String(res.status));
      return res.arrayBuffer();
    })
    .then((data) => ctx!.decodeAudioData(data))
    .then((buffer) => {
      clips[name] = name === 'ambiente' ? seamless(buffer) : buffer;
      if (name === 'ambiente') syncAudio();
    })
    // Sin red o sin poder leerla: se intentará otra vez más tarde
    .catch(() => asked.delete(name));
}

/** Para que el bucle no dé un salto, el final se funde con el principio. */
function seamless(buffer: AudioBuffer, fade = 1.5) {
  const rate = buffer.sampleRate;
  // Los bordes de un MP3 traen un poco de silencio
  const edge = Math.floor(rate * 0.1);
  const cross = Math.floor(rate * fade);
  const length = buffer.length - edge * 2 - cross;
  if (length <= cross) return buffer;
  const loop = ctx!.createBuffer(buffer.numberOfChannels, length, rate);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const from = buffer.getChannelData(c).subarray(edge, buffer.length - edge);
    const to = loop.getChannelData(c);
    to.set(from.subarray(0, length));
    for (let i = 0; i < cross; i++) {
      const k = i / cross;
      to[i] = from[i] * Math.sqrt(k) + from[length + i] * Math.sqrt(1 - k);
    }
  }
  return loop;
}

/** Toca una grabación; falso si aún no está, y entonces suena la fabricada. */
function sample(name: Clip, gain: number, at = 0): boolean {
  const buffer = clips[name];
  if (!buffer) {
    load(name);
    return false;
  }
  if (at < 0.1) playing[name]?.gain.setTargetAtTime(0, ctx!.currentTime, 0.05);
  const source = ctx!.createBufferSource();
  const g = ctx!.createGain();
  source.buffer = buffer;
  g.gain.value = gain;
  source.connect(g);
  out(g);
  source.start(ctx!.currentTime + at);
  playing[name] = g;
  return true;
}


/** Eco de una sala: ruido que se apaga enseguida, distinto en cada oído. */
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
    sfxBus.connect(limiter);
    const room = ctx.createConvolver();
    room.buffer = impulse(ctx, 1);
    roomSend = ctx.createGain();
    roomSend.gain.value = 0.22;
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
    (['silbato', 'chut', 'gol', 'parada', 'aplausos', 'uy', 'boton', 'carta', 'sobre', 'fichaje'] as const).forEach(load);
    onStored(syncAudio);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void ctx?.suspend();
      else void ctx?.resume();
    });
    syncAudio();
  }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
}

/** Salida de un sonido: seco y, si `wet`, también con eco de sala. */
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

/** Una nota redonda y corta, como de marimba: la fundamental y su octava, que se apaga antes. */
function pluck(freq: number, at: number, gain: number, length = 0.35, wet = 0.15) {
  tone(freq, at, length, gain, 'sine', undefined, wet, { attack: 0.008 });
  tone(freq * 2, at, length * 0.35, gain * 0.18, 'sine', undefined, wet, { attack: 0.008 });
}

/** Ruido filtrado: un roce, un golpe, un soplido. */
function noise(at: number, length: number, gain: number, from: number, to = from, opts: { type?: BiquadFilterType; q?: number; wet?: number; pink?: boolean; attack?: number } = {}) {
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
  g.gain.exponentialRampToValueAtTime(gain, start + (opts.attack ?? length * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(g);
  out(g, opts.wet ?? 0);
  source.start(start, Math.random() * 1.5);
  source.stop(start + length + 0.05);
}

/**
 * Un toque de la interfaz. Si aún no ha llegado se calla, mejor que sonar distinto la primera vez;
 * solo con ahorro de datos, que no descarga nada, suena el fabricado.
 */
function click(name: Clip, gain: number, made: () => void) {
  if (!sample(name, gain) && getSettings().saver) made();
}

// Notas, de grave a agudo
const C3 = 130.8, DS4 = 311.1, G4 = 392, A4 = 440, C5 = 523.3, E5 = 659.3, G5 = 784, B5 = 987.8, C6 = 1046.5, E6 = 1318.5;

const SOUNDS: Record<Sound, () => void> = {
  // Un botón
  tap: () => click('boton', 0.3, () => tone(620, 0, 0.055, 0.07, 'sine', 460, 0, { attack: 0.004 })),
  // Silbato de árbitro: dos pitidos, el corto y el largo
  whistle: () => {
    if (sample('silbato', 0.25)) {
      sample('silbato', 0.32, 0.6);
      return;
    }
    for (const [at, length] of [[0, 0.12], [0.18, 0.42]]) {
      const o = tone(2700, at, length, 0.05, 'sine', undefined, 0.2, { attack: 0.02, hold: length - 0.08 });
      const lfo = ctx!.createOscillator();
      const depth = ctx!.createGain();
      lfo.frequency.value = 30;
      depth.gain.value = 90;
      lfo.connect(depth).connect(o.frequency);
      lfo.start(ctx!.currentTime + at);
      lfo.stop(ctx!.currentTime + at + length + 0.05);
      noise(at, length, 0.015, 2700, 2700, { q: 4, attack: 0.02 });
    }
  },
  // El golpeo al balón
  kick: () => {
    // En un partido la grada contiene el aliento y sube con el disparo
    if (fans > 0) noise(0, 0.9, 0.09, 500, 900, { type: 'bandpass', q: 0.6, pink: true, wet: 0.4, attack: 0.5 });
    if (sample('chut', 0.85)) return;
    tone(130, 0, 0.13, 0.45, 'sine', 55, 0.08, { attack: 0.003 });
    noise(0, 0.04, 0.16, 1100, 500, { type: 'lowpass', q: 0.7, attack: 0.002 });
  },
  // Gol o gran carta: el estadio que estalla; sin la grabación, una fanfarria corta
  goal: () => {
    if (sample('gol', 0.8)) return;
    pluck(C5, 0, 0.14, 0.3);
    pluck(E5, 0.11, 0.14, 0.3);
    pluck(G5, 0.22, 0.14, 0.3);
    for (const note of [C6, G5, E5]) pluck(note, 0.36, 0.11, 0.9, 0.3);
    tone(C3, 0.36, 0.7, 0.2, 'sine', undefined, 0.15, { attack: 0.02 });
  },
  // Parada: el golpe en los guantes y la grada que salta
  save: () => {
    tone(115, 0, 0.14, 0.4, 'sine', 60, 0.08, { attack: 0.003 });
    if (!sample('parada', 0.5, 0.05)) pluck(A4, 0.1, 0.1, 0.3);
  },
  applause: () => {
    sample('aplausos', 0.7);
  },
  // Te la paran: el golpe en los guantes y el «uyyy» de la grada
  denied: () => {
    tone(115, 0, 0.14, 0.4, 'sine', 60, 0.08, { attack: 0.003 });
    if (!sample('uy', 0.7, 0.06)) pluck(DS4, 0.1, 0.1, 0.4);
  },
  // La mandas fuera o te marcan: «uyyy», nunca abucheos; sin él, dos notas que bajan
  miss: () => {
    if (sample('uy', 0.6)) return;
    pluck(G4, 0, 0.13, 0.3);
    pluck(DS4, 0.16, 0.13, 0.5);
  },
  correct: () => {
    pluck(E5, 0, 0.14);
    pluck(B5, 0.1, 0.12, 0.45);
  },
  // Error: dos golpecitos graves y suaves, que avisan sin molestar
  wrong: () => {
    tone(220, 0, 0.13, 0.16, 'triangle', 200);
    tone(165, 0.13, 0.2, 0.16, 'triangle', 150);
  },
  // Carta que se destapa o se mueve: un chasquido muy corto, para que cinco seguidas no cansen
  card: () => click('carta', 0.3, () => tone(440, 0, 0.11, 0.11, 'sine', 700, 0.08, { attack: 0.006 })),
  // Jugador fichado
  pick: () => click('fichaje', 0.45, () => pluck(E5, 0, 0.14)),
  // La presentación de la plantilla: un fondo grave que crece y el acorde de entrada
  rumble: () => {
    noise(0, 1.8, 0.2, 90, 160, { type: 'lowpass', q: 0.5, pink: true, wet: 0.2, attack: 0.9 });
    tone(55, 0, 1.7, 0.18, 'sine', 65, 0.15, { attack: 0.7 });
  },
  flare: () => {
    [C5, G5, C6, E6].forEach((note, i) => pluck(note, i * 0.07, 0.1, 0.7, 0.35));
    tone(C3, 0, 0.8, 0.2, 'sine', undefined, 0.2, { attack: 0.05 });
  },
  // Algo bueno fuera del estadio (fantasy, avisos): un brillo corto, sin grada
  sparkle: () => {
    [G5, C6, E6].forEach((note, i) => pluck(note, i * 0.06, 0.09, 0.5, 0.3));
  },
  // Se abre el sobre
  reveal: () => click('sobre', 0.55, () => pluck(C5, 0, 0.12)),
};

export function play(sound: Sound) {
  if (!ctx || ctx.state !== 'running' || levels().sfx === 0) return;
  SOUNDS[sound]();
}
