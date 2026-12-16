/* Filtro de competición: se desliza con el dedo y la elegida queda a la vista. */
import { motion } from 'framer-motion';
import { Globe2 } from 'lucide-react';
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
  /** Además de las ligas, "Todas" */
  modes?: boolean;
  allLabel?: string;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const id = useId();
  const options = [
    ...(modes
      ? [
          { code: 'todo', name: allLabel ?? t('Todo'), color: '#00f58c', icon: <Globe2 size={17} className="text-volt" /> },
        ]
      : []),
    ...COMPETITIONS.map((c) => ({ code: c.code, name: c.name, color: c.color, icon: <LeagueLogo competition={c} size={18} /> })),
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
            className={`relative flex min-h-11 shrink-0 items-center gap-2 rounded-full border pl-2 pr-3.5 text-[13px] font-bold transition-colors ${active ? 'border-transparent text-ink' : 'border-white/[0.07] bg-white/[0.035] text-muted hover:text-ink'}`}
          >
            {active && (
              <motion.span
                layoutId={id}
                transition={spring}
                className="absolute inset-0 rounded-full border"
                style={{ borderColor: `${o.color}cc`, background: `linear-gradient(180deg, ${o.color}4d, ${o.color}14)`, boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.18), 0 0 24px -8px ${o.color}` }}
              />
            )}
            <span aria-hidden className="relative grid size-7 place-items-center rounded-full bg-black/25">{o.icon}</span>
            <span className="relative whitespace-nowrap">{o.name}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
