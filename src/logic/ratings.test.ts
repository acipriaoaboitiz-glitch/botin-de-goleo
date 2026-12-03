import { describe, expect, it } from 'vitest';
import type { GamePlayer } from '../data/pools';
import { seeded } from '../lib/core';
import { CAPTAIN_ODDS, cardName, clubBonus, computedRating, drawPack, knownRating, ratingsFor, UNKNOWN_MAX } from './ratings';

let n = 0;
const player = (over: Partial<GamePlayer> = {}): GamePlayer => ({
  id: String(n++), team: 'eng.1:1', name: `Jugador ${n}`, position: 'DEL', number: null, value: 0, points: 0,
  played: 5, goals: 0, assists: 0, minutes: 0, suspended: false, active: true, nation: null, ...over,
});

describe('medias del draft', () => {
  it('las figuras llevan la suya, aunque cambien las tildes', () => {
    expect(knownRating('Kylian Mbappé', 'DEL')).toBe(91);
    expect(knownRating('Kylian Mbappe', 'DEL')).toBe(91);
    expect(knownRating('Kenan Yıldız', 'DEL')).toBe(83);
  });

  it('dos que se llaman igual se distinguen por el puesto', () => {
    expect(knownRating('Vitinha', 'MED')).toBe(89);
    expect(knownRating('Vitinha', 'DEL')).toBeUndefined();
  });

  it('el resto se compara con los de su puesto: un portero titular no es de bronce por no marcar', () => {
    const keeper = player({ position: 'POR', played: 13 });
    const scorer = player({ goals: 12, played: 13 });
    const list = [keeper, scorer, ...Array.from({ length: 10 }, (_, i) => player({ position: 'POR', played: i })), ...Array.from({ length: 10 }, (_, i) => player({ goals: i, played: i }))];
    const ratings = ratingsFor(list, () => 'Burnley');
    expect(ratings.get(keeper.id)).toBe(ratings.get(scorer.id));
    expect(ratings.get(keeper.id)).toBeGreaterThanOrEqual(75);
  });

  it('nadie fuera de la lista se cuela entre las figuras', () => {
    expect(computedRating(1, 'eng.1', 'Man City')).toBe(UNKNOWN_MAX);
    expect(computedRating(0.5, 'ksa.1', 'Abha')).toBeLessThan(computedRating(0.5, 'eng.1', 'Hull City'));
    expect(clubBonus('Real Madrid')).toBeGreaterThan(clubBonus('Aston Villa'));
  });

  it('las leyendas, de 95 a 98 y las más grandes arriba', () => {
    const ratings = ratingsFor([player({ id: 'leg:pele' }), player({ id: 'leg:villa' }), player({ id: 'leg:otro' })], () => '');
    expect([ratings.get('leg:pele'), ratings.get('leg:villa'), ratings.get('leg:otro')]).toEqual([98, 95, 95]);
  });
});

describe('el nombre de la carta', () => {
  it('lleva el apellido como se le conoce', () => {
    expect(['Kevin De Bruyne', 'Virgil van Dijk', 'Marc-André ter Stegen', 'Pedri', 'Vinícius Júnior', 'Harry Kane', 'Giovanni Di Lorenzo'].map(cardName))
      .toEqual(['De Bruyne', 'van Dijk', 'ter Stegen', 'Pedri', 'Vinícius Jr', 'Kane', 'Di Lorenzo']);
  });

  it('el que no cabe sale como se le conoce', () => {
    expect(['Trent Alexander-Arnold', 'Sergej Milinković-Savić', 'Khvicha Kvaratskhelia', 'Raúl González', 'Callum Hudson-Odoi'].map(cardName))
      .toEqual(['Trent', 'Milinković', 'Kvara', 'Raúl', 'Hudson-Odoi']);
  });
});

describe('sobres', () => {
  const pool = [
    ...Array.from({ length: 60 }, (_, i) => player({ id: `n${i}`, goals: i })),
    player({ id: 'leg:pele' }),
  ];
  const rating = (p: GamePlayer) => (p.id.startsWith('leg:') ? 98 : 62 + p.goals / 2);

  it('da una carta por puesto, sin repetir', () => {
    const pack = drawPack(pool, rating, Array(5).fill('DEL'), new Set(), undefined, 0, seeded('a'));
    expect(new Set(pack.map((p) => p.id)).size).toBe(5);
    expect(pack.some((p) => p.id.startsWith('leg:'))).toBe(false);
  });

  it('el del capitán trae figuras', () => {
    const pack = drawPack(pool, rating, Array(5).fill('DEL'), new Set(), CAPTAIN_ODDS, 0, seeded('b'));
    expect(pack.every((p) => rating(p) >= 82)).toBe(true);
  });

  it('con leyenda segura, entra una', () => {
    const pack = drawPack(pool, rating, Array(5).fill('DEL'), new Set(), undefined, 1, seeded('c'));
    expect(pack.filter((p) => p.id.startsWith('leg:'))).toHaveLength(1);
  });
});
