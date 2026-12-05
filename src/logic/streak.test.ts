import { describe, expect, it } from 'vitest';
import { enter, NO_ENTRY, prizeOf, slotOf, WEEK } from './streak';

describe('racha de entrar', () => {
  it('el primer día empieza en uno y no se recoge dos veces', () => {
    const first = enter(NO_ENTRY, '2026-12-04')!;
    expect(first).toEqual({ day: '2026-12-04', streak: 1 });
    expect(enter(first, '2026-12-04')).toBeUndefined();
  });

  it('un día seguido suma, aunque cambie el mes o el año', () => {
    expect(enter({ day: '2026-11-30', streak: 3 }, '2026-12-01')?.streak).toBe(4);
    expect(enter({ day: '2026-12-31', streak: 9 }, '2027-01-01')?.streak).toBe(10);
  });

  it('saltarse un día vuelve a empezar y atrasar el reloj no da premio', () => {
    expect(enter({ day: '2026-12-01', streak: 5 }, '2026-12-04')?.streak).toBe(1);
    expect(enter({ day: '2026-12-04', streak: 5 }, '2026-12-03')).toBeUndefined();
  });

  it('los premios dan la vuelta cada semana y el sobre de oro cae el séptimo', () => {
    expect(WEEK).toHaveLength(7);
    expect(prizeOf(7)).toEqual({ pack: 'gold' });
    expect(prizeOf(8)).toEqual(prizeOf(1));
    expect(slotOf(15)).toBe(0);
  });
});
