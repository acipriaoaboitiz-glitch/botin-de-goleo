/* Lo que comparten los minijuegos: de dónde salen los jugadores, monedas y récords. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { COMPETITIONS, competitionByCode } from '../data/competitions';
import { photoOf, usePortraitVersion, useRetiredFaces } from '../data/live/portraits';
import { fame, groupOf, loadLegends, loadSquads, OTHER_LEAGUES, type GamePlayer } from '../data/pools';
import { rarity } from '../logic/modes';
import { currentStreak, NO_REWARDS, paid, reward, type Rewards } from '../logic/arcade';
import { earn, useWallet, type EarnReason } from './wallet';
import { usePlayerList } from './fantasy';
import { pickFresh, remember } from '../logic/fresh';
import { readStored, useStored, writeStored } from './storage';

export const today = () => new Date().toLocaleDateString('sv-SE');

/** 'todo', 'leyendas' o el código de una liga. */
export type Mode = string;

export function useMode(): [Mode, (mode: Mode) => void] {
  // La misma elección vale para el directo, la porra y los juegos
  const [stored, setMode] = useStored<Mode>('filtro', 'todo');
  const valid = stored === 'todo' || stored === 'leyendas' || COMPETITIONS.some((c) => c.code === stored);
  return [valid ? stored : 'todo', setMode];
}

export const modeName = (mode: Mode, all: string, legends: string) =>
  mode === 'todo' ? all : mode === 'leyendas' ? legends : competitionByCode(mode).name;

/** Lo ya descargado se guarda para no repetirlo al cambiar de juego. */
const cache = new Map<string, Promise<GamePlayer[]>>();
function load(source: string): Promise<GamePlayer[]> {
  let found = cache.get(source);
  if (!found) {
    found = (source === 'leyendas' ? loadLegends() : loadSquads(source)).then((r) => r.players);
    found.catch(() => cache.delete(source));
    cache.set(source, found);
  }
  return found;
}

/** 'actual' son todos los de esta temporada, sin leyendas. */
const sourcesOf = (mode: Mode) =>
  mode === 'todo' ? [...OTHER_LEAGUES, 'leyendas'] : mode === 'actual' ? OTHER_LEAGUES : mode === 'esp.1' ? [] : [mode];

/**
 * Los jugadores del modo elegido, y aparte los que tienen retrato. LaLiga viene
 * del servidor del fantasy; el resto, de los archivos de la app.
 */
export function useGamePlayers(chosen?: Mode) {
  const [stored] = useMode();
  const mode = chosen ?? stored;
  const spain = mode === 'todo' || mode === 'actual' || mode === 'esp.1';
  const list = usePlayerList();
  const [extra, setExtra] = useState<{ mode: Mode; players?: GamePlayer[]; failed?: boolean }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all(sourcesOf(mode).map(load))
      .then((lists) => alive && setExtra({ mode, players: lists.flat() }))
      .catch(() => alive && setExtra({ mode, failed: true }));
    return () => {
      alive = false;
    };
  }, [mode, attempt]);

  const ready = extra?.mode === mode ? extra : undefined;
  const server = spain ? list.data : undefined;
  const all = useMemo<GamePlayer[]>(() => {
    // Hasta que llega todo no se da nada: los juegos reparten una sola vez
    // Si LaLiga no llega, se juega con el resto
    if (!ready?.players || (spain && !server && !list.error)) return [];
    return [...(server ?? []).filter((p) => p.active), ...ready.players];
  }, [ready, server, spain, list.error]);
  // Las leyendas sin foto guardada la buscan una vez; según llega, entran con los demás
  useRetiredFaces(all);
  const portraits = usePortraitVersion();
  const faces = useMemo(() => all.filter((p) => !!photoOf(p.id)), [all, portraits]);

  return {
    mode,
    all,
    faces,
    loading: !all.length,
    error: ready?.failed || (spain && !server ? list.error : undefined),
    reload: () => {
      setAttempt((n) => n + 1);
      list.reload();
    },
  };
}

/** Con quién jugar: los que tienen cara y, si son muy pocos, todos (se ve la camiseta). */
export const castFrom = (data: { all: GamePlayer[]; faces: GamePlayer[] }) => (data.faces.length >= 40 ? data.faces : data.all);

/**
 * Monedas y racha diaria. Las monedas están en el servidor (no se pueden tocar desde el navegador);
 * la racha de jugar, en este dispositivo. No dan ventaja en la porra ni en el fantasy.
 */
export function useRewards() {
  const [rewards, setRewards] = useStored<Rewards>('rewards', NO_REWARDS);
  const wallet = useWallet();
  const award = useCallback((coins: number, reason: EarnReason = 'game') => {
    // Aquí solo cuenta la racha: las monedas las suma el servidor
    setRewards((r) => reward(r, 0, today()));
    void earn(paid(coins), reason);
  }, [setRewards]);
  // `coins` son las que quedan; `earned`, todas las ganadas (dan el nivel)
  return { coins: wallet.coins, earned: wallet.earned, streak: currentStreak(rewards, today()), playedToday: rewards.day === today(), award, signedIn: wallet.signedIn };
}

/** Con quién se juega: 'actual' (las siete ligas juntas), una de las cinco grandes o 'leyendas'. */
export type GameMode = string;
export const GAME_LEAGUES: GameMode[] = ['esp.1', 'eng.1', 'ita.1', 'ger.1', 'fra.1'];

export function useGameMode() {
  const [saved, setMode] = useStored<GameMode>('juegos-modo', 'actual');
  const valid = saved === 'leyendas' || GAME_LEAGUES.includes(saved);
  return [valid ? saved : 'actual', setMode] as const;
}

/** De una lista, los que no han salido hace poco en ningún juego. */
export const fresh = <T extends { id: string }>(players: T[], need = 40) => pickFresh(players, (p) => p.id, readStored<string[]>('vistos', []), Math.min(need, players.length));

/** Apunta lo que se acaba de enseñar. */
export const markSeen = (ids: (string | undefined)[]) =>
  writeStored('vistos', remember(readStored<string[]>('vistos', []), ids.filter((x): x is string => !!x)));

/** El mejor resultado de un juego. */
export function useBest(game: string) {
  const [best, setBest] = useStored<number>(`best-${game}`, 0);
  const offer = useCallback((value: number) => setBest((b) => Math.max(b, value)), [setBest]);
  return [best, offer] as const;
}

/** De 0 (muy conocido) a 1 (casi nadie) dentro de su liga o de las leyendas: así LaLiga, con valor de mercado, no tapa a las demás. */
export function useRarity(players: GamePlayer[]): Map<string, number> {
  return useMemo(() => {
    const groups = new Map<string, GamePlayer[]>();
    for (const p of players) groups.set(groupOf(p), [...(groups.get(groupOf(p)) ?? []), p]);
    return new Map([...groups.values()].flatMap((list) => [...rarity(list, fame, (p) => p.id)]));
  }, [players]);
}
