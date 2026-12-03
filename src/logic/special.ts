/** Leyendas e ídolos no lucen el escudo de ningún club: llevan el suyo. */
export type Special = 'legend' | 'idol';

export const specialOf = (p: { id: string; idol?: number }): Special | undefined => {
  if (p.idol || p.id.startsWith('ido:')) return 'idol';
  return p.id.startsWith('leg:') ? 'legend' : undefined;
};
