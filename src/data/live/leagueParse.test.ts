import { describe, expect, it } from 'vitest';
import { parseBoard, parseLeaders, parseRoster, parseStandings, weekOf } from './leagueParse';

const board = {
  events: [{
    id: '9',
    date: '2026-11-28T15:00Z',
    status: { type: { state: 'post', completed: true } },
    competitions: [{
      venue: { fullName: 'Anfield' },
      competitors: [
        { homeAway: 'home', score: '2', team: { id: '364', displayName: 'Liverpool', abbreviation: 'LIV', color: 'd11317', logo: 'https://x/364.png' } },
        { homeAway: 'away', score: '0', team: { id: '360', displayName: 'Manchester United', shortDisplayName: 'Man Utd', color: 'da020e' } },
      ],
    }],
  }],
};

const entry = (id: string, rank: number, note?: { color: string; description: string }) => ({
  team: { id },
  note,
  stats: [
    { name: 'rank', value: rank },
    { name: 'gamesPlayed', value: 11 },
    { name: 'points', value: 30 - rank },
    { name: 'pointDifferential', value: 5 },
  ],
});

describe('otras ligas', () => {
  it('saca equipos con la liga delante, su escudo y su estadio', () => {
    const { teams, matches } = parseBoard(board, 'eng.1');
    expect(teams.map((t) => t.id)).toEqual(['eng.1:364', 'eng.1:360']);
    expect(teams[0]).toMatchObject({ name: 'Liverpool', colors: ['#d11317', '#64748b'], logo: 'https://x/364.png' });
    // Los nombres largos usan la forma corta
    expect(teams[1].name).toBe('Man Utd');
    expect(matches[0]).toMatchObject({ home: 'eng.1:364', away: 'eng.1:360', completed: true, score: [2, 0], venue: 'Anfield' });
  });

  it('ordena la tabla y arregla los colores de las zonas', () => {
    const rows = parseStandings({
      children: [{
        standings: {
          entries: [
            entry('2', 2, { color: '##B5E7CE', description: 'Europa League' }),
            entry('1', 1, { color: '#81D6AC', description: 'Champions League' }),
            entry('3', 3, { color: '#abc123', description: 'Zona nueva' }),
            entry('4', 4),
          ],
        },
      }],
    }, 'tur.1');
    expect(rows.map((r) => r.team)).toEqual(['tur.1:1', 'tur.1:2', 'tur.1:3', 'tur.1:4']);
    expect(rows[0].zone).toEqual({ color: '#81D6AC', label: 'Champions' });
    expect(rows[1].zone).toEqual({ color: '#B5E7CE', label: 'Europa' });
    expect(rows[2].zone?.label).toBe('Zona nueva');
    expect(rows[3].zone).toBeUndefined();
  });

  it('lee goleadores y plantillas', () => {
    const leaders = parseLeaders({
      stats: [{ name: 'goalsLeaders', leaders: [{ value: 9, athlete: { id: '1', displayName: 'A', team: { id: '382' } } }, { value: 3, athlete: { id: '2' } }] }],
    }, 'eng.1');
    expect(leaders).toEqual([{ id: '1', name: 'A', team: 'eng.1:382', goals: 9 }]);
    expect(parseRoster({ athletes: [{ id: '5', displayName: 'B', jersey: '13', position: { abbreviation: 'G' } }] }))
      .toEqual([{ id: '5', name: 'B', role: 'POR', no: 13 }]);
  });

  it('agrupa por semanas de lunes a domingo en hora de Madrid', () => {
    expect(weekOf('2026-11-29T20:00Z')).toBe('2026-11-23');
    // Domingo por la noche en UTC ya es lunes en Madrid
    expect(weekOf('2026-11-29T23:30Z')).toBe('2026-11-30');
  });
});
