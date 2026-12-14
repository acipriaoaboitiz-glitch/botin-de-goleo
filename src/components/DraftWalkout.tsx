/*
 * La salida a escena de una carta, en tres tamaños (los ídolos, con sus colores): de 87 a 88, un
 * fogonazo y la carta; desde 89, se
 * apagan las luces y se anuncian país, puesto y club antes de la carta entre rayos y confeti; y las
 * leyendas tienen la suya, más larga, en violeta, con su nombre letra a letra y columna de luz.
 */
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { countryEs } from '../data/countries';
import { walkoutOf } from '../logic/draft';
import { useSettings } from '../lib/settings';
import { isTopCard, type GamePlayer } from '../data/pools';
import { originOf } from './origin';
import { t } from '../i18n';
import { play } from '../lib/audio';
import { spring } from '../lib/core';
import { confetti, vibrate } from '../lib/fx';
import { Flag, PlayerCrest } from './club';
import { cardFlare, DraftCard } from './DraftCard';
import { Tunnel } from './DraftPack';
import { PROMO_SKINS } from './promoSkins';
import { SPOT_LABEL } from '../data/formations';
import { positionsOf } from '../logic/positions';

const LOOKS = {
  idol: { bg: '#14040f', beams: ['rgb(255 120 30 / 0.55)', 'rgb(255 90 190 / 0.4)', 'rgb(255 200 120 / 0.3)'], rays: 'rgb(255 150 90 / 0.5)', glow: '#ff9a55', title: 'linear-gradient(90deg,#ff7ad0,#ffd29a,#ff7a1f)', confetti: ['#ff7a1f', '#ff3d8b', '#ffd29a', '#ffffff'] },
  legend: { bg: '#05030f', beams: ['rgb(138 92 255 / 0.55)', 'rgb(0 229 255 / 0.45)', 'rgb(255 107 240 / 0.3)'], rays: 'rgb(125 243 255 / 0.5)', glow: '#7df3ff', title: 'linear-gradient(90deg,#ff6bf0,#7df3ff,#8a5cff)', confetti: ['#8a5cff', '#00e5ff', '#ff6bf0', '#ffffff'] },
  star: { bg: '#0c0802', beams: ['rgb(245 183 59 / 0.55)', 'rgb(255 240 200 / 0.35)', 'rgb(255 140 40 / 0.3)'], rays: 'rgb(255 214 120 / 0.5)', glow: '#ffd978', title: 'linear-gradient(90deg,#f5b73b,#fff6d8,#f5b73b)', confetti: ['#f5b73b', '#fff1cc', '#ff9d2e', '#ffffff'] },
};

/** Cuándo entra cada anuncio, en milisegundos (el último es la carta), y cuánto se queda ella */
const TIMING = {
  flash: { at: [260], hold: 1300 },
  star: { at: [450, 1000, 1550, 2150], hold: 2600 },
  legend: { at: [850, 1550, 2250, 2950, 3750], hold: 3200 },
};

