/* Piezas de los minijuegos: cabecera con monedas, buscador de jugadores y barra de fuerza. */
import { motion, useAnimationFrame } from 'framer-motion';
import { Coins, Flame } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import type { Route } from '../App';
import { teamById } from '../data/teams';
import { useGamePlayers, useRewards } from '../lib/arcade';
import { normalize, spring } from '../lib/core';
import { useArt, type FPlayer } from '../lib/fantasy';
import { inputClass } from './Account';
import { PlayerPortrait, TeamCrest } from './club';
import { Button, EmptyState, ICON, PageHeader, SkeletonCard } from './ui';

export function Wallet() {
  const { coins, streak } = useRewards();
  return (
    <span className="flex shrink-0 items-center gap-2">
      <span className="flex items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.05] px-3 py-1.5" title="Días seguidos jugando">
        <Flame {...ICON} size={16} className={streak ? 'text-gold' : 'text-faint'} />
        <b className="display text-xl">{streak}</b>
      </span>
      <span className="flex items-center gap-1 rounded-full border border-gold/30 bg-gold/10 px-3 py-1.5" title="Monedas">
        <Coins {...ICON} size={16} className="text-gold" />
        <motion.b key={coins} initial={{ scale: 1.4 }} animate={{ scale: 1 }} transition={spring} className="display text-xl text-gold">{coins}</motion.b>
      </span>
    </span>
  );
}

/** Marco común: título, volver, monedas y espera de los jugadores. */
export function GameShell({
  title, kicker, go, children,
}: { title: string; kicker: string; go: (r: Route) => void; children: (data: ReturnType<typeof useGamePlayers>) => ReactNode }) {
  const data = useGamePlayers();
  return (
    <>
      <PageHeader title={title} kicker={kicker} onBack={() => go('juegos')} />
      {/* Las monedas van debajo: así los títulos largos caben en el móvil */}
      <div className="-mt-3 mb-3 flex justify-end">
        <Wallet />
      </div>
      {data.all.length ? (
        <div className="mx-auto max-w-xl">{children(data)}</div>
      ) : data.error ? (
        <EmptyState art="red" title="Sin jugadores" text="No se pudo descargar la lista de jugadores. Revisa tu conexión." action={<Button onClick={data.reload}>Reintentar</Button>} />
      ) : (
        <SkeletonCard />
      )}
    </>
  );
}

/** Escribe y elige un futbolista. */
export function PlayerSearch({
  players, onPick, placeholder = 'Escribe un jugador…', disabled,
}: { players: FPlayer[]; onPick: (p: FPlayer) => void; placeholder?: string; disabled?: boolean }) {
  const [query, setQuery] = useState('');
  const art = useArt();
  const q = normalize(query);
  const found = q.length < 2
    ? []
    : players
        .filter((p) => ` ${normalize(p.name)}`.includes(` ${q}`))
        .sort((a, b) => b.value - a.value)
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
                <PlayerPortrait player={art(p)} size={44} bare />
                <span className="display min-w-0 flex-1 truncate text-lg">{p.name}</span>
                <span className="text-[11px] text-muted">{teamById(p.team).code}</span>
                <TeamCrest team={p.team} size={22} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.length >= 2 && !found.length && <p className="mt-1.5 text-xs text-muted">No hay ningún jugador de La Liga con ese nombre.</p>}
    </form>
  );
}

/** Barra que sube y baja sola; al parar se queda con el valor de ese instante. */
export function PowerMeter({ onStop, label = '¡Chutar!', disabled }: { onStop: (power: number) => void; label?: string; disabled?: boolean }) {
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
