/* Abrir un sobre de la tienda: tiembla, revienta, la gran figura sale a escena y las cartas quedan a la vista. */
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { countryEs } from '../data/countries';
import { isTopCard, type GamePlayer } from '../data/pools';
import { t } from '../i18n';
import { play } from '../lib/audio';
import { spring } from '../lib/core';
import { confetti, vibrate } from '../lib/fx';
import { walkoutOf } from '../logic/draft';
import { spare, type PackType } from '../logic/packs';
import { keepDupes } from '../lib/wallet';
import { PlayerCrest } from './club';
import { originOf } from './origin';
import { CardSpots, cardFlare, DraftCard } from './DraftCard';
import { RowStats } from './RowStats';
import { DraftPack, FLARE_TEAR } from './DraftPack';
import { DraftWalkout } from './DraftWalkout';
import { fmtCoins } from '../logic/arcade';

export function PackOpening({ pack, cards, repeated, rating, onClose }: {
  pack: PackType;
  cards: GamePlayer[];
  /** Las que ya tenías: se han cambiado por monedas */
  repeated: Set<string>;
  rating: (p: GamePlayer) => number;
  onClose: () => void;
}) {
  // La mejor del sobre (las leyendas, por delante). Como en el FIFA 21, solo hay sobre con túnel y salida a escena
  // si trae una de 88 o más; si no, se abre en el acto y salen las cartas
  const best = [...cards].sort((a, b) => Number(isTopCard(b)) - Number(isTopCard(a)) || rating(b) - rating(a))[0];
  const big = !!walkoutOf(rating(best), isTopCard(best));
  const [step, setStep] = useState<'tearing' | 'walkout' | 'cards'>(big ? 'tearing' : 'cards');
  const [seen, setSeen] = useState(best);
  // Las repetidas: guardadas en Repetidos o, si así lo has elegido, cambiadas por monedas
  const [keep] = useState(keepDupes);
  const back = keep ? 0 : cards.reduce((total, p) => total + (repeated.has(p.id) ? spare(rating(p), isTopCard(p)) : 0), 0);

  useEffect(() => {
    if (step !== 'tearing') return;
    const timer = setTimeout(() => setStep(big ? 'walkout' : 'cards'), FLARE_TEAR * 1000);
    return () => clearTimeout(timer);
  }, [step]);

  useEffect(() => {
    if (step !== 'cards') return;
    play(big ? 'goal' : 'reveal');
    vibrate(40);
    if (big) confetti(['#f5b73b', '#fff1cc', '#8a5cff', '#00e5ff']);
  }, [step]);

  return createPortal(
    <motion.div role="dialog" aria-modal="true" aria-label={t(pack.name)} className="fixed inset-0 z-[70] flex overflow-y-auto bg-[#04060a]/[0.97] px-3 py-5" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <span aria-hidden className="pointer-events-none fixed left-1/2 top-1/2 size-[70vmax] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-25" style={{ background: `radial-gradient(circle, ${pack.foil[0]}, transparent 62%)` }} />
      <div className="relative m-auto w-full max-w-[44rem] pc:max-w-[60rem]">
        <p className="display text-center text-3xl uppercase italic">{t(pack.name)}</p>
        {step === 'tearing' && <DraftPack tone={t(pack.name)} foil={pack.foil} flare={cardFlare(best, rating(best))} onSkip={() => setStep('cards')} />}
        {step === 'walkout' && <DraftWalkout player={best} rating={rating(best)} onDone={() => setStep('cards')} />}
        {step === 'cards' && (
          <>
            {/* El fogonazo del sobre se apaga y quedan las cartas */}
            {big && <motion.span aria-hidden className="pointer-events-none fixed inset-0 z-10" style={{ background: `radial-gradient(circle at 50% 50%, #fff, ${cardFlare(best, rating(best))} 35%, transparent 80%)` }} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }} />}
            <ul className="mt-5 flex justify-center gap-1.5 pc:gap-4">
              {cards.map((p, i) => (
                <motion.li key={p.id} className={`min-w-0 flex-1 ${cards.length === 1 ? 'max-w-44 pc:max-w-56' : 'max-w-32 pc:max-w-44'}`} initial={{ opacity: 0, rotateY: 90, y: -30 }} animate={{ opacity: 1, rotateY: 0, y: seen.id === p.id && cards.length > 1 ? -8 : 0 }} transition={{ ...spring, delay: i * 0.07 }}>
                  <button type="button" onClick={() => setSeen(p)} aria-pressed={seen.id === p.id} aria-label={`${p.name}, ${rating(p)}`} className={`block w-full rounded-lg ${seen.id === p.id && cards.length > 1 ? 'drop-shadow-[0_0_14px_rgb(0_245_140/0.8)]' : cards.length > 1 ? 'brightness-[0.6] saturate-[0.75] transition-[filter] hover:brightness-90' : ''}`}>
                    <DraftCard player={p} rating={rating(p)} />
                  </button>
                  <span className={`display mt-1.5 block truncate rounded-full text-center text-[11px] uppercase leading-5 ${repeated.has(p.id) ? 'bg-white/10 text-muted' : 'bg-volt text-night'}`}>
                    {repeated.has(p.id) ? (keep ? t('Repetida') : `+${spare(rating(p), isTopCard(p))}`) : t('Nueva')}
                  </span>
                </motion.li>
              ))}
            </ul>
            <div className="mt-4 text-center">
              <p className="display text-2xl uppercase leading-tight">{seen.name}</p>
              <p className="mt-1 flex items-center justify-center gap-1.5 text-xs text-muted">
                <PlayerCrest player={seen} size={16} />
                <span className="truncate">{originOf(seen)}{seen.nation ? ` · ${countryEs(seen.nation)}` : ''}</span>
              </p>
              <CardSpots player={seen} center />
              <span className="mx-auto mt-3 block w-fit">
                <RowStats player={seen} rating={rating(seen)} big />
              </span>
              {back > 0 && <p className="mt-3 text-sm font-bold text-gold">{t('Repetidas cambiadas por {n} monedas', { n: fmtCoins(back) })}</p>}
              {keep && repeated.size > 0 && <p className="mt-3 text-sm font-bold text-[#7dd3fc]">{t('{n} repetidas guardadas en Repetidos', { n: repeated.size })}</p>}
              <button type="button" onClick={onClose} className="display mx-auto mt-4 flex min-h-12 w-full max-w-sm items-center justify-center rounded-2xl bg-volt text-xl uppercase text-night">
                {t('Guardar en mi colección')}
              </button>
            </div>
          </>
        )}
      </div>
    </motion.div>,
    document.getElementById('app-frame') ?? document.body,
  );
}
