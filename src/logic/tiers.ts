/**
 * Las categorías de una carta. Las cartas normales solo son de bronce, plata u oro según su media;
 * 'platinum' y 'top' quedan para las rarezas de la carta de Carrera.
 */
export type Level = 'bronze' | 'silver' | 'platinum' | 'gold' | 'top';

export const levelOf = (rating: number): 'bronze' | 'silver' | 'gold' => (rating >= 80 ? 'gold' : rating >= 71 ? 'silver' : 'bronze');

/** El nivel de una plantilla: media con pesos (el capitán cuenta doble, el banquillo y la reserva a medias). */
export function squadLevel(entries: { rating: number; weight: number }[]): number {
  const total = entries.reduce((a, e) => a + e.weight, 0);
  return total ? Math.round(entries.reduce((a, e) => a + e.rating * e.weight, 0) / total) : 0;
}
