/** Las categorías de una carta según su nivel (60 a 99): de 80 en adelante, todas de oro. */
export type Level = 'bronze' | 'silver' | 'gold';

export const levelOf = (rating: number): Level => (rating >= 80 ? 'gold' : rating >= 71 ? 'silver' : 'bronze');

/** El nivel de una plantilla: media con pesos (el capitán cuenta doble, el banquillo y la reserva a medias). */
export function squadLevel(entries: { rating: number; weight: number }[]): number {
  const total = entries.reduce((a, e) => a + e.weight, 0);
  return total ? Math.round(entries.reduce((a, e) => a + e.rating * e.weight, 0) / total) : 0;
}