export function DraftWalkout({ player, rating, onDone }: { player: GamePlayer; rating: number; onDone: () => void }) {
  const [settings] = useSettings();
  const still = useReducedMotion() || settings.saver;
  const legend = isTopCard(player);
  const tier = walkoutOf(rating, legend) ?? 'flash';
  const promo = player.promo ? PROMO_SKINS[player.promo] : undefined;
  const look = legend ? LOOKS.legend : player.idol ? LOOKS.idol : promo?.walk ?? LOOKS.star;
  const { at, hold } = TIMING[tier];
  const CARD = at.length;
  const [step, setStep] = useState(still ? CARD : 0);

  useEffect(() => {
    play('reveal');
    vibrate(30);
    if (still) return;
    const timers = at.map((ms, i) => setTimeout(() => setStep((s) => Math.max(s, i + 1)), ms));
    return () => timers.forEach(clearTimeout);
  }, []);

  useEffect(() => {
    if (step > 0 && step < CARD) {
      play('card');
      vibrate(40);
    }
    if (step !== CARD) return;
    play('goal');
    vibrate([60, 50, 60, 50, 160]);
    if (!still) confetti(look.confetti);
    const again = tier === 'legend' && !still ? setTimeout(() => confetti(look.confetti), 900) : undefined;
    const timer = setTimeout(onDone, hold);
    return () => { clearTimeout(timer); clearTimeout(again); };
  }, [step]);

  const word = t('Leyenda').toUpperCase();
  const cheer = tier === 'legend' ? t('¡Leyenda!') : player.idol ? t('¡Ídolo!') : promo ? t(promo.cheer) : tier === 'star' ? t('¡Figura!') : t('¡Crack!');
  const announce = [
    ...(tier === 'legend' ? [
      <span key="palabra" className="display flex whitespace-nowrap text-6xl italic pc:text-8xl">
        {[...word].map((letter, i) => (
          <motion.span key={i} initial={{ opacity: 0, y: -40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.055, duration: 0.25 }}>{letter}</motion.span>
        ))}
      </span>,
    ] : []),
    player.nation ? <Flag key="pais" nation={countryEs(player.nation)} size={150} /> : null,
    <span key="puesto" className="display text-[7rem] uppercase leading-none">{t(SPOT_LABEL[positionsOf(player).main])}</span>,
    <PlayerCrest key="club" player={player} size={140} />,
    ...(tier === 'legend' ? [<span key="nivel" className="display text-[9rem] leading-none">{rating}</span>] : []),
  ];

  return createPortal(
    <motion.button
      type="button"
      aria-label={t('Toca para continuar')}
      onClick={(e) => { e.stopPropagation(); if (step < CARD) setStep(CARD); else onDone(); }}
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center overflow-hidden text-white"
      style={{ background: look.bg }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      {/* El pasillo de luz del color de la carta, como en los sobres del EA FC */}
      {tier !== 'flash' && <Tunnel color={cardFlare(player, rating)} still={still} />}
      {/* Haces de luz que barren el estadio */}
      {tier !== 'flash' && [
        { left: '4%', color: look.beams[0], rotate: [-28, 4] },
        { left: '78%', color: look.beams[1], rotate: [28, -4] },
        { left: '42%', color: look.beams[2], rotate: [-12, 12] },
      ].map((beam, i: number) => (
        <motion.span
          key={i}
          aria-hidden
          className="pointer-events-none absolute -top-16 h-[125%] w-24 origin-top blur-2xl"
          style={{ left: beam.left, background: `linear-gradient(to bottom, ${beam.color}, transparent 80%)` }}
          animate={still ? undefined : { rotate: beam.rotate }}
          transition={{ duration: 1.4 + i * 0.3, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
        />
      ))}

      {step === CARD && (
        <>
          <motion.span aria-hidden className="pointer-events-none absolute inset-0 bg-white" initial={{ opacity: 0.9 }} animate={{ opacity: 0 }} transition={{ duration: 0.55 }} />
          {/* La leyenda: columna de luz y ondas que se abren */}
          {tier === 'legend' && !still && (
            <>
              <motion.span aria-hidden className="pointer-events-none absolute inset-y-0 w-40 blur-2xl" style={{ background: `linear-gradient(to bottom, transparent, ${look.glow}, transparent)` }} initial={{ scaleX: 3, opacity: 0 }} animate={{ scaleX: 1, opacity: 0.55 }} transition={{ duration: 1 }} />
              {[0, 1, 2].map((i) => (
                <motion.span key={i} aria-hidden className="pointer-events-none absolute size-56 rounded-full border-2" style={{ borderColor: look.glow }} initial={{ scale: 0.2, opacity: 0.9 }} animate={{ scale: 4, opacity: 0 }} transition={{ duration: 2, delay: i * 0.55, repeat: Infinity, ease: 'easeOut' }} />
              ))}
            </>
          )}
          {tier !== 'flash' && !still && (
            <motion.span
              aria-hidden
              className="pointer-events-none absolute size-[180vmax] rounded-full opacity-50"
              style={{
                background: `repeating-conic-gradient(from 0deg, ${look.rays} 0deg 4deg, transparent 4deg 18deg)`,
                maskImage: 'radial-gradient(circle, #000 0%, transparent 55%)',
              }}
              animate={{ rotate: 360 }}
              transition={{ duration: 24, repeat: Infinity, ease: 'linear' }}
            />
          )}
        </>
      )}

      <span className="relative grid h-44 place-items-center">
        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.span key="espera" aria-hidden className="block size-24 rounded-full blur-2xl" style={{ background: look.glow }} animate={{ scale: [0.5, 1.3, 0.7, 1.6], opacity: [0.3, 0.9, 0.5, 1] }} transition={{ duration: 0.55 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} />
          )}
          {step > 0 && step < CARD && (
            <motion.span key={step} className="block" style={{ textShadow: `0 0 30px ${look.glow}` }} initial={{ scale: 3.2, opacity: 0, filter: 'blur(16px)' }} animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }} exit={{ scale: 0.4, opacity: 0, transition: { duration: 0.13 } }} transition={{ type: 'spring', stiffness: 360, damping: 26 }}>
              {announce[step - 1]}
            </motion.span>
          )}
        </AnimatePresence>
      </span>

      {step === CARD && (
        <span className="absolute inset-0 flex flex-col items-center justify-center px-4">
          <motion.span className="block" initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring, delay: 0.2 }}>
            <span className={`display block whitespace-nowrap bg-clip-text px-2 uppercase italic text-transparent pc:text-7xl ${cheer.length > 12 ? 'text-4xl' : 'text-5xl'}`} style={{ backgroundImage: look.title, filter: `drop-shadow(0 0 20px ${look.glow})` }}>
              ★ {cheer} ★
            </span>
          </motion.span>
          <motion.span className="relative mt-5 block w-56 pc:w-64" initial={still ? false : tier === 'legend' ? { rotateY: 720, scale: 0.6, y: -380 } : tier === 'star' ? { rotateY: 360, scale: 0.25, y: 60 } : { rotateY: 180, scale: 0.7, y: 0 }} animate={{ rotateY: 0, scale: 1, y: 0 }} transition={{ duration: tier === 'legend' ? 1.15 : tier === 'star' ? 0.8 : 0.42, ease: 'easeOut' }}>
            <span className="block" style={{ filter: `drop-shadow(0 0 34px ${look.glow})` }}>
              <DraftCard player={player} rating={rating} showcase />
            </span>
          </motion.span>
          <motion.span className="display mt-5 block text-center text-3xl uppercase" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>{player.name}</motion.span>
          <motion.span className="mt-1 block text-xs font-bold uppercase tracking-widest text-white/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.75 }}>{originOf(player)} · {t('Toca para continuar')}</motion.span>
        </span>
      )}
    </motion.button>,
    document.getElementById('app-frame') ?? document.body,
  );
}
