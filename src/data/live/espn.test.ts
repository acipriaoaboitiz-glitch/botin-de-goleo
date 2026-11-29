import { describe, expect, it } from 'vitest';
import { currentRound, type Fixture } from '../fixtures';
import { teamIdByName } from '../teams';
import { layoutLineup, newGoals, parseScoreboard, parseSummary, placeOf, toPlayerEvents, type LiveMatch } from './espn';
import { applyLive } from './league';
import { pickCutout, sameName } from './sportsdb';
import { nextDelay } from './useLiveFootballData';

const ESPN_NAMES = [
  'Alavés', 'Athletic Club', 'Atlético Madrid', 'Barcelona', 'Celta Vigo', 'Deportivo', 'Elche', 'Espanyol', 'Getafe',
  'Levante', 'Málaga', 'Osasuna', 'Racing Santander', 'Rayo Vallecano', 'Real Betis', 'Real Madrid', 'Real Sociedad',
  'Sevilla', 'Valencia', 'Villarreal',
];

const payload = (state: string, completed: boolean, name = 'STATUS_SECOND_HALF') => ({
  events: [{
    id: '1',
    date: '2026-11-28T20:00Z',
    status: { displayClock: "67'", type: { name, state, completed } },
    competitions: [{
      competitors: [
        { homeAway: 'home', score: '1', team: { id: '3751', displayName: 'Elche' } },
        { homeAway: 'away', score: '2', team: { id: '1068', displayName: 'Atlético Madrid' } },
      ],
      details: [
        { scoringPlay: true, clock: { displayValue: "12'" }, team: { id: '1068' }, athletesInvolved: [{ displayName: 'A' }] },
        { scoringPlay: true, ownGoal: true, clock: { displayValue: "30'" }, team: { id: '1068' }, athletesInvolved: [{ displayName: 'B' }] },
        { scoringPlay: true, penaltyKick: true, clock: { displayValue: "50'" }, team: { id: '3751' }, athletesInvolved: [{ displayName: 'C' }] },
        { yellowCard: true, clock: { displayValue: "55'" }, team: { id: '3751' }, athletesInvolved: [{ displayName: 'D' }] },
      ],
    }],
  }],
});

describe('marcador en directo', () => {
  it('reconoce los 20 equipos con los nombres de ESPN', () => {
    const ids = ESPN_NAMES.map(teamIdByName);
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(20);
  });

  it('lee marcador, minuto y goles', () => {
    const [m] = parseScoreboard(payload('in', false));
    expect(m).toMatchObject({ home: 'elc', away: 'atm', state: 'in', completed: false, score: [1, 2], minute: "67'" });
    expect(m.events.map((e) => e.kind)).toEqual(['gol', 'propia', 'penalti', 'amarilla']);
    expect(parseScoreboard(payload('in', false, 'STATUS_HALFTIME'))[0].minute).toBe('Descanso');
  });

  it('apunta el gol en propia al jugador del rival', () => {
    const events = toPlayerEvents(parseScoreboard(payload('post', true))[0]);
    expect(events[1]).toMatchObject({ label: 'B', team: 'elc', ownGoals: 1, goals: 0 });
  });

  it('solo avisa de gol si el marcador sube durante el partido', () => {
    const [m] = parseScoreboard(payload('in', false));
    const before: Record<string, LiveMatch> = { 'elc-atm': { ...m, score: [1, 1] } };
    expect(newGoals(before, { 'elc-atm': m })).toEqual(['elc-atm']);
    expect(newGoals({}, { 'elc-atm': m })).toEqual([]);
    expect(newGoals({ 'elc-atm': m }, { 'elc-atm': m })).toEqual([]);
  });

  it('consulta más a menudo cuando hay partido', () => {
    const [m] = parseScoreboard(payload('in', false));
    const now = new Date('2026-11-28T20:30Z').getTime();
    expect(nextDelay([m], now)).toBe(20_000);
    expect(nextDelay([{ ...m, state: 'pre', kickoff: '2026-11-28T20:35:00.000Z' }], now)).toBe(30_000);
    expect(nextDelay([{ ...m, state: 'post' }], now)).toBe(300_000);
  });

  it('no da por final un partido que aún se juega', () => {
    const fixture = { id: 'x', round: 14, date: '2026-11-29', home: 'elc', away: 'atm' } as Fixture;
    const [playing] = parseScoreboard(payload('in', false));
    const [done] = parseScoreboard(payload('post', true));
    expect(applyLive([fixture], { 'elc-atm': playing })[0]).toMatchObject({ score: undefined, live: { score: [1, 2] } });
    expect(applyLive([fixture], { 'elc-atm': done })[0]).toMatchObject({ score: [1, 2] });
  });
});

