/*
 * Presentación de la plantilla a pantalla completa: el sobre, las tres estrellas
 * una a una y las quince cartas. Solo enseña lo que el servidor ya ha repartido.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { SkipForward } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { competitionByCode, leagueLogo } from '../../data/competitions';
import { countryEs } from '../../data/countries';
import { teamById } from '../../data/teams';
import { play, unlockAudio } from '../../lib/audio';
import { useCardWidth } from '../../lib/cardWidth';
import { average, money, useArt, type FantasyState, type SquadPlayer } from '../../lib/fantasy';
import { confetti, vibrate } from '../../lib/fx';
import { useSettings } from '../../lib/settings';
import { locale, t } from '../../i18n';
import { countryName } from '../../i18n/countries';
import { Flag, TeamCrest, TeamShirt } from '../club';
import { FutCard, tierOf } from '../FutCard';

const SEASON = '2026/27';
/** Lo que dura cada paso de una estrella: bandera y puesto, club, carta (1,5 s cada una) */
const STEPS = [400, 400, 700];
/** La mejor se queda un poco más antes de abrir las quince */
const FINALE = 300;
/** Lo que tarda en irse el sobre: la primera bandera no se ve antes */
const PACK_OUT = 350;
const ORDER = { POR: 0, DEF: 1, MED: 2, DEL: 3 };

type Phase = 'pack' | 'stars' | 'grid';

