import { motion } from 'framer-motion';
import { TABS, type Route } from '../App';
import { useLiveFootballData } from '../data/live/useLiveFootballData';
import { spring } from '../lib/core';
import { ICON } from './ui';

export function GlassDock({ active, onSelect }: { active: Route; onSelect: (r: Route) => void }) {
  const playing = Object.values(useLiveFootballData().matches).some((m) => m.state === 'in');
  return (
    <nav aria-label="Principal" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
      <div className="pointer-events-auto flex w-full max-w-md gap-1 rounded-[1.6rem] border border-white/[0.1] bg-surface/70 p-1.5 shadow-[0_20px_50px_-12px_rgb(0_0_0/0.9)] backdrop-blur-2xl">
        {TABS.map(({ id, label, icon: Icon }) => {
          const on = id === active;
          return (
            <motion.button
              key={id}
              type="button"
              whileTap={{ scale: 0.92 }}
              transition={spring}
              onClick={() => onSelect(id)}
              aria-current={on ? 'page' : undefined}
              className={`relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-[1.2rem] text-[11px] font-bold ${on ? 'text-volt' : 'text-muted'}`}
            >
              {on && <motion.span layoutId="dock" transition={spring} className="absolute inset-0 rounded-[1.2rem] border border-volt/25 bg-volt/10" />}
              <Icon {...ICON} size={22} className="relative" />
              {id === 'liga' && playing && (
                <span className="absolute right-[26%] top-2 flex size-2" role="img" aria-label="Hay partidos en directo">
                  <span className="absolute inset-0 animate-ping rounded-full bg-crimson motion-reduce:hidden" />
                  <span className="relative size-2 rounded-full bg-crimson" />
                </span>
              )}
              <span className="relative">{label}</span>
            </motion.button>
          );
        })}
      </div>
    </nav>
  );
}
