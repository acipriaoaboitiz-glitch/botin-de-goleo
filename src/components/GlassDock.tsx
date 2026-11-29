/* Barra de pestañas de abajo, como las de iOS y Android. */
import { motion } from 'framer-motion';
import { TABS, type Route } from '../App';
import { useLiveFootballData } from '../data/live/useLiveFootballData';
import { t } from '../i18n';
import { spring } from '../lib/core';
import { ICON } from './ui';

export function GlassDock({ active, onSelect }: { active: Route; onSelect: (r: Route) => void }) {
  const playing = Object.values(useLiveFootballData().matches).some((m) => m.state === 'in');
  return (
    <nav aria-label={t('Principal')} className="z-40 shrink-0 border-t border-white/10 bg-[#090d16]/90 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-2xl">
      <div className="flex">
        {TABS.map(({ id, label, icon: Icon }) => {
          const on = id === active;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-current={on ? 'page' : undefined}
              className={`relative flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold ${on ? 'text-volt' : 'text-muted'}`}
            >
              <span className="relative grid h-8 w-14 place-items-center">
                {on && <motion.span layoutId="dock" transition={spring} className="absolute inset-0 rounded-full border border-volt/30 bg-volt/15" />}
                <Icon {...ICON} size={22} className={`relative ${on ? 'drop-shadow-[0_0_8px_rgb(0_245_140/0.7)]' : ''}`} />
                {id === 'liga' && playing && (
                  <span className="absolute right-2 top-1 flex size-2" role="img" aria-label={t('Hay partidos en directo')}>
                    <span className="absolute inset-0 animate-ping rounded-full bg-crimson motion-reduce:hidden" />
                    <span className="relative size-2 rounded-full bg-crimson" />
                  </span>
                )}
              </span>
              <span className="max-w-full truncate">{t(label)}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
