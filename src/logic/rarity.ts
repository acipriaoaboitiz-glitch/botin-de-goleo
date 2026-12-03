/** Las rarezas de tu carta de Carrera: cuanto más sube la media, más rara es. */
export const RARITIES = [
  { id: 'bronze', from: 0, metal: 'bronze', color: '#d08a52' },
  { id: 'silver', from: 60, metal: 'silver', color: '#cbd5e1' },
  { id: 'gold', from: 70, metal: 'gold', color: '#f5b73b' },
  { id: 'onyx', from: 77, metal: 'onyx', color: '#ffd766' },
  { id: 'star', from: 83, metal: 'platinum', color: '#34e0a1' },
  { id: 'elite', from: 87, metal: 'top', color: '#ff4d6a' },
  { id: 'legend', from: 91, metal: 'legend', color: '#a78bfa' },
  { id: 'goat', from: 95, metal: 'goat', color: '#ff8ad4' },
] as const;

export type Rarity = (typeof RARITIES)[number];

export const rarityIndex = (ovr: number) => RARITIES.reduce((at, r, i) => (ovr >= r.from ? i : at), 0);
export const rarityOf = (ovr: number): Rarity => RARITIES[rarityIndex(ovr)];
/** La siguiente rareza; ninguna si ya tienes la mejor. */
export const nextRarity = (ovr: number): Rarity | undefined => RARITIES[rarityIndex(ovr) + 1];
