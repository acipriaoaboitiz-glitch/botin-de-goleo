/*
 * Monedas y cartas, guardadas en el servidor: desde el navegador no se pueden tocar.
 * El servidor pone los precios de los sobres, no deja ganar más de unas pocas monedas de golpe (según
 * cómo se ganen) ni más deprisa de lo que se gana jugando, y el sobre del día solo se abre una vez.
 * Además revisa qué cartas caben en cada sobre (en los baratos no hay leyendas ni ídolos, y por suerte
 * solo salen unas pocas al día) y solo devuelve monedas por las repetidas que de verdad ya tenías. Aquí se guarda una copia
 * para enseñarla al momento, pero manda lo que diga el servidor.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { hasServer, rpc } from './server';
import type { Session } from './session';
import { onStored, readStored, writeStored } from './storage';

export interface Wallet {
  coins: number;
  /** Todas las ganadas: dan el nivel */
  earned: number;
  cards: string[];
  /** El día en que se abrió el último sobre del día */
  dailyPack?: string | null;
  /** Los sobres ganados y sin abrir: 'champion', 'runner', 'semi' y 'gift:<sobre>' */
  packs?: Record<string, number>;
  /** Las repetidas guardadas: cuántas copias de más de cada carta */
  dupes?: Record<string, number>;
  /** Los SBC hechos hoy, cuántas veces cada uno */
  sbc?: Record<string, number>;
}

/** Guardar las repetidas en vez de venderlas solas al abrir (por defecto, sí) */
export const KEEP_KEY = 'repetidos-guardar';
export const keepDupes = () => readStored<boolean>(KEEP_KEY, true);

/** Por qué se ganan: el servidor pone a cada forma su tope */
export type EarnReason = 'game' | 'online' | 'mission' | 'chain' | 'draft' | 'streak';

const EMPTY: Wallet = { coins: 0, earned: 0, cards: [] };
let state: { owner?: string; wallet: Wallet; ready: boolean } = { wallet: EMPTY, ready: false };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

const session = () => readStored<Session | null>('session', null);

function set(owner: string, wallet: Wallet) {
  // Solo si sigue siendo la misma cuenta
  if (session()?.id !== owner) return;
  state = { owner, wallet, ready: true };
  emit();
}

let loading: Promise<void> | undefined;
/** Pide la cartera al servidor (una vez por cuenta, y al volver a la app) */
export function refreshWallet() {
  const me = session();
  if (!me || !hasServer) {
    state = { wallet: EMPTY, ready: true };
    emit();
    return Promise.resolve();
  }
  if (state.owner !== me.id) {
    state = { owner: me.id, wallet: EMPTY, ready: false };
    emit();
  }
  loading ??= rpc<Wallet>('botin_wallet', { p_token: me.token })
    .then((w) => {
      set(me.id, w);
      moveLocalPacks();
    })
    .catch(() => undefined)
    .finally(() => (loading = undefined));
  return loading;
}

let started = false;
function start() {
  if (started) return;
  started = true;
  void refreshWallet();
  // Al cambiar de cuenta, la cartera de la nueva
  let owner = session()?.id;
  onStored(() => {
    const now = session()?.id;
    if (now === owner) return;
    owner = now;
    void refreshWallet();
  });
  document.addEventListener('visibilitychange', () => !document.hidden && void refreshWallet());
}

export function useWallet() {
  useEffect(start, []);
  const now = useSyncExternalStore(subscribe, () => state);
  return { ...now.wallet, ready: now.ready, signedIn: !!session() };
}

/** Suma monedas. Se ve al momento y el servidor las guarda, sin topes */
export async function earn(amount: number, reason: EarnReason = 'game') {
  const me = session();
  const n = Math.round(amount);
  if (!me || !hasServer || n <= 0) return;
  state = { ...state, wallet: { ...state.wallet, coins: state.wallet.coins + n, earned: state.wallet.earned + n } };
  emit();
  try {
    const w = await rpc<Wallet>('botin_earn', { p_token: me.token, p_amount: n, p_reason: reason });
    set(me.id, w);
  } catch {
    void refreshWallet();
  }
}

/** Abre un sobre en el servidor: cobra su precio, guarda las cartas y devuelve lo de las repetidas. Falla con el motivo. */
export async function openOnServer(pack: string, cards: string[], back = 0, gift?: string) {
  const me = session();
  if (!me || !hasServer) throw new Error('Inicia sesión primero');
  const keep = keepDupes();
  set(me.id, await rpc<Wallet>('botin_open', { p_token: me.token, p_pack: pack, p_cards: cards, p_back: keep ? 0 : Math.round(back), p_gift: gift ?? null, p_keep: keep }));
}

/** Vende repetidas (una copia por cada vez que salga en la lista). Falla con el motivo. */
export async function sellDupes(cards: string[], value: number) {
  const me = session();
  if (!me || !hasServer) throw new Error('Inicia sesión primero');
  set(me.id, await rpc<Wallet>('botin_sell_dupes', { p_token: me.token, p_cards: cards, p_value: Math.round(value) }));
}

/** Entrega una plantilla a un SBC: se gastan las cartas (primero las repetidas) y el sobre va a Mis sobres. */
export async function submitSbc(id: string, cards: string[]) {
  const me = session();
  if (!me || !hasServer) throw new Error('Inicia sesión primero');
  set(me.id, await rpc<Wallet>('botin_sbc', { p_token: me.token, p_sbc: id, p_cards: cards }));
}

/** Lo que se gana en sobres va a la cuenta: el servidor lo apunta (con sus topes) */
async function packCall(name: string, args: Record<string, unknown>) {
  const me = session();
  if (!me || !hasServer) return;
  try {
    set(me.id, await rpc<Wallet>(name, { p_token: me.token, ...args }));
  } catch {
    void refreshWallet();
  }
}
/** El premio en cartas de un torneo del draft */
export const grantPrize = (kind: 'champion' | 'runner' | 'semi') => packCall('botin_prize', { p_kind: kind });
/** Sobres regalados por misiones y racha */
export const grantGifts = (packs: string[]) => (packs.length ? packCall('botin_gift', { p_packs: packs }) : Promise.resolve());

/** Una vez: los sobres que se guardaban en el dispositivo pasan a la cuenta */
export async function migratePacks(local: Record<string, number>) {
  if (!Object.values(local).some((n) => n > 0)) return;
  await packCall('botin_migrate_packs', { p_packs: local });
}

/** Los sobres ganados que se guardaban en el dispositivo (versiones de antes): a la cuenta, una vez */
function moveLocalPacks() {
  const local: Record<string, number> = {
    champion: readStored<number>('draft-premios', 0),
    runner: readStored<number>('draft-premios-final', 0),
    semi: readStored<number>('draft-premios-semi', 0),
  };
  for (const id of readStored<string[]>('racha-sobres', [])) local[`gift:${id}`] = (local[`gift:${id}`] ?? 0) + 1;
  if (!Object.values(local).some((n) => n > 0)) return;
  for (const key of ['draft-premios', 'draft-premios-final', 'draft-premios-semi']) writeStored(key, 0);
  writeStored('racha-sobres', []);
  void migratePacks(local);
}
