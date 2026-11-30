/* Puntos fantasy comprobados contra tres actas reales de esta temporada (recortadas). */
import { describe, expect, it } from 'vitest';
import fallado from './actas/penalti-fallado.json';
import parado from './actas/penalti-parado.json';
import roja from './actas/roja.json';
import { bonusFor, breakdownFor, lineupOf, readSummary, totalOf, type Performance, type Position } from './stats';

const position = (_: string, onPitch: string): Position =>
  onPitch === 'G' ? 'POR' : /B|^CD/.test(onPitch) ? 'DEF' : /M/.test(onPitch) ? 'MED' : 'DEL';

const read = (acta: unknown) => {
  const rows = readSummary(acta, position).rows;
  return (id: string) => rows.find((r) => r.id === id)!;
};
const labels = (row: { breakdown: { label: string; points: number }[] }) =>
  row.breakdown.map((l) => `${l.label.split(' (')[0]} ${l.points}`);

const base: Performance = {
  position: 'DEF', minutes: 90, goals: 0, penaltyGoals: 0, assists: 0, keyPasses: 0, ownGoals: 0, yellow: 0, red: 0,
  penaltiesSaved: 0, penaltiesMissed: 0, penaltiesConceded: 0, conceded: 1, saves: 0, shotsOnTarget: 0,
  dribbles: 0, recoveries: 0, clearances: 0, turnovers: 0,
};

/** Lo que suma o resta una línea concreta. */
const line = (extra: Partial<Performance>, name: string) =>
  breakdownFor({ ...base, ...extra }).find((l) => l.label.split(' (')[0].split(' ×')[0] === name)?.points ?? 0;
const byPosition = (extra: Partial<Performance>, name: string) =>
  (['POR', 'DEF', 'MED', 'DEL'] as const).map((position) => line({ ...extra, position }, name));

describe('reglas fantasy', () => {
  it('un punto por jugar y dos más al llegar a 60 minutos', () => {
    expect(totalOf(breakdownFor({ ...base, minutes: 59 }))).toBe(1);
    expect(totalOf(breakdownFor({ ...base, minutes: 60 }))).toBe(3);
    expect(breakdownFor({ ...base, minutes: 0, goals: 1 })).toEqual([]);
  });

  it('puntúa el gol según el puesto, y el de penalti igual para todos', () => {
    expect(byPosition({ goals: 1 }, 'Gol')).toEqual([6, 5, 4, 3]);
    expect(byPosition({ goals: 1, penaltyGoals: 1 }, 'Gol de penalti')).toEqual([3, 3, 3, 3]);
    expect(byPosition({ goals: 1, penaltyGoals: 1 }, 'Gol')).toEqual([0, 0, 0, 0]);
  });

  it('da portería a cero desde los 60 minutos', () => {
    expect(byPosition({ conceded: 0 }, 'Portería a cero')).toEqual([4, 3, 1, 0]);
    expect(line({ conceded: 0, minutes: 59 }, 'Portería a cero')).toBe(0);
  });

  it('cuenta por tandas completas', () => {
    expect([1, 2, 5].map((shotsOnTarget) => line({ shotsOnTarget }, 'Tiros a puerta'))).toEqual([0, 1, 2]);
    expect([1, 4].map((dribbles) => line({ dribbles }, 'Regates'))).toEqual([0, 2]);
    expect([3, 7].map((saves) => line({ position: 'POR', saves }, 'Paradas'))).toEqual([1, 3]);
    expect([4, 11].map((recoveries) => line({ recoveries }, 'Recuperaciones'))).toEqual([0, 2]);
    expect(byPosition({ clearances: 7 }, 'Despejes')).toEqual([2, 2, 0, 0]);
    expect(byPosition({ conceded: 5 }, 'Goles encajados')).toEqual([-2, -2, 0, 0]);
    expect(byPosition({ turnovers: 17 }, 'Pérdidas')).toEqual([0, -1, -2, -2]);
  });

  it('pase clave, penaltis y goles en contra', () => {
    expect(line({ keyPasses: 3 }, 'Pase clave')).toBe(3);
    expect(line({ penaltiesSaved: 1 }, 'Penalti parado')).toBe(5);
    expect(line({ penaltiesMissed: 1 }, 'Penalti fallado')).toBe(-2);
    expect(line({ penaltiesConceded: 1 }, 'Penalti cometido')).toBe(-2);
    expect(line({ ownGoals: 1 }, 'Gol en propia')).toBe(-2);
    expect(line({ yellow: 1 }, 'Tarjeta amarilla')).toBe(-1);
  });

  it('una expulsión cuenta -3 sin sumar las amarillas', () => {
    expect(labels({ breakdown: breakdownFor({ ...base, yellow: 2, red: 1 }) })).toEqual(['Ha jugado 1', '60 minutos o más 2', 'Doble amarilla -3']);
  });

  it('el extra por rendimiento va de 0 a 4', () => {
    expect(bonusFor(base)).toBe(0);
    expect(bonusFor({ ...base, goals: 3, assists: 1 })).toBe(4);
  });
});

describe('lectura de actas reales', () => {
  it('expulsado: cuenta hasta la roja y conserva la asistencia', () => {
    const player = read(roja);
    const bellingham = player('291281');
    expect(bellingham.minutes).toBe(88);
    expect(labels(bellingham)).toEqual(['Ha jugado 1', '60 minutos o más 2', 'Asistencia 3', 'Tarjeta roja -3', 'Rendimiento 1']);
    expect(bellingham.points).toBe(4);
  });

  it('portería a cero solo por lo que pasó estando en el campo', () => {
    // Salió en el 64', antes del único gol que encajó su equipo
    expect(labels(read(roja)('106326'))).toContain('Portería a cero 1');
  });

  it('penalti parado: suma el portero rival y resta el lanzador; el gol en propia resta', () => {
    const player = read(parado);
    expect(labels(player('300926'))).toContain('Penalti parado 5');
    expect(labels(player('207236'))).toContain('Penalti fallado -2');
    expect(labels(player('262491'))).toContain('Gol en propia -2');
  });

  it('penalti fuera: resta al lanzador y no premia a ningún portero', () => {
    const rows = readSummary(fallado, position).rows;
    expect(labels(rows.find((r) => r.id === '362150')!)).toContain('Penalti fallado -2');
    expect(rows.some((r) => r.breakdown.some((l) => l.label === 'Penalti parado'))).toBe(false);
  });

  it('suma las estadísticas finas de cada jugador cuando se tienen', () => {
    const detail = { shotAssists: 3, goalAssists: 1, wonContest: 4, ballRecovery: 4, interceptions: 1, inaccuratePasses: 14, turnover: 3, penaltyKickConceded: 1 };
    const row = readSummary(roja, position, new Map([['291281', detail]])).rows.find((r) => r.id === '291281')!;
    // Dio una asistencia: de sus tres pases a tiro, dos no acabaron en gol
    expect(labels(row)).toEqual(expect.arrayContaining(['Pase clave ×2 2', 'Regates 2', 'Recuperaciones 1', 'Pérdidas -2', 'Penalti cometido -2']));
    expect(lineupOf(roja).some((p) => p.id === '291281' && p.team)).toBe(true);
  });

  it('solo puntúa a quien ha pisado el campo', () => {
    const sheet = readSummary(roja, position);
    expect(sheet.completed).toBe(true);
    expect(sheet.rows.length).toBeLessThanOrEqual(32);
    expect(sheet.rows.every((r) => r.minutes > 0 && r.minutes <= 90)).toBe(true);
    expect(readSummary({}, position)).toEqual({ completed: false, rows: [] });
  });
});
