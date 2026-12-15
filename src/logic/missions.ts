/*
 * Las misiones del día del draft: tres metas que cambian cada día (jugadores de un país en el once,
 * química y valoración del equipo) y un extra si un mismo draft cumple las tres. Cada una se cobra una vez al día.
 */
import { seeded } from '../lib/core';

export type MissionId = 'nation' | 'chemistry' | 'rating';

export interface Mission {
  id: MissionId;
  target: number;
  coins: number;
  /** El país que se pide, en inglés como en los jugadores */
  nation?: string;
}

/** Extra por cumplir las tres con el mismo draft */
export const ALL_BONUS = 400;

/** Los países que más salen en los sobres, con cuántos se piden en el once: hay que buscarlos, pero salen */
export const MISSION_NATIONS: [string, number][] = [['Spain', 5], ['France', 4], ['Brazil', 3], ['England', 5], ['Italy', 3], ['Germany', 4], ['Netherlands', 2]];
const CHEMISTRY = [85, 90, 95];
const RATING = [87, 88, 89];

/** Las de un día ("2026-12-05"): las mismas para todos y todo el día */
export function dailyMissions(day: string): Mission[] {
  // Un país distinto cada día, dando la vuelta en una semana
  const turn = Math.floor(Date.parse(`${day}T12:00:00Z`) / 86_400_000);
  const [nation, wanted] = MISSION_NATIONS[turn % MISSION_NATIONS.length];
  const rng = seeded(`misiones:${day}`);
  const chemistry = Math.floor(rng() * CHEMISTRY.length);
  let rating = Math.floor(rng() * RATING.length);
  // Las dos más duras a la vez no se piden
  if (chemistry === CHEMISTRY.length - 1 && rating === RATING.length - 1) rating--;
  return [
    { id: 'nation', nation, target: wanted, coins: 200 },
    { id: 'chemistry', target: CHEMISTRY[chemistry], coins: 120 },
    { id: 'rating', target: RATING[rating], coins: 120 },
  ];
}

/** Lo que miran las misiones de un draft */
export interface Side {
  /** El país de cada titular */
  nations: (string | null)[];
  chemistry: number;
  rating: number;
}

export const valueOf = (mission: Mission, side: Side) =>
  mission.id === 'nation' ? side.nations.filter((n) => n === mission.nation).length
    : mission.id === 'chemistry' ? side.chemistry : side.rating;

export const meets = (mission: Mission, side: Side) => valueOf(mission, side) >= mission.target;

/** Lo ya cobrado, y de qué día */
export interface MissionLog {
  day: string;
  done: (MissionId | 'all')[];
}

export const NO_MISSIONS: MissionLog = { day: '', done: [] };

/** Lo cobrado hoy: lo de otro día ya no cuenta */
export const doneOn = (log: MissionLog, day: string) => (log.day === day ? log.done : []);

/** Cobra lo que un draft terminado cumple y aún no se había cobrado hoy */
export function claim(log: MissionLog, day: string, side: Side): { log: MissionLog; coins: number; fresh: (MissionId | 'all')[] } {
  const missions = dailyMissions(day);
  const done = doneOn(log, day);
  const fresh: (MissionId | 'all')[] = missions.filter((m) => !done.includes(m.id) && meets(m, side)).map((m) => m.id);
  let coins = missions.reduce((total, m) => total + (fresh.includes(m.id) ? m.coins : 0), 0);
  if (!done.includes('all') && missions.every((m) => meets(m, side))) {
    fresh.push('all');
    coins += ALL_BONUS;
  }
  return { log: fresh.length ? { day, done: [...done, ...fresh] } : log, coins, fresh };
}
