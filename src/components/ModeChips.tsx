/* Con qué jugadores se juega: todas las ligas juntas, las cinco grandes por separado o las leyendas. */
import { motion } from 'framer-motion';
import { Globe2, Star } from 'lucide-react';
import { useId, useState } from 'react';
import { competitionByCode } from '../data/competitions';
import { t } from '../i18n';
import { GAME_LEAGUES, useGameMode, type GameMode } from '../lib/arcade';
import { spring } from '../lib/core';
import { LeagueLogo } from './LeagueCarousel';
import { Sheet } from './ui';

export const modeLabel = (mode: GameMode) =>
  mode === 'actual' ? t('Todas las ligas') : mode === 'leyendas' ? t('Leyendas') : competitionByCode(mode).name;

export const modeColor = (mode: GameMode) => (mode === 'actual' ? '#00f58c' : mode === 'leyendas' ? '#f5b73b' : competitionByCode(mode).color);

export const ModeIcon = ({ mode, size = 22 }: { mode: GameMode; size?: number }) =>
  mode === 'actual' ? <Globe2 size={size} className="text-volt" /> : mode === 'leyendas' ? <Star size={size} className="fill-current text-gold" /> : <LeagueLogo competition={competitionByCode(mode)} size={size} />;

/** Qué se juega con cada opción, en una línea. */
export const modeHelp = (mode: GameMode) =>
  mode === 'actual' ? t('Todos los jugadores actuales de las siete ligas.') : mode === 'leyendas' ? t('Solo las leyendas de la historia.') : t('Solo jugadores de {league}.', { league: modeLabel(mode) });

/** Las opciones en fila, con el indicador que se desliza. */
export function ModeChips({ hideLegends, line }: { hideLegends?: boolean; /** Todas en una sola línea: si no caben, se desliza */ line?: boolean }) {
  const [mode, setMode] = useGameMode();
  const id = useId();
  const options: GameMode[] = ['actual', ...GAME_LEAGUES, ...(hideLegends ? [] : ['leyendas'])];
  return (
    <div role="group" aria-label={t('Jugadores')} className={`no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 pc:mx-0 pc:px-0 ${line ? 'justify-start pc:gap-1.5 pc:[justify-content:safe_center]' : 'pc:flex-wrap'}`}>
      {options.map((o) => {
        const on = o === mode;
        const color = modeColor(o);
        return (
          <motion.button
            key={o}
            type="button"
            aria-pressed={on}
            onClick={() => setMode(o)}
            whileTap={{ scale: 0.94 }}
            className={`relative flex min-h-11 shrink-0 items-center gap-2 rounded-full border pl-2 pr-3.5 text-[13px] font-bold transition-colors ${on ? 'border-transparent text-ink' : 'border-white/[0.07] bg-white/[0.035] text-muted hover:text-ink'}`}
          >
            {on && <motion.span layoutId={id} transition={spring} className="absolute inset-0 rounded-full border" style={{ borderColor: `${color}cc`, background: `linear-gradient(180deg, ${color}4d, ${color}14)`, boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.18), 0 0 24px -8px ${color}` }} />}
            <span aria-hidden className="relative grid size-7 place-items-center rounded-full bg-black/25"><ModeIcon mode={o} size={17} /></span>
            <span className="relative whitespace-nowrap">{modeLabel(o)}</span>
          </motion.button>
        );
      })}
    </div>
  );
}

/** El mismo selector dentro de cada juego: un botón con el modo actual que abre las opciones. */
export function ModePicker({ hideLegends }: { hideLegends?: boolean }) {
  const [mode] = useGameMode();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`${t('Jugadores')}: ${modeLabel(mode)}`}
        aria-haspopup="dialog"
        className="grid size-11 shrink-0 place-items-center rounded-full border bg-white/[0.05]"
        style={{ borderColor: `${modeColor(mode)}88` }}
      >
        <ModeIcon mode={mode} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('Jugadores')}>
        {open && (
          <div onClick={(e) => (e.target as HTMLElement).closest('button') && setTimeout(() => setOpen(false), 250)}>
            <ModeChips hideLegends={hideLegends} />
            <p className="mt-3 text-sm text-muted">{modeHelp(mode)}</p>
            <p className="mt-1 text-xs text-faint">{t('Al cambiar, la partida empieza de nuevo.')}</p>
          </div>
        )}
      </Sheet>
    </>
  );
}
