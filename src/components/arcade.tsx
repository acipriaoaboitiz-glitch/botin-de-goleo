/* Piezas de los minijuegos: cabecera, buscador de jugadores y barra de fuerza. */
import { motion, useAnimationFrame } from 'framer-motion';
import { ArrowLeft, Search } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import type { Route } from '../App';
import { teamById } from '../data/teams';
import { fame } from '../data/pools';
import { useGameMode, useGamePlayers } from '../lib/arcade';
import { normalize } from '../lib/core';
import { useArt, type FPlayer } from '../lib/fantasy';
import { inputClass } from './Account';
import { specialOf } from '../logic/special';
import { PlayerCrest, PlayerPortrait } from './club';
import { ART, currentGame, TINTS } from '../data/gameTints';
import { GamePreview } from './GamePreview';
import { useStadiumTint } from '../lib/fx';
import { HelpButton } from './gamekit';
import { ModePicker } from './ModeChips';
import { Button, EmptyState, ICON, SkeletonCard } from './ui';
import { spring } from '../lib/core';
import { t } from '../i18n';

/** Marco común: título, volver y espera de los jugadores. */
export function GameShell({
  title, kicker, go, children, only, wide, back = 'juegos',
}: {
  /** Adónde lleva la flecha */
  back?: Route;
  /** Más ancho en el ordenador (el draft) */
  wide?: boolean;
  /** Hay juegos que solo tienen sentido con unos jugadores */
  only?: 'actual' | 'leyendas' | 'todo';
  title: string; kicker: string; go: (r: Route) => void; children: (data: ReturnType<typeof useGamePlayers>) => ReactNode }) {
  // Con quién se juega lo elige el jugador (menú o botón de aquí); algunos juegos solo valen con unos jugadores
  const [chosen] = useGameMode();
  const mode = only === 'leyendas' || only === 'todo' ? only : only === 'actual' && chosen === 'leyendas' ? 'actual' : chosen;
  const data = useGamePlayers(mode);
  return (
    <>
      <GameHero title={title} kicker={kicker} onBack={() => go(back)} wide={wide}>
        {only !== 'leyendas' && only !== 'todo' && <ModePicker hideLegends={only === 'actual'} />}
        <HelpButton />
      </GameHero>
      {data.all.length ? (
        // Al cambiar de liga la partida empieza de cero
        <motion.div key={data.mode} initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: 0.08 }} className={`game mx-auto ${wide ? 'max-w-4xl pc:max-w-none' : 'max-w-xl'}`}>{children(data)}</motion.div>
      ) : data.error ? (
        <EmptyState art="red" title={t('Sin jugadores')} text={t('No se pudo descargar la lista de jugadores. Revisa tu conexión.')} action={<Button onClick={data.reload}>{t('Reintentar')}</Button>} />
      ) : (
        <SkeletonCard />
      )}
    </>
  );
}

