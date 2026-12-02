/** Las cinco categorías de una carta según su nivel (60 a 99). Las usan el Draft y Carrera. */
export type Level = 'bronze' | 'silver' | 'platinum' | 'gold' | 'top';

export const levelOf = (rating: number): Level =>
  rating >= 90 ? 'top' : rating >= 86 ? 'gold' : rating >= 80 ? 'platinum' : rating >= 71 ? 'silver' : 'bronze';
