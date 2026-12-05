/* Las plantillas del draft, con los ídolos y las cartas de promo dentro. Los demás juegos no los ven. */
import { useEffect, useMemo, useState } from 'react';
import { atHome, withIdols } from '../data/idols';
import { withPromos } from '../data/promos';
import { photoOf, usePortraitVersion, useRetiredFaces } from '../data/live/portraits';
import { loadIdols, type GamePlayer } from '../data/pools';
import { promoPicks, promoSeason, withPromo } from '../data/promo';

const NONE: GamePlayer[] = [];

export function useIdols(data: { all: GamePlayer[]; faces: GamePlayer[] }) {
  const [past, setPast] = useState<GamePlayer[]>();
  // Después de las plantillas: así sus clubes se reconocen
  const ready = data.all.length > 0;

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    loadIdols()
      .then((r) => alive && setPast(r.players))
      .catch(() => alive && setPast([]));
    return () => {
      alive = false;
    };
  }, [ready]);

  // Los que no tienen foto guardada la buscan una vez, por nombre y fecha de nacimiento
  useRetiredFaces(past ?? NONE);
  const portraits = usePortraitVersion();

  return useMemo(() => {
    if (!past) return { all: data.all, faces: data.faces, ready: false };
    // Como en todo el draft, solo con retrato comprobado
    const pictured = past.filter((p) => !!photoOf(p.id));
    // La promo de Navidad: siempre los mismos jugadores de la temporada, con su carta aparte
    const picks = promoPicks(data.faces, promoSeason());
    // Las otras promos van al final: así no heredan la marca de ídolo
    const dress = (list: GamePlayer[]) => withPromos(withPromo(atHome(withIdols(list, pictured), data.all), picks));
    return { all: dress(data.all), faces: dress(data.faces), ready: true };
  }, [data.all, data.faces, past, portraits]);
}
