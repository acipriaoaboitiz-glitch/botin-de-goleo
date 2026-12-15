/*
 * El progreso guardado en el dispositivo (mi equipo, draft a medias, misiones, sobres, récords…)
 * se copia en la cuenta. Cada cosa lleva la hora de su último cambio y gana la más reciente:
 * al abrir la app en otro dispositivo se baja lo nuevo y se sube lo que falte.
 */
import { hasServer, rpc } from './server';
import type { Session } from './session';
import { applyRemote, onStored, onWrite, readStored, storedKeys, writeStored } from './storage';

type Entry = { v: unknown; t: number };
type Save = Record<string, Entry>;

/** Lo que es de este dispositivo y no de la cuenta */
const LOCAL = new Set([
  'session', 'invitado', 'league', 'draft-pestana', 'draft-tienda', 'filtro', 'juegos-modo', 'settings',
  'avisos', 'avisos-vistos', 'portraits', 'sync-times', 'sync-owner', 'presentacion',
]);
export const syncable = (key: string, value?: unknown) => {
  if (LOCAL.has(key)) return false;
  // Copias de datos descargados (calendario, clubes…): llevan `at` y `data`
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const keys = Object.keys(value);
    if (keys.length === 2 && keys.includes('at') && keys.includes('data')) return false;
  }
  return true;
};

const raw = (key: string): unknown => {
  try {
    const text = localStorage.getItem('botin:v1:' + key);
    return text === null ? undefined : JSON.parse(text);
  } catch {
    return undefined;
  }
};

const session = () => readStored<Session | null>('session', null);
const times = () => readStored<Record<string, number>>('sync-times', {});
const setTimes = (next: Record<string, number>) => writeStored('sync-times', next);

let pulledFor: string | undefined;
let pulling: Promise<void> | undefined;
const queue = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(flush, 1500);
}

async function flush() {
  const me = session();
  if (!me || pulledFor !== me.id || !queue.size) return;
  const keys = [...queue];
  queue.clear();
  const t = times();
  const data: Save = {};
  for (const k of keys) data[k] = { v: raw(k) ?? null, t: t[k] ?? 1 };
  try {
    await rpc('botin_save_put', { p_token: me.token, p_data: data });
  } catch {
    keys.forEach((k) => queue.add(k));
    timer = setTimeout(flush, 15_000);
  }
}

/** Baja lo de la cuenta y sube lo que aquí es más nuevo */
export function pull() {
  const me = session();
  if (!me || !hasServer) return Promise.resolve();
  pulling ??= (async () => {
    // Otra cuenta en este dispositivo: manda lo que ya tenga guardado esa cuenta
    const owner = readStored<string | null>('sync-owner', null);
    if (owner && owner !== me.id) setTimes({});
    writeStored('sync-owner', me.id);
    const server = await rpc<Save>('botin_save_get', { p_token: me.token });
    if (session()?.id !== me.id) return;
    const t = { ...times() };
    for (const [k, e] of Object.entries(server ?? {})) {
      if (!syncable(k) || !e || typeof e !== 'object') continue;
      if ((e.t ?? 0) > (t[k] ?? 0)) {
        applyRemote(k, e.v === null ? undefined : e.v);
        t[k] = e.t;
      }
    }
    setTimes(t);
    pulledFor = me.id;
    for (const k of storedKeys()) {
      if (!syncable(k, raw(k))) continue;
      if (!server?.[k] || (t[k] ?? 1) > (server[k].t ?? 0)) queue.add(k);
    }
    if (queue.size) schedule();
  })()
    .catch(() => undefined)
    .finally(() => (pulling = undefined));
  return pulling;
}

let started = false;
export function startCloud() {
  if (started || !hasServer) return;
  started = true;
  onWrite((key) => {
    if (!syncable(key)) return;
    const me = session();
    if (!me || pulledFor !== me.id) return; // hasta bajar lo de la cuenta, manda la cuenta
    setTimes({ ...times(), [key]: Date.now() });
    queue.add(key);
    schedule();
  });
  let last = session()?.id;
  onStored(() => {
    const id = session()?.id;
    if (id === last) return;
    last = id;
    pulledFor = undefined;
    if (id) void pull();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void pull();
    else void flush();
  });
  window.addEventListener('pagehide', () => void flush());
  void pull();
}
