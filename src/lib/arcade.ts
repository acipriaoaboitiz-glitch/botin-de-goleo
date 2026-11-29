/* Lo que comparten los minijuegos: jugadores con cara real, monedas y récords. */
import { useCallback, useMemo } from 'react';
import { faceOf } from '../data/live/portraits';
import { currentStreak, NO_REWARDS, reward, type Rewards } from '../logic/arcade';
import { usePlayerList, type FPlayer } from './fantasy';
import { useStored } from './storage';

export const today = () => new Date().toLocaleDateString('sv-SE');

/** Todos los jugadores de la liga, y aparte los que tienen retrato. */
export function useGamePlayers() {
  const list = usePlayerList();
  const all = useMemo<FPlayer[]>(() => (list.data ?? []).filter((p) => p.active), [list.data]);
  const faces = useMemo(() => all.filter((p) => !!faceOf(p.id)), [all]);
  return { all, faces, loading: list.loading, error: list.error, reload: list.reload };
}

/** Monedas y racha diaria. Se guardan en este dispositivo y no dan ventaja en la porra ni en el fantasy. */
export function useRewards() {
  const [rewards, setRewards] = useStored<Rewards>('rewards', NO_REWARDS);
  const award = useCallback((coins: number) => setRewards((r) => reward(r, coins, today())), [setRewards]);
  return { coins: rewards.coins, streak: currentStreak(rewards, today()), playedToday: rewards.day === today(), award };
}

/** El mejor resultado de un juego. */
export function useBest(game: string) {
  const [best, setBest] = useStored<number>(`best-${game}`, 0);
  const offer = useCallback((value: number) => setBest((b) => Math.max(b, value)), [setBest]);
  return [best, offer] as const;
}
