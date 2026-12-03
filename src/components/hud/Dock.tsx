/* El menú del móvil: barra flotante con el botón del centro y su panel de accesos. Con aire: sin
   globos de aviso (salvo partidos en juego) y sin nada que sobresalga. */
import { motion } from 'framer-motion';
import { Dices, Gamepad2, LayoutGrid, Radar, Search, Settings as Gear, Shirt, Star, Trophy, Wallet, type LucideIcon } from 'lucide-react';
import { TABS, type Route } from '../../App';
import { t } from '../../i18n';
import { today, useMode } from '../../lib/arcade';
import { seeded, spring } from '../../lib/core';
import { GAMES } from '../../screens/Games';
import { ICON, Sheet } from '../ui';
import { statusOf } from './nav';
import { LiveDot } from './Rail';
import { useTelemetry } from './telemetry';

/** Dos a cada lado: los juegos y el menú están en el panel del botón del centro */
const SIDES: Route[][] = [['liga', 'porra'], ['draft', 'fantasy']];

export function Dock({ active, onSelect, onOrb }: { active: Route; onSelect: (r: Route) => void; onOrb: () => void }) {
  const data = useTelemetry();

  const item = (id: Route) => {
    const { label, short, icon: Icon } = TABS.find((x) => x.id === id)!;
    const on = id === active;
    const status = statusOf(id, data);
    return (
      <motion.button
        key={id}
        type="button"
        whileTap={{ scale: 0.94 }}
        onClick={() => onSelect(id)}
        aria-current={on ? 'page' : undefined}
        aria-label={`${t(label)}. ${status.detail}`}
        className={`relative flex h-16 min-w-0 flex-col items-center justify-center gap-1 text-[11px] font-bold ${on ? 'text-ink' : 'text-muted'}`}
      >
        <span className="relative grid h-7 w-12 place-items-center">
          {on && (
            <motion.span
              layoutId="dock-pill"
              transition={spring}
              className="absolute inset-0 rounded-full"
              style={{ background: 'color-mix(in srgb, var(--tint) 24%, transparent)' }}
            />
          )}
          <Icon {...ICON} size={22} className="relative" />
          {status.alive && status.badge && (
            <span className="display absolute -right-1 -top-1.5 rounded-full bg-crimson px-1 text-[11px] text-white">{status.badge}</span>
          )}
          {status.alive && <LiveDot />}
        </span>
        <span className="max-w-full truncate">{t(short ?? label)}</span>
      </motion.button>
    );
  };

  return (
    // Deslizar hacia arriba desde la barra también abre el panel
    <motion.nav
      aria-label={t('Principal')}
      onPanEnd={(_, info) => info.offset.y < -40 && onOrb()}
      className="fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+0.75rem)] z-40 mx-auto grid max-w-md touch-none grid-cols-5 items-center rounded-[28px] border border-white/[0.14] bg-[#0B101B]/90 px-1 shadow-[0_16px_40px_rgba(0,0,0,0.75)] backdrop-blur-2xl lg:hidden"
    >
      {SIDES[0].map(item)}
      <span className="relative flex justify-center">
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={onOrb}
          aria-label={t('Abrir acceso rápido')}
          aria-haspopup="dialog"
          className="relative grid size-12 place-items-center rounded-full"
        >
          <span aria-hidden className="orb-ring absolute inset-0 rounded-full" />
          <span aria-hidden className="absolute inset-[3px] rounded-full bg-[#0B101B]" style={{ backgroundImage: 'radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--tint) 55%, transparent), transparent 75%)' }} />
          <Radar {...ICON} size={22} className="relative text-ink" />
        </motion.button>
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
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={then(tile.run)}
              className="gloss flex h-full min-h-24 w-full flex-col justify-between gap-2 rounded-3xl border border-white/[0.1] p-3 text-left"
              style={{ backgroundImage: `linear-gradient(150deg, ${tile.color}38, ${tile.color}08 70%)` }}
            >
              <tile.icon {...ICON} size={24} style={{ color: tile.color }} />
              <span className="min-w-0">
                <span className="display block text-lg uppercase leading-tight">{tile.title}</span>
                <span className="block truncate text-[11px] font-bold text-muted">{tile.detail}</span>
              </span>
            </motion.button>
          </motion.li>
        ))}
      </motion.ul>
    </Sheet>
  );
}
