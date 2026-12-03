/*
 * La salida de una leyenda, como los grandes sobres del juego: se apagan las luces y se van
 * anunciando su país, su puesto y su club antes de que aparezca la carta entre rayos y confeti.
 */
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { countryEs } from '../data/countries';
import type { GamePlayer } from '../data/pools';
import { teamById } from '../data/teams';
import { t } from '../i18n';
import { play } from '../lib/audio';
import { spring } from '../lib/core';
import { confetti, vibrate } from '../lib/fx';
import { Flag, TeamCrest } from './club';
import { DraftCard } from './DraftCard';

/** Cuándo entra cada anuncio, en milisegundos: oscuridad, país, puesto, club y carta */
const AT = [700, 1500, 2300, 3200];
const CARD = AT.length;

export function DraftWalkout({ player, rating, onDone }: { player: GamePlayer; rating: number; onDone: () => void }) {
  const still = useReducedMotion();
  const [step, setStep] = useState(still ? CARD : 0);

  useEffect(() => {
    play('reveal');
    vibrate(30);
    if (still) return;
    const timers = AT.map((at, i) => setTimeout(() => setStep((s) => Math.max(s, i + 1)), at));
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
    confetti(['#8a5cff', '#00e5ff', '#ff6bf0', '#ffffff']);
    const timer = setTimeout(onDone, 3800);
    return () => clearTimeout(timer);
  }, [step]);

  const announce = [
    player.nation ? <Flag key="pais" nation={countryEs(player.nation)} size={150} /> : null,
    <span key="puesto" className="display text-[7rem] uppercase leading-none">{t(player.position)}</span>,
    <TeamCrest key="club" team={player.team} size={140} />,
  ];

  return createPortal(
    <motion.button
      type="button"
      aria-label={t('Toca para continuar')}
      onClick={(e) => { e.stopPropagation(); if (step < CARD) setStep(CARD); else onDone(); }}
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center overflow-hidden bg-[#05030f] text-white"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      {/* Haces violetas y azules que barren el estadio */}
      {[
        { left: '4%', color: 'rgb(138 92 255 / 0.55)', rotate: [-28, 4] },
        { left: '78%', color: 'rgb(0 229 255 / 0.45)', rotate: [28, -4] },
        { left: '42%', color: 'rgb(255 107 240 / 0.3)', rotate: [-12, 12] },
      ].map((beam, i) => (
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
          <motion.span aria-hidden className="pointer-events-none absolute inset-0 bg-white" initial={{ opacity: 0.9 }} animate={{ opacity: 0 }} transition={{ duration: 0.8 }} />
          {!still && (
            <motion.span
              aria-hidden
              className="pointer-events-none absolute size-[180vmax] rounded-full opacity-50"
              style={{
                background: 'repeating-conic-gradient(from 0deg, rgb(125 243 255 / 0.5) 0deg 4deg, transparent 4deg 18deg)',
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
            <motion.span key="espera" aria-hidden className="block size-24 rounded-full bg-[#7df3ff] blur-2xl" animate={{ scale: [0.5, 1.3, 0.7, 1.6], opacity: [0.3, 0.9, 0.5, 1] }} transition={{ duration: 0.7 }} exit={{ opacity: 0 }} />
          )}
          {step > 0 && step < CARD && (
            <motion.span key={step} className="block drop-shadow-[0_0_40px_rgb(125_243_255/0.8)]" initial={{ scale: 3.2, opacity: 0, filter: 'blur(16px)' }} animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }} exit={{ scale: 0.4, opacity: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }}>
              {announce[step - 1]}
            </motion.span>
          )}
        </AnimatePresence>
      </span>

      {step === CARD && (
        <span className="absolute inset-0 flex flex-col items-center justify-center px-4">
          <motion.span className="display block whitespace-nowrap bg-[linear-gradient(90deg,#ff6bf0,#7df3ff,#8a5cff)] bg-clip-text px-2 text-5xl uppercase italic text-transparent pc:text-7xl drop-shadow-[0_0_24px_rgb(125_243_255/0.7)]" initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring, delay: 0.35 }}>
            ★ {t('¡Leyenda!')} ★
          </motion.span>
          <motion.span className="relative mt-4 block w-52 drop-shadow-[0_0_50px_rgb(138_92_255/0.9)] pc:w-64" initial={{ rotateY: 720, scale: 0.15, y: 60 }} animate={{ rotateY: 0, scale: 1, y: 0 }} transition={{ duration: 1.2, ease: 'easeOut' }}>
            <DraftCard player={player} rating={rating} />
          </motion.span>
          <motion.span className="display mt-4 block text-center text-3xl uppercase" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9 }}>{player.name}</motion.span>
          <motion.span className="mt-1 block text-xs font-bold uppercase tracking-widest text-white/60" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4 }}>{teamById(player.team).name} · {t('Toca para continuar')}</motion.span>
        </span>
      )}
    </motion.button>,
    document.getElementById('app-frame') ?? document.body,
  );
}
