/* El menú del móvil: barra de cristal flotante, con la píldora que se desliza hasta la pestaña
   abierta y el botón de jugar elevado en el centro (abre el panel de accesos). Con aire: sin globos
   de aviso, salvo los partidos en juego. */
import { motion } from 'framer-motion';
import { Dices, Gamepad2, LayoutGrid, Play, Search, Settings as Gear, Shirt, Star, Trophy, Wallet, type LucideIcon } from 'lucide-react';
import { TABS, type Route } from '../../App';
import { t } from '../../i18n';
import { today, useMode } from '../../lib/arcade';
import { seeded } from '../../lib/core';
import { GAMES } from '../../screens/Games';
import { ICON, Sheet } from '../ui';
import { statusOf } from './nav';
import { LiveDot } from './Rail';
import { useTelemetry } from './telemetry';

/** Dos a cada lado: los juegos y el menú están en el panel del botón del centro */
const SIDES: Route[][] = [['liga', 'porra'], ['draft', 'fantasy']];
/** El muelle de la píldora: llega rápido y se asienta con un rebote corto */
const slide = { type: 'spring', stiffness: 430, damping: 32, mass: 0.8 } as const;

export function Dock({ active, onSelect, onOrb }: { active: Route; onSelect: (r: Route) => void; onOrb: () => void }) {
  const data = useTelemetry();
  /** Minijuegos y Menú no tienen pestaña abajo: se entra por el centro, y es él quien se enciende */
  const centred = !SIDES.flat().includes(active);

  const item = (id: Route) => {
    const { label, short, icon: Icon } = TABS.find((x) => x.id === id)!;
    const on = id === active;
    const status = statusOf(id, data);
    return (
      <button
        key={id}
        type="button"
        onClick={() => onSelect(id)}
        aria-current={on ? 'page' : undefined}
        aria-label={`${t(label)}. ${status.detail}`}
        className={`press relative flex h-[68px] min-w-0 flex-col items-center justify-center gap-1 text-[11px] font-bold ${on ? 'text-ink' : 'text-muted'}`}
      >
        {on && <motion.span aria-hidden layoutId="dock-pill" transition={slide} className="hud-pill absolute inset-x-0.5 inset-y-1.5 rounded-[20px]" />}
        <span className="relative grid h-6 w-12 place-items-center">
          <Icon {...ICON} size={22} className={on ? 'drop-shadow-[0_0_8px_var(--tint)]' : ''} />
          {status.alive && status.badge && (
            <span className="display absolute -right-0.5 -top-1.5 rounded-full bg-crimson px-1 text-[11px] text-white">{status.badge}</span>
          )}
          {status.alive && <LiveDot />}
        </span>
        <span className="relative max-w-full truncate px-0.5">{t(short ?? label)}</span>
      </button>
    );
  };

  return (
    // Deslizar hacia arriba desde la barra también abre el panel
    <motion.nav
      aria-label={t('Principal')}
      onPanEnd={(_, info) => info.offset.y < -40 && onOrb()}
      className="hud-glass fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.6rem)] z-40 mx-auto grid max-w-md touch-none grid-cols-5 items-center rounded-[26px] px-1 lg:hidden"
    >
      {SIDES[0].map(item)}
      <span className="relative flex h-[68px] items-end justify-center pb-1.5">
        <button
          type="button"
          onClick={onOrb}
          aria-label={t('Abrir acceso rápido')}
          aria-haspopup="dialog"
          className="press group flex h-full w-full flex-col items-center justify-end"
        >
          <span className="hud-orb absolute -top-5 grid size-[60px] place-items-center rounded-full text-night">
            <span aria-hidden className="hud-orb-glow absolute -inset-1.5 rounded-full" />
            <Play size={24} strokeWidth={2.4} fill="currentColor" aria-hidden className="relative translate-x-[1.5px]" />
          </span>
          <span aria-hidden className={`display text-[13px] uppercase leading-none tracking-wide ${centred ? 'text-volt' : 'text-ink'}`}>{t('Jugar')}</span>
        </button>
      </span>
      {SIDES[1].map(item)}
    </motion.nav>
  );
}

export function QuickPanel({ open, onClose, go, onSearch, onKit, onSettings }: {
  open: boolean;
  onClose: () => void;
  go: (r: Route) => void;
  onSearch: () => void;
  onKit: () => void;
  onSettings: () => void;
}) {
  const data = useTelemetry();
  const [, setMode] = useMode();
  // El mismo juego para todo el día
  const daily = GAMES[Math.floor(seeded(today())() * GAMES.length)];
  const then = (action: () => void) => () => {
    onClose();
    action();
  };

  const tiles: { icon: LucideIcon; title: string; detail: string; color: string; wide?: boolean; run: () => void }[] = [
    { icon: Gamepad2, title: t('Minijuegos'), detail: statusOf('juegos', data).detail, color: '#c084fc', wide: true, run: () => go('juegos') },
    { icon: Wallet, title: t('Mi plantilla y mercado'), detail: statusOf('fantasy', data).detail, color: '#00f58c', wide: true, run: () => go('fantasy') },
    { icon: Trophy, title: t('Pronóstico rápido'), detail: statusOf('porra', data).detail, color: '#f5b73b', run: () => go('porra') },
    { icon: Dices, title: t('Minijuego del día'), detail: t(daily.title), color: '#c084fc', run: () => go(daily.to) },
    { icon: Star, title: t('Leyendas'), detail: t('La historia del fútbol'), color: '#f5b73b', run: () => { setMode('leyendas'); go('liga'); } },
    { icon: Shirt, title: t('Camisetas 2026/27'), detail: t('Las siete ligas'), color: '#38bdf8', run: onKit },
    { icon: Search, title: t('Buscar'), detail: t('Jugadores, clubes y juegos'), color: '#60a5fa', run: onSearch },
    { icon: Gear, title: t('Reglas y ajustes'), detail: t('Sonido, idioma y avisos'), color: '#94a3b8', run: onSettings },
    { icon: LayoutGrid, title: t('Menú'), detail: t('Tu perfil y tus ligas'), color: '#ff5c74', wide: true, run: () => go('club') },
  ];

  return (
    <Sheet open={open} onClose={onClose} title={t('Acceso rápido')}>
      <motion.ul className="grid grid-cols-2 gap-2" initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.04 } } }}>
        {tiles.map((tile) => (
          <motion.li
            key={tile.title}
            className={tile.wide ? 'col-span-2' : ''}
            variants={{ hidden: { opacity: 0, y: 18, scale: 0.94 }, show: { opacity: 1, y: 0, scale: 1 } }}
          >
            <button
              type="button"
              onClick={then(tile.run)}
              className="press gloss flex h-full min-h-24 w-full flex-col justify-between gap-2 rounded-3xl border border-white/[0.1] p-3 text-left"
              style={{ backgroundImage: `linear-gradient(150deg, ${tile.color}38, ${tile.color}08 70%)` }}
            >
              <tile.icon {...ICON} size={24} style={{ color: tile.color }} />
              <span className="min-w-0">
                <span className="display block text-lg uppercase leading-tight">{tile.title}</span>
                <span className="block truncate text-[11px] font-bold text-muted">{tile.detail}</span>
              </span>
            </button>
          </motion.li>
        ))}
      </motion.ul>
    </Sheet>
  );
}