/** Focos que se mueven y motas doradas y verdes subiendo. */
function Stadium() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {[
        { left: '2%', from: 8, to: 34, color: 'rgb(0 245 140 / 0.22)', time: 5.5 },
        { left: '42%', from: -18, to: 18, color: 'rgb(255 255 255 / 0.14)', time: 4.2 },
        { left: '80%', from: -34, to: -8, color: 'rgb(245 183 59 / 0.22)', time: 6.4 },
      ].map((beam) => (
        <motion.span
          key={beam.left}
          className="absolute -top-[12%] h-[85%] w-[18%] origin-top blur-xl"
          style={{ left: beam.left, background: `linear-gradient(to bottom, ${beam.color}, transparent)`, clipPath: 'polygon(40% 0, 60% 0, 100% 100%, 0 100%)' }}
          animate={{ rotate: [beam.from, beam.to, beam.from] }}
          transition={{ duration: beam.time, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
      {Array.from({ length: 22 }, (_, i) => (
        <motion.span
          key={i}
          className="absolute rounded-full"
          style={{
            left: `${(i * 47) % 100}%`,
            top: `${35 + ((i * 29) % 65)}%`,
            width: 2 + (i % 3),
            height: 2 + (i % 3),
            background: i % 2 ? '#f5b73b' : '#00f58c',
          }}
          animate={{ y: [0, -140 - (i % 5) * 30], opacity: [0, 0.9, 0] }}
          transition={{ duration: 3 + (i % 4), delay: (i % 7) * 0.4, repeat: Infinity }}
        />
      ))}
    </div>
  );
}

function Pack({ competition, title, league, onOpen }: { competition: string; title: string; league: string; onOpen: () => void }) {
  const info = competitionByCode(competition);
  const [failed, setFailed] = useState(false);
  return (
    <motion.div
      key="pack"
      className="relative flex flex-1 flex-col items-center justify-center gap-8 px-6"
      exit={{ opacity: 0, scale: 1.35 }}
      transition={{ duration: 0.35 }}
    >
      <motion.div
        initial={{ y: 60, opacity: 0, rotateY: -35 }}
        animate={{ y: [0, -10, 0], opacity: 1, rotateY: [-9, 9, -9] }}
        transition={{ opacity: { duration: 0.6 }, y: { duration: 3.2, repeat: Infinity }, rotateY: { duration: 4.5, repeat: Infinity } }}
        style={{ transformPerspective: 900 }}
        className="relative aspect-[3/4] w-[64%] max-w-64 overflow-hidden rounded-[26px] p-[2px] shadow-[0_40px_80px_-30px_rgb(245_183_59/0.65)]"
      >
        <span aria-hidden className="absolute inset-0 bg-[conic-gradient(from_210deg,#ffe7a8,#7a5310,#00f58c,#38bdf8,#8b5cf6,#f5b73b,#ffe7a8)]" />
        <span className="relative flex size-full flex-col items-center justify-between rounded-[24px] bg-[linear-gradient(155deg,#2a3147,#0b0f17_45%,#1d2335_75%,#0b0f17)] p-4 text-center">
          <b className="text-[11px] font-extrabold uppercase tracking-[0.35em] text-gold">{SEASON}</b>
          {info.code === competition && !failed ? (
            <img src={leagueLogo(info)} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="size-[58%] object-contain drop-shadow-[0_8px_24px_rgb(0_0_0/0.8)]" />
          ) : (
            <span aria-hidden className="display text-7xl text-gold">★</span>
          )}
          <span>
            <span className="display block text-2xl uppercase">{title}</span>
            <span className="block truncate text-xs font-bold text-muted">{league}</span>
          </span>
          <motion.span
            aria-hidden
            className="absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/30 to-transparent"
            initial={{ left: '-50%' }}
            animate={{ left: '140%' }}
            transition={{ duration: 1.3, repeat: Infinity, repeatDelay: 1 }}
          />
        </span>
      </motion.div>
      <motion.button
        type="button"
        onClick={onOpen}
        whileTap={{ scale: 0.94 }}
        animate={{ boxShadow: ['0 0 18px rgb(0 245 140 / 0.45)', '0 0 42px rgb(0 245 140 / 0.9)', '0 0 18px rgb(0 245 140 / 0.45)'] }}
        transition={{ boxShadow: { duration: 1.6, repeat: Infinity } }}
        className="display min-h-14 rounded-full bg-volt px-9 text-2xl uppercase text-night"
      >
        {t('Abrir plantilla')}
      </motion.button>
    </motion.div>
  );
}

function Star({ player, step, badge, captain, onNext }: {
  player: SquadPlayer; step: number; badge: string; captain?: string; onNext: () => void;
}) {
  const art = useArt();
  const width = Math.min(230, useCardWidth(1, 230) * 0.9);
  const nation = player.nation ? countryEs(player.nation) : undefined;
  return (
    <button type="button" onClick={onNext} aria-label={t('Siguiente')} className="relative flex flex-1 flex-col items-center justify-center gap-4 px-6">
      <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 size-[120%] -translate-x-1/2 -translate-y-1/2 bg-[radial-gradient(closest-side,rgb(245_183_59/0.28),transparent)]" />
      {/* Sin salidas animadas: cada paso entra en cuanto le toca */}
      {step === 0 && (
        <motion.span key={`${player.id}-who`} className="relative flex flex-col items-center gap-4" initial={{ scale: 2.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.2 }}>
          {nation && <Flag nation={nation} size={96} />}
          {nation && <b className="text-sm font-extrabold uppercase tracking-[0.3em] text-muted">{countryName(nation)}</b>}
          <b className="display text-7xl uppercase text-gold [text-shadow:0_0_30px_rgb(245_183_59/0.8)]">{t(player.position)}</b>
        </motion.span>
      )}
      {step === 1 && (
        <motion.span key={`${player.id}-club`} className="relative flex flex-col items-center gap-3" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.2 }}>
          <TeamCrest team={player.team} size={90} />
          <b className="display text-3xl uppercase">{teamById(player.team).name}</b>
          <TeamShirt team={player.team} number={player.number ?? undefined} size={150} />
        </motion.span>
      )}
      {step === 2 && (
        <motion.span key={`${player.id}-card`} className="relative flex flex-col items-center gap-4" initial={{ scale: 0.3, y: 90, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 20 }}>
          <b className="rounded-full bg-gradient-to-r from-[#ffe7a8] to-[#f5b73b] px-4 py-1 text-xs font-extrabold uppercase tracking-widest text-night">{badge}</b>
          <FutCard player={art(player)} width={width} value={average(player).toLocaleString(locale())} label={t('media')} nation={player.nation} position={t(player.position)} tier={tierOf(player.value)} highlight />
          <span className="display text-3xl text-volt">{money(player.value)}</span>
          {captain && <b className="text-xs font-extrabold uppercase tracking-widest text-gold">{captain}</b>}
        </motion.span>
      )}
    </button>
  );
}

export function SquadIntro({ data, competition, league, initial, onClose }: {
  data: FantasyState;
  competition: string;
  league: string;
  /** Recién repartida; al repetirla ya no se le llama inicial */
  initial: boolean;
  onClose: () => void;
}) {
  const art = useArt();
  const width = useCardWidth(3, 124, 8);
  const [settings] = useSettings();
  // Con ahorro de batería o sin animaciones se va directo a las cartas
  const [still] = useState(() => settings.saver || window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [phase, setPhase] = useState<Phase>(still ? 'grid' : 'pack');
  const [[star, step], setBeat] = useState([0, 0]);
  const [flare, setFlare] = useState(0);
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  const best = [...data.squad].sort((a, b) => b.value - a.value || average(b) - average(a));
  // Se enseñan de menor a mayor: la mejor, al final
  const stars = best.slice(0, 3).reverse();
  const starters = new Set(data.lineup?.players ?? []);
  const squad = [...data.squad].sort((a, b) => Number(starters.has(b.id)) - Number(starters.has(a.id)) || ORDER[a.position] - ORDER[b.position] || b.value - a.value);
  const captain = data.lineup?.captain;
  const title = initial ? t('Tu plantilla inicial') : t('Tu plantilla');

  const next = () => {
    if (star < stars.length - 1) setBeat([star + 1, 0]);
    else {
      setFlare((n) => n + 1);
      setPhase('grid');
    }
  };
  const advance = useRef(() => {});
  advance.current = () => (step < STEPS.length - 1 ? setBeat([star, step + 1]) : next());

  useEffect(() => {
    dialog.current?.focus();
    unlockAudio();
    if (!still) play('rumble');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (phase !== 'stars') return;
    if (step === 0) {
      play('reveal');
      vibrate(25);
    }
    if (step === 2) {
      play('card');
      vibrate([30, 40, 60]);
      if (star === stars.length - 1) confetti(['#f5b73b', '#ffe7a8', '#00f58c']);
    }
    const last = star === stars.length - 1 && step === STEPS.length - 1;
    const first = star === 0 && step === 0;
    const timer = setTimeout(() => advance.current(), STEPS[step] + (first ? PACK_OUT : 0) + (last ? FINALE : 0));
    return () => clearTimeout(timer);
  }, [phase, star, step]);

  const open = () => {
    unlockAudio();
    play('flare');
    vibrate([40, 30, 90]);
    setFlare((n) => n + 1);
    setPhase('stars');
  };

  const shown = stars[star];

  return createPortal(
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      className="fixed inset-0 z-[70] flex flex-col overflow-hidden bg-[#04060a] outline-none"
    >
      {!still && <Stadium />}

      <div className="relative z-10 flex justify-end px-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        {phase !== 'grid' && (
          <button type="button" onClick={onClose} className="flex min-h-11 items-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.06] px-4 text-xs font-extrabold uppercase tracking-widest text-muted">
            {t('Saltar')} <SkipForward size={14} aria-hidden />
          </button>
        )}
      </div>

      <AnimatePresence mode="wait">
        {phase === 'pack' && <Pack competition={competition} title={title} league={league} onOpen={open} />}
        {phase === 'stars' && shown && (
          <motion.div key="stars" className="relative flex min-h-0 flex-1 flex-col" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Star
              player={shown}
              step={step}
              badge={initial ? t('Estrella inicial') : t('Estrella')}
              captain={shown.id === captain ? t('Capitán') : shown.id === best[0].id ? t('Capitán sugerido') : undefined}
              onNext={() => advance.current()}
            />
            <div aria-hidden className="flex justify-center gap-2 pb-8">
              {stars.map((p, i) => (
                <span key={p.id} className={`h-1.5 rounded-full ${i === star ? 'w-8 bg-gold' : 'w-3 bg-white/20'}`} />
              ))}
            </div>
          </motion.div>
        )}
        {phase === 'grid' && (
          <motion.div key="grid" className="relative flex min-h-0 flex-1 flex-col" initial={still ? false : { scale: 1.25, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5, ease: 'easeOut' }}>
            <div className="px-4 pb-3 text-center">
              <h2 className="display text-3xl uppercase">{title}</h2>
              <p className="truncate text-xs font-bold text-muted">{league}</p>
            </div>
            <motion.ul
              className="no-scrollbar grid min-h-0 flex-1 grid-cols-3 content-start justify-items-center gap-2 overflow-y-auto overscroll-contain px-3 pb-4"
              initial={still ? false : 'hidden'}
              animate="shown"
              variants={{ shown: { transition: { staggerChildren: 0.05, delayChildren: 0.25 } } }}
            >
              {squad.map((p) => (
                <motion.li key={p.id} variants={{ hidden: { rotateY: 90, opacity: 0 }, shown: { rotateY: 0, opacity: 1 } }} style={{ transformPerspective: 700 }}>
                  <FutCard
                    player={art(p)}
                    width={width}
                    value={average(p).toLocaleString(locale())}
                    nation={p.nation}
                    position={t(p.position)}
                    tier={tierOf(p.value)}
                    footer={
                      <span className={`text-[9px] font-extrabold uppercase tracking-widest ${starters.has(p.id) ? 'text-volt' : 'text-muted'}`}>
                        {p.id === captain ? t('Capitán') : starters.has(p.id) ? t('Titular') : t('Suplente')}
                      </span>
                    }
                  />
                </motion.li>
              ))}
            </motion.ul>
            <div className="border-t border-white/[0.1] bg-black/70 px-4 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-3">
              <div className="grid grid-cols-2 gap-2 text-center">
                <p>
                  <span className="block text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Valor de la plantilla')}</span>
                  <b className="display text-2xl text-gold">{money(data.squad.reduce((sum, p) => sum + p.value, 0))}</b>
                </p>
                <p>
                  <span className="block text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Presupuesto')}</span>
                  <b className={`display text-2xl ${data.balance < 0 ? 'text-crimson' : 'text-volt'}`}>{money(data.balance)}</b>
                </p>
              </div>
              <motion.button type="button" onClick={onClose} whileTap={{ scale: 0.96 }} className="display mt-2 min-h-14 w-full rounded-full bg-volt text-2xl uppercase text-night shadow-[0_0_30px_rgb(0_245_140/0.55)]">
                {t('Ir a mi equipo')} <span aria-hidden>⚽</span>
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Las estrellas se cargan mientras el sobre está cerrado, para que entren con su foto */}
      {phase === 'pack' && (
        <div aria-hidden className="pointer-events-none absolute left-0 top-0 flex w-full opacity-0">
          {stars.map((p) => (
            <FutCard key={p.id} player={art(p)} width={100} />
          ))}
        </div>
      )}

      {flare > 0 && !still && (
        <motion.span
          key={flare}
          aria-hidden
          className="pointer-events-none absolute inset-0 z-20 bg-[radial-gradient(circle,#fff,rgb(255_231_168/0.85)_30%,transparent_72%)]"
          initial={{ opacity: 1, scale: 0.4 }}
          animate={{ opacity: 0, scale: 2.4 }}
          transition={{ duration: 0.75, ease: 'easeOut' }}
        />
      )}
    </div>,
    document.getElementById('app-frame') ?? document.body,
  );
}
