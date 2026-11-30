/* Qué copa real es cada título de la carrera, con la foto del trofeo si la hay. */
import { useState } from 'react';
import { REAL_ART } from '../config';
import type { Trophy } from '../logic/career';
import { clubById, regionOf } from './careerWorld';
import data from './trophies.json';

const LIST = data as Record<string, { name: string; img?: string }>;

export interface RealTrophy {
  /** Distingue una competición de otra: "copa:ES" */
  key: string;
  name?: string;
  img?: string;
}

/** Según dónde juegas (liga, copa, continente) o de dónde eres (selección). */
export function realTrophy(trophy: Trophy, club: string, nation: string): RealTrophy {
  const where = clubById(club);
  const country = where?.country ?? nation;
  const key =
    trophy === 'liga' ? `liga:${where?.league}`
    : trophy === 'copa' ? `copa:${country}`
    : trophy === 'champions' || trophy === 'europa' ? `${trophy}:${regionOf(country)}`
    : trophy === 'continente' ? `continente:${regionOf(nation)}`
    : trophy === 'mundial' ? 'mundial:fifa'
    : trophy;
  return { key, ...LIST[key] };
}

/** La foto del trofeo; sin ella, su símbolo. Nunca la copa de otra competición. */
export function TrophyArt({ trophy, fallback, size }: { trophy: RealTrophy; fallback: string; size: number }) {
  const [failed, setFailed] = useState('');
  if (!REAL_ART || !trophy.img || failed === trophy.img) {
    return <span aria-hidden className="grid shrink-0 place-items-center leading-none" style={{ width: size, height: size, fontSize: size * 0.72 }}>{fallback}</span>;
  }
  return (
    <img
      src={`${trophy.img}/${size > 60 ? 'small' : 'tiny'}`}
      alt={trophy.name ?? ''}
      title={trophy.name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(trophy.img!)}
      className="shrink-0 object-contain drop-shadow-[0_4px_8px_rgb(0_0_0/0.6)]"
      style={{ width: size, height: size }}
    />
  );
}
