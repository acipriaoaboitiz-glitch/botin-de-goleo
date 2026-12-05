/*
 * La promo Once del Año: el 4-3-3 que eligió el dueño de la app, con la media de la carta de siempre
 * de cada uno el 5 de diciembre de 2026. No es un premio ni una lista oficial.
 */
import { ONCE_MAX, onceRating, withListPromo } from '../logic/promo';
import type { GamePlayer } from './pools';

export const ONCE: Record<string, number> = {
  '217092': 89, // POR Gianluigi Donnarumma
  '240233': 89, // LD Achraf Hakimi
  '277385': 87, // DFC William Saliba
  '157892': 90, // DFC Virgil van Dijk
  '290591': 87, // LI Nuno Mendes
  '288897': 89, // MC Vitinha
  '250465': 89, // MC Pedri
  '291281': 90, // MCO Jude Bellingham
  '362150': 89, // ED Lamine Yamal
  '253989': 90, // DC Erling Haaland
  '231388': 91, // EI Kylian Mbappé
};

export const withOnce = (players: GamePlayer[]) => withListPromo(players, 'once', ONCE, onceRating, ONCE_MAX);
