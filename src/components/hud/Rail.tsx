/* El menú del ordenador: una cápsula de cristal que se ensancha al acercarse. */
import { motion } from 'framer-motion';
import { Pin, PinOff, Shirt } from 'lucide-react';
import { useState } from 'react';
import { TABS, type Route } from '../../App';
import { teamById } from '../../data/teams';
import { t } from '../../i18n';
import { spring } from '../../lib/core';
import { KitArt, useMyKit } from '../kits';
import { ICON } from '../ui';
import { statusOf } from './nav';
import { useTelemetry } from './telemetry';

export function Rail({ active, onSelect, pinned, onPin, onKit }: {
  active: Route;
  onSelect: (r: Route) => void;
  pinned: boolean;
  onPin: () => void;
  onKit: () => void;
}) {
  const data = useTelemetry();
  const [kit] = useMyKit();
  const [near, setNear] = useState(false);
  const open = pinned || near;
  const words = `min-w-0 flex-1 text-left transition-opacity duration-200 ${open ? 'opacity-100' : 'opacity-0'}`;

  return (
    <motion.nav
      aria-label={t('Principal')}
      data-open={open}
      initial={false}
      animate={{ width: open ? 250 : 80 }}
      transition={spring}
      onHoverStart={() => setNear(true)}
      onHoverEnd={() => setNear(false)}
      // Con el teclado también se abre; un clic no la deja abierta
      onFocus={(e) => e.target.matches(':focus-visible') && setNear(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setNear(false)}
      className="no-scrollbar fixed bottom-4 left-4 top-4 z-40 hidden flex-col gap-1.5 overflow-y-auto overflow-x-hidden rounded-[28px] border border-white/[0.12] bg-[#0B101B]/85 p-3 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-2xl lg:flex"
    >
      <div className="mb-3 flex shrink-0 items-center gap-3">
        <img src="./icon.svg" alt="" className="size-14 shrink-0 rounded-2xl p-1" />
        <span aria-hidden={!open} className={`display whitespace-nowrap text-2xl uppercase leading-none ${words}`}>Botín<br /><span className="text-volt">de Goleo</span></span>
      </div>

      {TABS.map(({ id, label, icon: Icon }) => {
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
            title={open ? undefined : `${t(label)} · ${status.detail}`}
            className={`relative flex h-14 w-full shrink-0 items-center gap-2 rounded-2xl ${on ? 'text-ink' : 'text-muted hover:bg-white/[0.05] hover:text-ink'}`}
          >
            {on && (
              <motion.span
                layoutId="rail-pill"
                transition={spring}
                className="absolute inset-0 rounded-2xl border"
                style={{
                  borderColor: 'color-mix(in srgb, var(--tint) 75%, white 10%)',
                  background: 'linear-gradient(160deg, color-mix(in srgb, var(--tint) 30%, transparent), color-mix(in srgb, var(--tint) 8%, transparent))',
                  boxShadow: 'inset 0 1px 0 rgb(255 255 255 / 0.25), 0 0 26px -8px var(--tint)',
                }}
              />
            )}
            <span className="relative grid size-14 shrink-0 place-items-center">
              <Icon {...ICON} size={26} className={on ? 'drop-shadow-[0_0_9px_var(--tint)]' : ''} />
              {status.badge && (
                <span className={`display absolute right-0 top-1 rounded-full px-1.5 text-[12px] ${status.alive ? 'bg-crimson text-white' : 'bg-gold text-night'}`}>{status.badge}</span>
              )}
              {status.alive && <LiveDot />}
            </span>
            <span aria-hidden className={`relative ${words}`}>
              <span className="display block truncate text-lg uppercase">{t(label)}</span>
              <span className={`block truncate text-[11px] font-bold ${status.alive ? 'text-crimson' : 'text-muted'}`}>{status.detail}</span>
            </span>
          </motion.button>
        );
      })}

      <span className="min-h-0 flex-1" />

      <motion.button
        type="button"
        whileTap={{ scale: 0.94 }}
        onClick={onKit}
        aria-label={t('Elige tu camiseta')}
        className="flex h-14 w-full shrink-0 items-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03]"
      >
        <span className="grid size-14 shrink-0 place-items-center">
          {kit.kind === 'club' ? <KitArt kit={kit} size={42} /> : <Shirt {...ICON} size={24} className="text-gold" />}
        </span>
        <span aria-hidden className={words}>
          <span className="block truncate text-[13px] font-bold">{kit.kind === 'club' ? teamById(kit.team).name : t('Elige tu camiseta')}</span>
        </span>
      </motion.button>
      <button
        type="button"
        onClick={onPin}
        aria-pressed={pinned}
        aria-label={pinned ? t('Soltar el menú') : t('Fijar el menú abierto')}
        className={`grid h-11 w-14 shrink-0 place-items-center rounded-2xl ${pinned ? 'text-volt' : 'text-muted hover:text-ink'}`}
      >
        {pinned ? <PinOff {...ICON} size={18} /> : <Pin {...ICON} size={18} />}
      </button>
    </motion.nav>
  );
}

export const LiveDot = () => (
  <span className="absolute bottom-2 right-2 flex size-2" role="img" aria-label={t('Hay partidos en directo')}>
    <span className="absolute inset-0 animate-ping rounded-full bg-crimson motion-reduce:hidden" />
    <span className="relative size-2 rounded-full bg-crimson" />
  </span>
);
