/** Las cinco categorías de una carta según su nivel (60 a 99). Las usan el Draft y Carrera. */
export type Level = 'bronze' | 'silver' | 'platinum' | 'gold' | 'top';

export const levelOf = (rating: number): Level =>
  rating >= 90 ? 'top' : rating >= 86 ? 'gold' : rating >= 80 ? 'platinum' : rating >= 71 ? 'silver' : 'bronze';

/** El nivel de una plantilla: media con pesos (el capitán cuenta doble, el banquillo y la reserva a medias). */
export function squadLevel(entries: { rating: number; weight: number }[]): number {
  const total = entries.reduce((a, e) => a + e.weight, 0);
  return total ? Math.round(entries.reduce((a, e) => a + e.rating * e.weight, 0) / total) : 0;
}