/** La portada de cada juego: su color, su dibujo y el título en grande. */
export function GameHero({ title, kicker, onBack, wide, children }: { title: string; kicker: string; onBack: () => void; wide?: boolean; children: ReactNode }) {
  const id = currentGame();
  const tint = TINTS[id] ?? '#00f58c';
  // Las luces del estadio toman el color del juego
  useStadiumTint(TINTS[id]);
  return (
    <motion.header
      initial={{ opacity: 0, y: -18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
      className={`relative mx-auto mb-3 overflow-hidden rounded-3xl border border-white/[0.1] pc:mb-5 ${wide ? 'max-w-4xl pc:max-w-none' : 'max-w-xl'}`}
      style={{
        background: `linear-gradient(112deg, ${tint}66 0%, ${tint}24 34%, #0b0f19 72%)`,
        boxShadow: `0 18px 40px -24px ${tint}`,
      }}
    >
      {/* Franjas de césped cortado y el dibujo del juego asomando */}
      <span aria-hidden className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'repeating-linear-gradient(115deg, #fff 0 22px, transparent 22px 44px)' }} />
      {ART[id] && (
        <motion.span aria-hidden className="pointer-events-none absolute -bottom-3 right-14 w-36 opacity-40 pc:right-32 pc:w-48" initial={{ x: 40, rotate: 6 }} animate={{ x: 0, rotate: -7 }} transition={{ ...spring, delay: 0.15 }}>
          <GamePreview kind={ART[id]} tint={tint} />
        </motion.span>
      )}
      <span aria-hidden className="shine absolute inset-0" />
      <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: `linear-gradient(90deg, ${tint}, ${tint}55 55%, transparent)` }} />
      <div className="relative flex items-center gap-2.5 p-3 pc:p-5">
        <button type="button" onClick={onBack} aria-label={t('Volver')} className="grid size-11 shrink-0 place-items-center rounded-full border border-white/20 bg-black/35">
          <ArrowLeft {...ICON} size={20} />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-extrabold uppercase leading-tight tracking-[0.1em] pc:text-[11px] pc:tracking-[0.18em]" style={{ color: tint }}>{kicker}</p>
          <h1 className="display text-balance text-[1.9rem] uppercase italic leading-[0.95] pc:text-5xl" style={{ textShadow: `0 0 26px ${tint}aa, 0 2px 0 rgb(0 0 0 / 0.5)` }}>{title}</h1>
        </div>
        <span className="flex shrink-0 gap-2">{children}</span>
      </div>
    </motion.header>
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
      <span className="relative flex">
        <Search aria-hidden size={19} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[color:var(--tint)]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          autoComplete="off"
          disabled={disabled}
          className={`${inputClass} game-search w-full !min-h-14 !pl-12 !text-base font-bold`}
        />
      </span>
      {found.length > 0 && (
        <ul className="mt-1.5 space-y-1">
          {found.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => pick(p)}
                className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.12] bg-surface p-1.5 text-left"
                style={hideClub ? undefined : { backgroundImage: `linear-gradient(100deg, ${teamById(p.team).colors[0]}55, transparent 55%)` }}
              >
                {!hideClub && <PlayerPortrait player={art(p)} size={52} bare />}
                <span className={`display min-w-0 flex-1 truncate text-lg ${hideClub ? 'px-2 py-2' : ''}`}>{p.name}</span>
                {!hideClub && !specialOf(p) && <span className="text-[11px] text-muted">{teamById(p.team).code}</span>}
                {!hideClub && <PlayerCrest player={p} size={22} />}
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
    <div className="space-y-2.5">
      <div className="relative h-9 overflow-hidden rounded-xl border-2 border-white/15 bg-black/60" aria-hidden>
        {/* El color sube del verde al rojo y la aguja marca dónde estás */}
        <span ref={bar} className="relative block h-full overflow-visible" style={{ width: 0 }}>
          <span className="absolute inset-0 bg-[linear-gradient(90deg,#0a8f5a,#00f58c)] opacity-90" />
          <span className="absolute -right-0.5 inset-y-0 w-1.5 rounded bg-white shadow-[0_0_16px_4px_rgb(255_255_255/0.85)]" />
        </span>
        <span className="absolute inset-y-0 left-[55%] w-[30%] border-x-2 border-gold bg-gold/20" />
        <motion.span className="absolute inset-y-0 left-[55%] w-[30%] bg-gold/25" animate={{ opacity: [0.15, 0.7, 0.15] }} transition={{ duration: 0.9, repeat: Infinity }} />
        <span className="absolute inset-y-0 right-0 w-[15%] bg-crimson/30" />
        <span className="absolute inset-0" style={{ backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 calc(5% - 2px), rgb(0 0 0 / 0.45) calc(5% - 2px) 5%)' }} />
      </div>
      <Button className="!min-h-16 w-full !text-xl uppercase italic" disabled={disabled} onClick={() => onStop(value.current)}>{label}</Button>
    </div>
  );
}
