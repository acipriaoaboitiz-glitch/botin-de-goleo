/*
 * Tu futbolista, en la misma carta que el draft y el fantasy pero sin cara: media, puesto, apellido,
 * país y club, y el dorsal en el pico de abajo. El color es el de su rareza.
 * Cuanto más sube la media más rara es, y el salto se celebra con la carta girando.
 */
import { motion } from 'framer-motion';
import { useEffect, useState, type ReactNode } from 'react';
import { m, t } from '../i18n';
import { spring } from '../lib/core';
import { celebrate, confetti } from '../lib/fx';
import { nextRarity, RARITIES, rarityIndex, rarityOf, type Rarity } from '../logic/rarity';
import { CardShell, LOOKS } from './CardShell';
import { nameSize } from './DraftCard';
import { cardName } from '../logic/ratings';

export const RARITY_NAMES: Record<Rarity['id'], string> = {
  bronze: m('Bronce'), silver: m('Plata'), gold: m('Oro'), onyx: m('Oro único'),
  star: m('Estrella'), elite: m('Élite'), legend: m('Leyenda'), goat: m('GOAT'),
};

/** De oro para arriba llevan rayos y destello */
const shiny = (ovr: number) => rarityIndex(ovr) >= 2;

/** La esquina de siempre: la media grande, un filete y el puesto. */
function Corner({ ovr, position }: { ovr: number; position?: string }) {
  const look = LOOKS[rarityOf(ovr).metal];
  return (
    <span className="absolute flex w-[19px] flex-col items-center leading-none [text-shadow:0_1px_2px_rgb(0_0_0/0.65)]" style={{ left: 5, top: 12, color: look.ink }}>
      <b className="display flex h-[17px] items-center text-[18px] italic leading-none">{ovr}</b>
      <span aria-hidden className="my-[2px] h-px w-[12px]" style={{ background: look.rim[2] }} />
      {position && <b className="display text-[8.5px] uppercase leading-none">{position}</b>}
    </span>
  );
}

export function CareerCard({ name, number, ovr, position, flag, badge }: {
  name: string;
  number: number;
  ovr: number;
  position: string;
  flag: ReactNode;
  badge?: ReactNode;
}) {
  const rarity = rarityOf(ovr);
  const look = LOOKS[rarity.metal];
  // Como en el draft y el fantasy: solo el apellido
  const shown = cardName(name) || t('Apellido');
  const line = { background: `linear-gradient(90deg, transparent, ${look.rim[2]}, transparent)` };
  return (
    <CardShell metal={rarity.metal} special={shiny(ovr)} showcase>
      {/* Colocada como las demás cartas, pero con el centro libre */}
      <Corner ovr={ovr} position={position} />
      <span className="absolute inset-x-[6px] block text-center" style={{ top: 55 }}>
        <span aria-hidden className="mx-auto block h-px w-[46px]" style={line} />
        <span className="display block truncate px-0.5 uppercase italic leading-[14px] [text-shadow:0_1px_3px_rgb(0_0_0/0.8)]" style={{ color: look.ink, fontSize: nameSize(shown) - 1.5 }}>{shown}</span>
        <span aria-hidden className="mx-auto block h-px w-[46px]" style={line} />
        {/* País y club, en la misma fila que en las demás cartas */}
        <span className="mt-[2px] flex h-[11px] items-center justify-center gap-[4px]">
          {flag}
          {badge}
        </span>
      </span>
      {/* El dorsal, pequeño, en el pico de abajo */}
      <span className="display absolute block w-[20px] text-center text-[7.5px] leading-none [text-shadow:0_1px_2px_rgb(0_0_0/0.75)]" style={{ left: 22, top: 78.5, color: look.ink }}>
        {number}
      </span>
    </CardShell>
  );
}

