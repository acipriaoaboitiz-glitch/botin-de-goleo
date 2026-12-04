/* Las plantillas del draft, con los ídolos dentro. Los demás juegos no los ven. */
import { useEffect, useMemo, useState } from 'react';
import { atHome, withIdols } from '../data/idols';
import { photoOf } from '../data/live/portraits';
import { loadIdols, type GamePlayer } from '../data/pools';

export function useIdols(data: { all: GamePlayer[]; faces: GamePlayer[] }) {
  const [past, setPast] = useState<GamePlayer[]>();
  // Después de las plantillas: así sus clubes se reconocen
  const ready = data.all.length > 0;

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    loadIdols()
      // Como en todo el draft, solo con retrato comprobado
      .then((r) => alive && setPast(r.players.filter((p) => !!photoOf(p.id))))
      .catch(() => alive && setPast([]));
    return () => {
      alive = false;
    };
  }, [ready]);

  return useMemo(() => {
    if (!past) return { all: data.all, faces: data.faces, ready: false };
    const dress = (list: GamePlayer[]) => atHome(withIdols(list, past), data.all);
    return { all: dress(data.all), faces: dress(data.faces), ready: true };
  }, [data.all, data.faces, past]);
}
