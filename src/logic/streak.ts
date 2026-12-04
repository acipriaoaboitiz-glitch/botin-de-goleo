/*
 * La racha de días entrando en la app: cada día seguido da un premio, en ciclos de una semana.
 * Saltarse un día la devuelve al principio. Es aparte de la racha de jugar a los minijuegos.
 */
import { previousDay } from './arcade';

export interface Entry {
  /** Último día en que se recogió, "2026-12-04" */
  day: string;
  /** Días seguidos hasta ese */
  streak: number;
}

export const NO_ENTRY: Entry = { day: '', streak: 0 };

export type Prize = { coins: number } | { pack: 'bronze' | 'silver' | 'gold' };

/** Lo de cada día de la semana: monedas y, a ratos, un sobre; el bueno, el séptimo */
export const WEEK: Prize[] = [{ coins: 20 }, { coins: 30 }, { pack: 'bronze' }, { coins: 40 }, { pack: 'silver' }, { coins: 60 }, { pack: 'gold' }];

/** Cómo queda la racha si se recoge hoy; nada si hoy ya está recogido (o el reloj ha ido hacia atrás) */
export function enter(current: Entry, day: string): Entry | undefined {
  if (current.day >= day) return undefined;
  return { day, streak: current.day === previousDay(day) ? current.streak + 1 : 1 };
}

/** El hueco de la semana (de 0 a 6) de un día de racha */
export const slotOf = (streak: number) => (Math.max(1, streak) - 1) % WEEK.length;

export const prizeOf = (streak: number) => WEEK[slotOf(streak)];
