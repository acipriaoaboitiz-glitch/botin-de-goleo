/*
 * Sonidos fabricados con Web Audio: no hay archivos que se puedan romper.
 * El contexto se crea con el primer toque, como exigen los navegadores.
 */
import { getSettings } from './settings';
import { onStored } from './storage';

export type Sound = 'tap' | 'whistle' | 'goal' | 'correct' | 'wrong' | 'card' | 'rumble' | 'flare' | 'reveal';

let ctx: AudioContext | undefined;
let sfxBus: GainNode | undefined;
let musicBus: GainNode | undefined;
let noiseBuffer: AudioBuffer | undefined;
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
  musicBus.gain.setTargetAtTime(music * 0.5, ctx.currentTime, 0.2);
  if (music > 0 && !stopMusic) stopMusic = ambience(ctx, musicBus);
  if (music === 0 && stopMusic) {
    stopMusic();
    stopMusic = undefined;
  }
}

/** Debe llamarse desde un toque del usuario. */
export function unlockAudio() {
  if (!ctx) {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return;
    ctx = new Context();
    sfxBus = ctx.createGain();
    musicBus = ctx.createGain();
    sfxBus.connect(ctx.destination);
    musicBus.connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    onStored(syncAudio);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void ctx?.suspend();
      else void ctx?.resume();
    });
    syncAudio();
  }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume();
}

function tone(freq: number, at: number, length: number, gain: number, type: OscillatorType = 'sine', slideTo?: number) {
  const o = ctx!.createOscillator();
  const g = ctx!.createGain();
  const start = ctx!.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + length);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + length);
  o.connect(g).connect(sfxBus!);
  o.start(start);
  o.stop(start + length + 0.02);
}

/** Soplo de ruido filtrado: público, golpe, roce. */
function noise(at: number, length: number, gain: number, from: number, to = from) {
  const source = ctx!.createBufferSource();
  const filter = ctx!.createBiquadFilter();
  const g = ctx!.createGain();
  const start = ctx!.currentTime + at;
  source.buffer = noiseBuffer!;
  filter.type = 'bandpass';
  filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + length);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + length * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(g).connect(sfxBus!);
  source.start(start);
  source.stop(start + length + 0.02);
}

const SOUNDS: Record<Sound, () => void> = {
  tap: () => tone(620, 0, 0.05, 0.18, 'triangle', 420),
  whistle: () => {
    for (const [at, length] of [[0, 0.16], [0.22, 0.5]]) {
      tone(2350, at, length, 0.16, 'square');
      tone(2420, at, length, 0.12, 'square');
    }
  },
  goal: () => {
    noise(0, 1.6, 0.9, 500, 1400);
    [392, 523, 659, 784].forEach((f, i) => tone(f, i * 0.11, 0.35, 0.22, 'sawtooth'));
  },
  correct: () => {
    tone(660, 0, 0.14, 0.25);
    tone(990, 0.11, 0.26, 0.25);
  },
  wrong: () => tone(220, 0, 0.28, 0.2, 'sawtooth', 130),
  card: () => {
    noise(0, 0.35, 0.35, 600, 5000);
    [880, 1320, 1760].forEach((f, i) => tone(f, 0.18 + i * 0.07, 0.22, 0.12));
  },
  // La presentación de la plantilla: retumbo del túnel, fogonazo y entrada de cada estrella
  rumble: () => {
    noise(0, 2.2, 0.7, 90, 220);
    tone(55, 0, 2, 0.35, 'sine', 70);
  },
  flare: () => {
    noise(0, 0.9, 0.8, 300, 7000);
    [262, 392, 523, 784].forEach((f) => tone(f, 0.08, 0.7, 0.12, 'sawtooth'));
  },
  reveal: () => {
    noise(0, 0.45, 0.5, 3000, 250);
    tone(98, 0.1, 0.45, 0.35, 'sine', 55);
  },
};

export function play(sound: Sound) {
  if (!ctx || ctx.state !== 'running' || levels().sfx === 0) return;
  SOUNDS[sound]();
}

/** Ambiente de estadio: murmullo grave y un acorde que cambia despacio. */
function ambience(context: AudioContext, out: GainNode) {
  const crowd = context.createBufferSource();
  crowd.buffer = noiseBuffer!;
  crowd.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const crowdGain = context.createGain();
  crowdGain.gain.value = 0.35;
  crowd.connect(filter).connect(crowdGain).connect(out);
  crowd.start();

  const chords = [[130.8, 196, 261.6], [110, 164.8, 261.6], [146.8, 220, 293.7], [98, 196, 246.9]];
  const padGain = context.createGain();
  padGain.gain.value = 0.07;
  padGain.connect(out);
  const voices = chords[0].map((f) => {
    const o = context.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    o.connect(padGain);
    o.start();
    return o;
  });
  let step = 0;
  const timer = setInterval(() => {
    step = (step + 1) % chords.length;
    voices.forEach((o, i) => o.frequency.setTargetAtTime(chords[step][i], context.currentTime, 0.6));
  }, 4000);

  return () => {
    clearInterval(timer);
    crowd.stop();
    voices.forEach((o) => o.stop());
  };
}
