/*
 * Ligas cuya presentación de plantilla está por ver. Se apunta al crear una liga
 * o unirse a ella y se borra al verla o saltarla; solo en este dispositivo.
 */
import { readStored, useStored, writeStored } from './storage';

const KEY = 'presentacion';
const NONE: string[] = [];

export function queueIntro(league: string) {
  const list = readStored<string[]>(KEY, NONE);
  if (!list.includes(league)) writeStored(KEY, [...list, league]);
}

export function useIntroQueue() {
  const [list, save] = useStored<string[]>(KEY, NONE);
  return {
    pending: (league: string) => list.includes(league),
    done: (league: string) => save((prev) => prev.filter((x) => x !== league)),
  };
}
