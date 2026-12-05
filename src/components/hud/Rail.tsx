/* El menú del ordenador: una cápsula de cristal, recogida en iconos, que se ensancha al quedarse
   encima o con su botón. Recogida, cada icono enseña un globo con su nombre y lo que está pasando. */
import { AnimatePresence, motion } from 'framer-motion';
import { PanelLeftClose, PanelLeftOpen, Shirt } from 'lucide-react';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { TABS, type Route } from '../../App';
import { teamById } from '../../data/teams';
import { t } from '../../i18n';
import { spring } from '../../lib/core';
import { KitArt, useMyKit } from '../kits';
import { ICON } from '../ui';
import { statusOf } from './nav';
import { useTelemetry } from './telemetry';

/** Lo que hay que quedarse encima para que se abra sola: antes de eso, solo el globo */
const DWELL = 550;

interface Tip { y: number; title: string; detail?: string; alive?: boolean }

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
  const [tip, setTip] = useState<Tip>();
  const wait = useRef(0);
  const open = pinned || near;
  const words = `min-w-0 flex-1 text-left transition-opacity duration-200 ${open ? 'opacity-100' : 'opacity-0'}`;

  useEffect(() => () => clearTimeout(wait.current), []);
  const leave = () => {
    clearTimeout(wait.current);
    setNear(false);
    setTip(undefined);
  };
  /** El globo se coloca a la altura de lo señalado */
  const point = (title: string, detail?: string, alive?: boolean) => (e: SyntheticEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setTip({ y: box.top + box.height / 2, title, detail, alive });
  };

  return (
    <>
      <motion.nav
        aria-label={t('Principal')}
        data-open={open}
        initial={false}
        animate={{ width: open ? 250 : 80 }}
        transition={spring}
        onHoverStart={() => {
          clearTimeout(wait.current);
          wait.current = window.setTimeout(() => setNear(true), DWELL);
        }}
        onHoverEnd={leave}
        // Con el teclado se abre al momento; un clic no la deja abierta
        onFocus={(e) => e.target.matches(':focus-visible') && setNear(true)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && leave()}
        onScroll={() => setTip(undefined)}
        className="hud-glass no-scrollbar fixed bottom-4 left-4 top-4 z-40 hidden flex-col gap-1.5 overflow-y-auto overflow-x-hidden rounded-[28px] p-3 lg:flex"
      >
        <div className="flex shrink-0 items-center gap-3">
          <img src="./icon.svg" alt="" className="size-14 shrink-0 rounded-2xl p-1" />
          <span aria-hidden={!open} className={`display whitespace-nowrap text-2xl uppercase leading-none ${words}`}>Botín<br /><span className="text-volt">de Goleo</span></span>
        </div>
        <button
          type="button"
          onClick={() => {
            // Al soltarla se recoge en el acto, aunque el ratón siga encima
            if (pinned) leave();
            onPin();
          }}
          aria-pressed={pinned}
          aria-label={pinned ? t('Soltar el menú') : t('Fijar el menú abierto')}
          onPointerEnter={point(pinned ? t('Soltar el menú') : t('Fijar el menú abierto'))}
          onPointerLeave={() => setTip(undefined)}
          className={`press mb-1 grid h-9 w-14 shrink-0 place-items-center self-start rounded-xl border border-white/[0.08] bg-white/[0.03] ${pinned ? 'text-volt' : 'text-muted hover:text-ink'}`}
        >
          {pinned ? <PanelLeftClose {...ICON} size={18} /> : <PanelLeftOpen {...ICON} size={18} />}
        </button>

        {TABS.map(({ id, label, icon: Icon }) => {
          const on = id === active;
          const status = statusOf(id, data);
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-current={on ? 'page' : undefined}
              aria-label={`${t(label)}. ${status.detail}`}
              onPointerEnter={point(t(label), status.detail, status.alive)}
              onPointerLeave={() => setTip(undefined)}
              onFocus={point(t(label), status.detail, status.alive)}
              className={`press relative flex h-14 w-full shrink-0 items-center gap-2 rounded-2xl ${on ? 'text-ink' : 'text-muted hover:bg-white/[0.05] hover:text-ink'}`}
            >
              {on && <motion.span aria-hidden layoutId="rail-pill" transition={spring} className="hud-pill hud-pill-side absolute inset-0 rounded-2xl" />}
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
            </button>
          );
        })}

        <span className="min-h-0 flex-1" />

        <button
          type="button"
          onClick={onKit}
          aria-label={t('Elige tu camiseta')}
          onPointerEnter={point(kit.kind === 'club' ? teamById(kit.team).name : t('Elige tu camiseta'))}
          onPointerLeave={() => setTip(undefined)}
          className="press flex h-14 w-full shrink-0 items-center gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03]"
        >
          <span className="grid size-14 shrink-0 place-items-center">
            {kit.kind === 'club' ? <KitArt kit={kit} size={42} /> : <Shirt {...ICON} size={24} className="text-gold" />}
          </span>
          <span aria-hidden className={words}>
            <span className="block truncate text-[13px] font-bold">{kit.kind === 'club' ? teamById(kit.team).name : t('Elige tu camiseta')}</span>
          </span>
        </button>
      </motion.nav>
      <AnimatePresence>
        {tip && !open && (
          <motion.div
            key="globo"
            aria-hidden
            initial={{ opacity: 0, x: -8, top: tip.y }}
            animate={{ opacity: 1, x: 0, top: tip.y }}
            exit={{ opacity: 0, x: -6 }}
            transition={spring}
            className="pointer-events-none fixed left-[108px] z-50 hidden lg:block"
          >
            <span className="hud-glass hud-solid relative block -translate-y-1/2 whitespace-nowrap rounded-2xl px-3 py-1.5">
              <span className="display block text-base uppercase leading-tight">{tip.title}</span>
              {tip.detail && <span className={`block text-[11px] font-bold ${tip.alive ? 'text-crimson' : 'text-muted'}`}>{tip.detail}</span>}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export const LiveDot = () => (
  <span className="absolute bottom-2 right-2 flex size-2" role="img" aria-label={t('Hay partidos en directo')}>
    <span className="absolute inset-0 animate-ping rounded-full bg-crimson motion-reduce:hidden" />
    <span className="relative size-2 rounded-full bg-crimson" />
  </span>
);
