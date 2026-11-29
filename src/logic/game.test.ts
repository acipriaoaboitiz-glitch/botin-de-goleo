import { describe, expect, it } from 'vitest';
import { parseCalendar, currentRound } from '../data/fixtures';
import { FORMATIONS, FORMATION_NAMES } from '../data/formations';
import { NATIONS, TOP_NATIONS } from '../data/nations';
import { SQUADS } from '../data/worldcups';
import { seeded } from '../lib/core';
import {
  canPick, findPlayers, nationOrder, openSlot, pointsFor, rollSquad, simulateRun, tryGuess,
  type Lineup, type Pick,
} from './game';

describe('porra', () => {
  it('puntúa por cercanía: 10, 7, 5, 3, 1 y 0', () => {
    expect(pointsFor([2, 1], [2, 1])).toBe(10);
    // ganador y misma diferencia
    expect(pointsFor([3, 1], [2, 0])).toBe(7);
    expect(pointsFor([1, 1], [0, 0])).toBe(7);
    // ganador y un solo gol de error
    expect(pointsFor([2, 1], [2, 0])).toBe(5);
    expect(pointsFor([2, 1], [3, 1])).toBe(5);
    // solo el ganador o el empate
    expect(pointsFor([1, 0], [4, 1])).toBe(3);
    expect(pointsFor([0, 1], [1, 3])).toBe(3);
    // falla el signo pero clava los goles de un equipo
    expect(pointsFor([2, 1], [2, 2])).toBe(1);
    expect(pointsFor([2, 1], [0, 1])).toBe(1);
    expect(pointsFor([2, 0], [1, 3])).toBe(0);
    expect(pointsFor(undefined, [2, 1])).toBe(0);
    expect(pointsFor([2, 1], undefined)).toBe(0);
  });

  it('el comodín duplica', () => {
    expect(pointsFor([2, 1], [2, 1], true)).toBe(20);
    expect(pointsFor([3, 1], [2, 0], true)).toBe(14);
    expect(pointsFor([2, 1], [2, 2], true)).toBe(2);
    expect(pointsFor([2, 0], [1, 3], true)).toBe(0);
  });

  it('lee el formato de openfootball y encuentra la jornada actual', () => {
    const fixtures = parseCalendar({
      matches: [
        { round: 'Matchday 1', date: '2026-08-16', team1: 'FC Barcelona', team2: 'Real Madrid CF', score: { ft: [1, 1] } },
        { round: 'Matchday 14', date: '2026-11-29', team1: 'Valencia CF', team2: 'CA Osasuna' },
        { round: 'Matchday 14', date: '2026-11-29', team1: 'Equipo Desconocido', team2: 'CA Osasuna' },
      ],
    });
    expect(fixtures).toHaveLength(2);
    expect(fixtures[0].score).toEqual([1, 1]);
    expect(currentRound(fixtures, new Date('2026-11-29T12:00:00Z'))).toBe(14);
    expect(parseCalendar(null)).toEqual([]);
  });
});

describe('minijuegos', () => {
  it('todas las formaciones tienen 11 huecos', () => {
    for (const name of FORMATION_NAMES) expect(FORMATIONS[name]).toHaveLength(11);
  });

  it('siempre se puede completar un once en cualquier formación', () => {
    for (const formation of FORMATION_NAMES) {
      for (let game = 0; game < 40; game++) {
        const rng = seeded(`${formation}-${game}`);
        const lineup: Lineup<Pick> = {};
        for (let i = 0; i < 11; i++) {
          const squad = rollSquad(formation, lineup, undefined, rng);
          const player = squad.players.find((p) => canPick(formation, lineup, p))!;
          lineup[openSlot(formation, lineup, player.role)!.id] = { ...player, squadId: squad.id };
        }
        expect(Object.keys(lineup)).toHaveLength(11);
      }
    }
  });

  it('simula 7 partidos con ganador', () => {
    const run = simulateRun(90, seeded('x'));
    expect(run).toHaveLength(7);
    for (const m of run) {
      if (m.score[0] === m.score[1]) expect(m.penalties).toBe(true);
      else expect(m.won).toBe(m.score[0] > m.score[1]);
    }
  });

  it('las valoraciones son números válidos', () => {
    for (const s of SQUADS) for (const p of s.players) expect(p.rating).toBeGreaterThan(50);
  });

  it('el reto diario es igual para la misma fecha y pide 11 países distintos', () => {
    const a = nationOrder('2026-11-29', false);
    expect(a).toEqual(nationOrder('2026-11-29', false));
    expect(new Set(a).size).toBe(11);
    expect(new Set(nationOrder(null, true)).size).toBe(11);
    for (const n of TOP_NATIONS) expect(NATIONS).toContain(n);
  });

  it('acepta apellidos sin tildes y rechaza lo que no toca', () => {
    expect(findPlayers('modric')[0].name).toBe('Luka Modrić');
    expect(findPlayers('de bruyne')[0].name).toBe('Kevin De Bruyne');
    expect(findPlayers('odegaard')[0].name).toBe('Martin Ødegaard');
    expect(findPlayers('de')).toEqual([]);
    expect(tryGuess('Messi', 'Argentina', {}).ok).toBe(true);
    expect(tryGuess('Messi', 'Brasil', {})).toMatchObject({ ok: false, reason: 'otro-pais' });
    expect(tryGuess('Pepito Pérez', 'Brasil', {})).toMatchObject({ ok: false, reason: 'desconocido' });
  });
});
