/*
 * "Mis sobres": los que has ganado y aún no has abierto (racha diaria, misiones y torneo del draft).
 * Se guardan en tu cuenta, en el servidor: no se pueden inventar desde el navegador. Los player pick
 * comprados a medio abrir van en una lista de este dispositivo (se pagan al elegir la carta).
 */
import { grantGifts, useWallet } from './wallet';

/** Antes se guardaban aquí: se pasan a la cuenta una vez */
export const GIFTS_KEY = 'racha-sobres';
/** Los player pick comprados que aún no has elegido */
export const PICKS_KEY = 'draft-picks-pendientes';

/** Mete sobres regalados en Mis sobres */
export function giftPacks(ids: string[]) {
  void grantGifts(ids);
}

const GIFT_ORDER = ['stars', 'elite', 'gold', 'silver', 'bronze'];
/** Los regalados sin abrir, uno por sobre (los mejores primero) */
export function useGifts(): string[] {
  const { packs } = useWallet();
  return GIFT_ORDER.flatMap((id) => Array<string>(Math.max(0, packs?.[`gift:${id}`] ?? 0)).fill(id));
}
/** Los premios del torneo sin abrir */
export function usePrizeCount(kind: 'champion' | 'runner' | 'semi') {
  const { packs } = useWallet();
  return Math.max(0, packs?.[kind] ?? 0);
}
