/* Una partida de adivinar: la del día (se guarda y no se repite) o libre. */
import { useState } from 'react';
import { today } from './arcade';
import { seeded, type Rng } from './core';
import { useStored } from './storage';

export interface Round {
  day: string;
  target: string;
  guesses: string[];
  /** Los que hubo que saltar hoy porque su foto no cargaba */
  skipped?: string[];
}

const NONE: Round = { day: '', target: '', guesses: [] };

/** `draw` debe elegir de una lista siempre en el mismo orden, para que con los mismos datos salga el mismo. */
export function useRound(key: string, daily: boolean, draw: (rng: Rng, not: string[]) => string, exists: (id: string) => boolean) {
  const day = today();
  const [saved, setSaved] = useStored<Round>(`daily-${key}`, NONE);
  const [free, setFree] = useState<Round>(() => ({ day, target: draw(Math.random, []), guesses: [] }));
  const ofTheDay = (skipped: string[]): Round => ({ day, target: draw(seeded(`${day}-${key}`), skipped), guesses: [], skipped });
  // Si el guardado ya no está en la lista, se reparte otro
  const round = !daily ? free : saved.day === day && exists(saved.target) ? saved : ofTheDay(saved.day === day ? saved.skipped ?? [] : []);
  const guess = (value: string) => (daily ? setSaved : setFree)({ ...round, guesses: [...round.guesses, value] });
  const next = () => setFree({ day, target: draw(Math.random, [free.target]), guesses: [] });
  /** El de ahora no se puede enseñar: se pasa al siguiente. */
  const skip = () => (daily ? setSaved(ofTheDay([...(round.skipped ?? []), round.target])) : next());
  return { target: round.target, guesses: round.guesses, guess, next, skip };
}
