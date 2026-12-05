/* Qué cuenta cada botón del menú además de su nombre. */
import type { Route } from '../../App';
import { t } from '../../i18n';
import { timeLeft } from '../../lib/porra';
import { shortTime, type Telemetry } from '../hud/telemetry';

export interface NavStatus {
  /** Chapita sobre el icono */
  badge?: string;
  /** Línea bajo el nombre */
  detail: string;
  /** Punto rojo: hay algo en juego */
  alive?: boolean;
}

export function statusOf(id: Route, data: Telemetry): NavStatus {
  switch (id) {
    case 'liga':
      return data.live
        ? { badge: String(data.live), detail: t('{n} en directo', { n: data.live }), alive: true }
        : { detail: t('Sin partidos ahora') };
    case 'porra':
      return data.porraLeft === undefined
        ? { detail: t('Sin cierres a la vista') }
        : { badge: shortTime(data.porraLeft), detail: t('Cierra en {time}', { time: timeLeft(data.porraLeft) }) };
    case 'fantasy': {
      const { points, marketLeft } = data.fantasy;
      if (points !== undefined) return { badge: String(points), detail: t('{points} pts en directo', { points }), alive: true };
      return marketLeft === undefined
        ? { detail: t('Tu equipo y el mercado') }
        : { detail: t('Mercado: {time}', { time: timeLeft(marketLeft) }) };
    }
    case 'draft':
      return { detail: t('Sobres y colección') };
    case 'juegos':
      return data.streak
        ? { badge: `🔥${data.streak}`, detail: t('Racha: {n}', { n: data.streak }) }
        : { detail: t('Empieza tu racha') };
    default:
      return { detail: t('Tu club') };
  }
}
