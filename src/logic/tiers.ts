/** Las cinco categorías de una carta según su nivel (60 a 99). Las usan el Draft y Carrera. */
export type Level = 'bronze' | 'silver' | 'platinum' | 'gold' | 'top';

export const levelOf = (rating: number): Level =>
  rating >= 90 ? 'top' : rating >= 86 ? 'gold' : rating >= 80 ? 'platinum' : rating >= 71 ? 'silver' : 'bronze';

/** Cuánto pesa cada liga: no es lo mismo ser el mejor de la Premier que el mejor de otra liga menor. */
const LEAGUE: Record<string, number> = { 'eng.1': 1, 'fra.1': -1, 'tur.1': -3, 'ksa.1': -3 };

/**
 * El nivel de un jugador, de 58 a 99, según lo conocido que es dentro de su liga (`share`: 0 el más
 * conocido, 1 el menos). Casi nadie pasa de 90 y los 94 son excepcionales; las leyendas, todas de 95 para arriba.
 */
export function ratingOf(share: number, group: string, legend: boolean): number {
  const p = 1 - Math.min(1, Math.max(0, share));
  if (legend) return 95 + Math.round(4 * p ** 3);
  return Math.min(94, Math.max(58, Math.round(63 + 13 * p + 18 * p ** 14 + (LEAGUE[group] ?? 0))));
}

/** El nivel de una plantilla: media con pesos (el capitán cuenta doble, el banquillo y la reserva a medias). */
export function squadLevel(entries: { rating: number; weight: number }[]): number {
  const total = entries.reduce((a, e) => a + e.weight, 0);
  return total ? Math.round(entries.reduce((a, e) => a + e.rating * e.weight, 0) / total) : 0;
}
