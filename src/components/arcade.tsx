/* Piezas de los minijuegos: cabecera, buscador de jugadores y barra de fuerza. */
import { useAnimationFrame } from 'framer-motion';
import { useRef, useState, type ReactNode } from 'react';
import type { Route } from '../App';
import { teamById } from '../data/teams';
import { fame } from '../data/pools';
import { useGameMode, useGamePlayers } from '../lib/arcade';
import { normalize } from '../lib/core';
import { useArt, type FPlayer } from '../lib/fantasy';
import { inputClass } from './Account';
import { PlayerPortrait, TeamCrest } from './club';
import { currentGame, TINTS } from '../data/gameTints';
import { useStadiumTint } from '../lib/fx';
import { HelpButton } from './gamekit';
import { ModePicker } from './ModeChips';
import { Button, EmptyState, PageHeader, SkeletonCard } from './ui';
import { t } from '../i18n';

/** Marco común: título, volver y espera de los jugadores. */
export function GameShell({
  title, kicker, go, children, only, wide,
}: {
  /** Más ancho en el ordenador (el draft) */
  wide?: boolean;
  /** Hay juegos que solo tienen sentido con unos jugadores */
  only?: 'actual' | 'leyendas' | 'todo';
  title: string; kicker: string; go: (r: Route) => void; children: (data: ReturnType<typeof useGamePlayers>) => ReactNode }) {
  // Con quién se juega lo elige el jugador (menú o botón de aquí); algunos juegos solo valen con unos jugadores
  const [chosen] = useGameMode();
  const mode = only === 'leyendas' || only === 'todo' ? only : only === 'actual' && chosen === 'leyendas' ? 'actual' : chosen;
  const data = useGamePlayers(mode);
  // Las luces del estadio toman el color del juego
  useStadiumTint(TINTS[currentGame()]);
  return (
    <>
      <PageHeader title={title} kicker={kicker} onBack={() => go('juegos')} right={<span className="flex gap-2">{only !== 'leyendas' && only !== 'todo' && <ModePicker hideLegends={only === 'actual'} />}<HelpButton /></span>} />
      {data.all.length ? (
        // Al cambiar de liga la partida empieza de cero
        <div key={data.mode} className={`mx-auto ${wide ? "max-w-4xl" : "max-w-xl"}`}>{children(data)}</div>
      ) : data.error ? (
        <EmptyState art="red" title={t('Sin jugadores')} text={t('No se pudo descargar la lista de jugadores. Revisa tu conexión.')} action={<Button onClick={data.reload}>{t('Reintentar')}</Button>} />
      ) : (
        <SkeletonCard />
      )}
    </>
  );
}

/** Escribe y elige un futbolista. */
export function PlayerSearch({
  players, onPick, placeholder = t('Escribe un jugador…'), disabled, hideClub,
}: { players: FPlayer[]; onPick: (p: FPlayer) => void; placeholder?: string; disabled?: boolean; hideClub?: boolean }) {
  const [query, setQuery] = useState('');
  const art = useArt();
  const q = normalize(query);
  const found = q.length < 2
    ? []
    : players
        .filter((p) => ` ${normalize(p.name)}`.includes(` ${q}`))
        .sort((a, b) => fame(b) - fame(a))
        .slice(0, 6);
  const pick = (p: FPlayer) => {
    setQuery('');
    onPick(p);
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (found.length === 1) pick(found[0]);
      }}
    >
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
        disabled={disabled}
        className={`${inputClass} w-full`}
      />
      {found.length > 0 && (
        <ul className="mt-1.5 space-y-1">
          {found.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => pick(p)} className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.08] bg-surface p-1.5 text-left">
                {!hideClub && <PlayerPortrait player={art(p)} size={44} bare />}
                <span className={`display min-w-0 flex-1 truncate text-lg ${hideClub ? 'px-2 py-2' : ''}`}>{p.name}</span>
                {!hideClub && <span className="text-[11px] text-muted">{teamById(p.team).code}</span>}
                {!hideClub && <TeamCrest team={p.team} size={22} />}
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.length >= 2 && !found.length && <p className="mt-1.5 text-xs text-muted">{t('No hay ningún jugador con ese nombre.')}</p>}
    </form>
  );
}

/** Barra que sube y baja sola; al parar se queda con el valor de ese instante. */
export function PowerMeter({ onStop, label = t('¡Chutar!'), disabled }: { onStop: (power: number) => void; label?: string; disabled?: boolean }) {
  const bar = useRef<HTMLSpanElement>(null);
  const value = useRef(0);
  const elapsed = useRef(0);
  useAnimationFrame((_, delta) => {
    if (disabled) return;
    elapsed.current += Math.min(delta, 50);
    // Ida y vuelta cada 1,5 segundos
    const phase = (elapsed.current % 1500) / 750;
    value.current = Math.round((phase <= 1 ? phase : 2 - phase) * 100);
    if (bar.current) bar.current.style.width = `${value.current}%`;
  });
  return (
    <div className="space-y-2">
      <div className="relative h-5 overflow-hidden rounded-full border border-white/[0.1] bg-black/40" aria-hidden>
        <span ref={bar} className="block h-full bg-gradient-to-r from-volt via-gold to-crimson" style={{ width: 0 }} />
        <span className="absolute inset-y-0 left-[55%] w-[30%] border-x border-white/50 bg-white/10" />
      </div>
      <Button className="w-full" disabled={disabled} onClick={() => onStop(value.current)}>{label}</Button>
    </div>
  );
}
