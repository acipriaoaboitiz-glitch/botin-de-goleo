/* Filtro de competición: se desliza con el dedo y la elegida queda a la vista. */
import { motion } from 'framer-motion';
import { Globe2, Star } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { COMPETITIONS, leagueLogo, type Competition } from '../data/competitions';
import { t } from '../i18n';
import { spring } from '../lib/core';
import { Flag } from './club';

/** Logo de la liga; si no carga, la bandera del país. */
export function LeagueLogo({ competition, size = 24 }: { competition: Competition; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Flag nation={competition.nation} size={size} />;
  return (
    <img
      src={leagueLogo(competition)}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
    />
  );
}

export function LeagueCarousel({ value, onChange, modes, allLabel }: {
  value: string;
  onChange: (code: string) => void;
  /** Además de las ligas, "Todas" y "Leyendas" */
  modes?: boolean;
  allLabel?: string;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const id = useId();
  const options = [
    ...(modes
      ? [
          { code: 'todo', name: allLabel ?? t('Todo'), color: '#00f58c', icon: <Globe2 size={20} className="text-volt" /> },
          { code: 'leyendas', name: t('Leyendas'), color: '#f5b73b', icon: <Star size={20} className="text-gold" fill="currentColor" /> },
        ]
      : []),
    ...COMPETITIONS.map((c) => ({ code: c.code, name: c.name, color: c.color, icon: <LeagueLogo competition={c} /> })),
  ];

  // Se desplaza solo la tira: scrollIntoView movería también la pantalla
  useEffect(() => {
    const box = strip.current;
    const active = box?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (box && active) box.scrollTo({ left: active.offsetLeft - (box.clientWidth - active.clientWidth) / 2, behavior: 'smooth' });
  }, [value]);

  return (
    <div ref={strip} role="group" aria-label={t('Competición')} className="no-scrollbar relative flex gap-2 overflow-x-auto px-3 py-2 pc:px-8 pc:py-3 grande:flex-wrap">
      {options.map((o) => {
        const active = o.code === value;
        return (
          <motion.button
            key={o.code}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.code)}
            whileTap={{ scale: 0.94 }}
            className={`relative flex min-h-11 shrink-0 items-center gap-2 rounded-2xl border px-3 text-[13px] font-bold ${active ? 'border-transparent text-ink' : 'border-white/[0.08] bg-surface/80 text-muted'}`}
          >
            {active && (
              <motion.span
                layoutId={id}
                transition={spring}
                className="absolute inset-0 rounded-2xl border-2"
                style={{ borderColor: o.color, background: `linear-gradient(160deg, ${o.color}59, ${o.color}14)` }}
              />
            )}
            <span aria-hidden className="relative">{o.icon}</span>
            <span className="relative whitespace-nowrap">{o.name}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
