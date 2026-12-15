/*
 * "Mis sobres": los que has ganado y aún no has abierto (racha diaria, misiones y torneo del draft).
 * Los regalados van en una lista; los del torneo, en sus contadores; los player pick comprados a
 * medio abrir, en otra lista. Todo se abre desde la tienda, en la pestaña Mis sobres.
 */
import { readStored, writeStored } from './storage';

/** Los sobres regalados sin abrir: ids de sobre ('bronze', 'silver', 'gold'…) */
export const GIFTS_KEY = 'racha-sobres';
/** Los player pick comprados que aún no has elegido */
export const PICKS_KEY = 'draft-picks-pendientes';

/** Mete sobres regalados en Mis sobres */
export function giftPacks(ids: string[]) {
  if (!ids.length) return;
  writeStored(GIFTS_KEY, [...readStored<string[]>(GIFTS_KEY, []), ...ids]);
}
