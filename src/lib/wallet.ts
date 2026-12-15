/*
 * Monedas y cartas, guardadas en el servidor: desde el navegador no se pueden tocar.
 * El servidor pone los precios de los sobres, no deja ganar más de 60.000 monedas de golpe
 * ni más de 200.000 al día, y el sobre del día solo se abre una vez.
 * Además revisa qué cartas caben en cada sobre (en los baratos no hay leyendas ni ídolos, y por suerte
 * solo salen unas pocas al día) y solo devuelve monedas por las repetidas que de verdad ya tenías. Aquí se guarda una copia
 * para enseñarla al momento, pero manda lo que diga el servidor.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { hasServer, rpc } from './server';
import type { Session } from './session';
import { onStored, readStored } from './storage';

export interface Wallet {
  coins: number;
  /** Todas las ganadas: dan el nivel */
  earned: number;
  cards: string[];
  /** El día en que se abrió el último sobre del día */
  dailyPack?: string | null;
}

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
    .then((w) => set(me.id, w))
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

/** Suma monedas. Se ve al momento y el servidor confirma (con sus límites) */
export async function earn(amount: number) {
  const me = session();
  const n = Math.round(amount);
  if (!me || !hasServer || n <= 0) return;
  state = { ...state, wallet: { ...state.wallet, coins: state.wallet.coins + n, earned: state.wallet.earned + n } };
  emit();
  try {
    set(me.id, await rpc<Wallet>('botin_earn', { p_token: me.token, p_amount: n }));
  } catch {
    void refreshWallet();
  }
}

/** Abre un sobre en el servidor: cobra su precio, guarda las cartas y devuelve lo de las repetidas. Falla con el motivo. */
export async function openOnServer(pack: string, cards: string[], back = 0) {
  const me = session();
  if (!me || !hasServer) throw new Error('Inicia sesión primero');
  set(me.id, await rpc<Wallet>('botin_open', { p_token: me.token, p_pack: pack, p_cards: cards, p_back: Math.round(back) }));
}