/** Todas las rarezas, en pequeño, con la media a la que se consigue cada una. */
export function RarityShelf() {
  return (
    <div className="w-full">
      <h3 className="mb-2 text-center text-[11px] font-extrabold uppercase tracking-widest text-volt">{t('Tu carta evoluciona')}</h3>
      <ul className="grid grid-cols-4 gap-x-2 gap-y-2.5">
        {RARITIES.map((r, i) => (
          <motion.li key={r.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.07 }} className="text-center">
            <span className="mx-auto block max-w-16 drop-shadow-[0_6px_8px_rgb(0_0_0/0.6)]">
              <CardShell metal={r.metal} special={i >= 2}>
                <Corner ovr={r.from || 50} />
              </CardShell>
            </span>
            <span className="mt-1 block truncate text-[9px] font-extrabold uppercase tracking-wider" style={{ color: r.color }}>{t(RARITY_NAMES[r.id])}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

/** Dónde estás en la escalera de rarezas y lo que te falta para la siguiente. */
export function RarityLadder({ ovr }: { ovr: number }) {
  const at = rarityIndex(ovr);
  const next = nextRarity(ovr);
  return (
    <div>
      <div className="flex gap-1" aria-hidden>
        {RARITIES.map((r, i) => (
          <span key={r.id} className={`h-2 flex-1 rounded-full ${i <= at ? '' : 'bg-white/10'}`} style={i <= at ? { background: r.color, boxShadow: i === at ? `0 0 10px ${r.color}` : undefined } : undefined} />
        ))}
      </div>
      <p className="mt-1.5 text-center text-[11px] font-bold text-muted">
        {next ? <>{t('Puntos para la siguiente rareza: {n}', { n: next.from - ovr })} · <b style={{ color: next.color }}>{t(RARITY_NAMES[next.id])}</b></> : t('Rareza máxima')}
      </p>
    </div>
  );
}

/** La carta subiendo (o bajando) punto a punto; si cambia de rareza, gira y lo celebra. */
export function EvolvingCard({ from, to, still, render }: { from: number; to: number; still: boolean; render: (ovr: number) => ReactNode }) {
  const [ovr, setOvr] = useState(still ? to : from);
  useEffect(() => {
    if (ovr === to) return;
    const timer = setTimeout(() => setOvr(ovr + Math.sign(to - ovr)), ovr === from ? 650 : Math.min(180, 900 / Math.abs(to - from)));
    return () => clearTimeout(timer);
  }, [ovr, to]);
  const rarity = rarityOf(ovr);
  const changed = rarity.id !== rarityOf(from).id;
  const up = changed && ovr > from;

  useEffect(() => {
    if (!up || still) return;
    celebrate('goal', true);
    confetti([rarity.color, LOOKS[rarity.metal].shine, '#ffffff']);
  }, [rarity.id]);

  return (
    <div className="relative">
      {up && !still && (
        <motion.span
          key={rarity.id}
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-[42%] size-80 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: `repeating-conic-gradient(from 0deg, ${rarity.color}77 0deg 5deg, transparent 5deg 20deg)`, maskImage: 'radial-gradient(circle, #000, transparent 62%)' }}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1, rotate: 120 }}
          transition={{ scale: spring, opacity: { duration: 0.2 }, rotate: { duration: 6, ease: 'linear' } }}
        />
      )}
      <motion.div key={rarity.id} className="relative mx-auto w-36 drop-shadow-[0_14px_18px_rgb(0_0_0/0.7)]" initial={changed && !still ? { rotateY: -360, scale: 1.45 } : false} animate={{ rotateY: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 90, damping: 14 }}>
        {render(ovr)}
      </motion.div>
      <p role="status" className="relative mt-2 min-h-7">
        {up && (
          <motion.span initial={still ? false : { scale: 2.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring, delay: 0.25 }} className="display inline-block rounded-full border-2 bg-night/90 px-3 py-0.5 text-lg uppercase italic" style={{ borderColor: rarity.color, color: rarity.color, boxShadow: `0 0 24px ${rarity.color}99` }}>
            {t('¡Nueva rareza!')} {t(RARITY_NAMES[rarity.id])}
          </motion.span>
        )}
      </p>
    </div>
  );
}
