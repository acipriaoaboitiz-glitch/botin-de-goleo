/* Puntos fantasy comprobados contra tres actas reales de esta temporada (recortadas). */
import { describe, expect, it } from 'vitest';
import fallado from './actas/penalti-fallado.json';
import parado from './actas/penalti-parado.json';
import roja from './actas/roja.json';
import { bonusFor, breakdownFor, readSummary, totalOf, type Performance, type Position } from './stats';

const position = (_: string, onPitch: string): Position =>
  onPitch === 'G' ? 'POR' : /B|^CD/.test(onPitch) ? 'DEF' : /M/.test(onPitch) ? 'MED' : 'DEL';

const read = (acta: unknown) => {
  const rows = readSummary(acta, position).rows;
  return (id: string) => rows.find((r) => r.id === id)!;
};
const labels = (row: { breakdown: { label: string; points: number }[] }) =>
  row.breakdown.map((l) => `${l.label.split(' (')[0]} ${l.points}`);

const base: Performance = {
  position: 'DEF', minutes: 90, goals: 0, assists: 0, ownGoals: 0, yellow: 0, red: 0,
  penaltiesSaved: 0, penaltiesMissed: 0, conceded: 1, saves: 0, shotsOnTarget: 0,
};

describe('reglas fantasy', () => {
  it('distingue jugar de jugar más de 60 minutos', () => {
    expect(totalOf(breakdownFor({ ...base, minutes: 60 }))).toBe(1);
    expect(totalOf(breakdownFor({ ...base, minutes: 61 }))).toBe(2);
    expect(breakdownFor({ ...base, minutes: 0, goals: 1 })).toEqual([]);
  });

  it('puntúa el gol según el puesto', () => {
    const goal = (p: Position) => breakdownFor({ ...base, position: p, goals: 1 }).find((l) => l.label === 'Gol')!.points;
    expect([goal('POR'), goal('DEF'), goal('MED'), goal('DEL')]).toEqual([6, 6, 5, 4]);
  });

  it('da portería a cero solo con más de 60 minutos', () => {
    const clean = (p: Position, minutes: number) =>
      breakdownFor({ ...base, position: p, minutes, conceded: 0 }).find((l) => l.label === 'Portería a cero')?.points ?? 0;
    expect([clean('POR', 90), clean('DEF', 90), clean('MED', 90), clean('DEL', 90), clean('DEF', 60)]).toEqual([4, 4, 1, 0, 0]);
  });

  it('una expulsión cuenta -3 sin sumar las amarillas', () => {
    expect(labels({ breakdown: breakdownFor({ ...base, yellow: 2, red: 1 }) })).toEqual(['Más de 60 minutos 2', 'Doble amarilla -3']);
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
    expect(labels(bellingham)).toEqual(['Más de 60 minutos 2', 'Asistencia 3', 'Tarjeta roja -3', 'Rendimiento 1']);
    expect(bellingham.points).toBe(3);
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

  it('solo puntúa a quien ha pisado el campo', () => {
    const sheet = readSummary(roja, position);
    expect(sheet.completed).toBe(true);
    expect(sheet.rows.length).toBeLessThanOrEqual(32);
    expect(sheet.rows.every((r) => r.minutes > 0 && r.minutes <= 90)).toBe(true);
    expect(readSummary({}, position)).toEqual({ completed: false, rows: [] });
  });
});
