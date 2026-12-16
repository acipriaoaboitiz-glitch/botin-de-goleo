/** Leyendas e ídolos no lucen el escudo de ningún club: llevan el suyo. */
import { isLegend } from '../data/pools';

export type Special = 'legend' | 'idol';

export const specialOf = (p: { id: string; idol?: number }): Special | undefined => {
  if (p.idol) return 'idol';
  if (isLegend(p.id)) return 'legend';
  return p.id.startsWith('ido:') ? 'idol' : undefined;
};
