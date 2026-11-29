/* Filtro de competición: se desliza con el dedo y la elegida queda a la vista. */
import { motion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { COMPETITIONS } from '../data/competitions';
import { t } from '../i18n';
import { spring } from '../lib/core';
import { Flag } from './club';

export function LeagueCarousel({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const strip = useRef<HTMLDivElement>(null);

  // Se desplaza solo la tira: scrollIntoView movería también la pantalla
  useEffect(() => {
    const box = strip.current;
    const active = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (box && active) box.scrollTo({ left: active.offsetLeft - (box.clientWidth - active.clientWidth) / 2, behavior: 'smooth' });
  }, [value]);

  return (
    <div ref={strip} role="group" aria-label={t('Competición')} className="no-scrollbar relative -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 py-1">
      {COMPETITIONS.map((c) => {
        const active = c.code === value;
        return (
          <motion.button
            key={c.code}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(c.code)}
            whileTap={{ scale: 0.94 }}
            className={`relative flex min-h-11 shrink-0 items-center gap-2 rounded-2xl border px-3 text-[13px] font-bold ${active ? 'border-transparent text-ink' : 'border-white/[0.08] bg-surface/80 text-muted'}`}
          >
            {active && (
              <motion.span
                layoutId="competition"
                transition={spring}
                className="absolute inset-0 rounded-2xl border-2"
                style={{ borderColor: c.color, background: `linear-gradient(160deg, ${c.color}59, ${c.color}14)` }}
              />
            )}
            <span className="relative"><Flag nation={c.nation} size={24} /></span>
            <span className="relative whitespace-nowrap">{c.name}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