describe('alineaciones', () => {
  const positions = ['G', 'RB', 'CD-R', 'CD-L', 'LB', 'DM', 'CM-R', 'AM-R', 'AM', 'AM-L', 'F'];
  const summary = parseSummary({
    rosters: [{
      formation: '4-2-3-1',
      team: { displayName: 'Elche' },
      roster: positions.map((abbreviation, i) => ({
        starter: true, jersey: String(i + 1), athlete: { displayName: `J${i}` }, position: { abbreviation },
        stats: [{ name: 'totalGoals', value: i === 10 ? 2 : 0 }],
      })),
    }],
    boxscore: { teams: [
      { statistics: [{ name: 'possessionPct', displayValue: '41.5' }] },
      { statistics: [{ name: 'possessionPct', displayValue: '58.5' }] },
    ] },
  });

  it('lee once, dorsales, goles y posesión', () => {
    expect(summary.lineups[0].players).toHaveLength(11);
    expect(summary.lineups[0].players[10]).toMatchObject({ number: 11, role: 'DEL', goals: 2 });
    expect(summary.stats).toEqual([{ label: 'Posesión', home: 41.5, away: 58.5, suffix: '%' }]);
  });

  it('coloca portero abajo, delantero arriba y cada banda en su lado', () => {
    const placed = layoutLineup(summary.lineups[0]);
    const at = (position: string) => placed.find((p) => p.player.position === position)!;
    expect(placed).toHaveLength(11);
    expect(at('G').y).toBeGreaterThan(at('LB').y);
    expect(at('F').y).toBeLessThan(at('AM').y);
    expect(at('LB').x).toBeLessThan(at('RB').x);
    expect(at('AM-L').x).toBeLessThan(at('AM-R').x);
    expect(placeOf('LWB').depth).toBe(1);
  });
});

describe('retratos', () => {
  const result = (strTeam: string, strPlayer: string) => ({ strSport: 'Soccer', strTeam, strPlayer, strCutout: `https://x/${strPlayer}.png` });

  it('exige el mismo club, para no poner la cara de otra persona', () => {
    expect(pickCutout([result('Karpaty', 'Pablo García')], { name: 'Pablo García', team: 'bet' })).toBeUndefined();
    expect(pickCutout([result('Barcelona', 'Joan García Pons')], { name: 'Joan García', team: 'bar' })).toContain('Joan');
  });

  it('compara nombres por palabras completas', () => {
    expect(sameName('Pedri', 'Pedrinho')).toBe(false);
    expect(sameName('Iñaki Williams', 'Iñaki Williams (footballer)')).toBe(true);
  });
});

describe('jornada actual', () => {
  it('no se queda en una jornada antigua por un partido aplazado', () => {
    const of = (round: number, ...dates: string[]) => dates.map((date) => ({ round, date }) as Fixture);
    const fixtures = [
      ...of(8, '2026-10-10', '2026-10-11', '2026-10-12', '2026-12-09'),
      ...of(14, '2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30'),
      ...of(15, '2026-12-05', '2026-12-06'),
    ];
    expect(currentRound(fixtures, new Date('2026-11-29T12:00Z'))).toBe(14);
    expect(currentRound(fixtures, new Date('2026-12-03T12:00Z'))).toBe(15);
  });
});
