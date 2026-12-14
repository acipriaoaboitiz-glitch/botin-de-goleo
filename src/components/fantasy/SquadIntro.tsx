/*
 * La presentación de la plantilla, como abrir un sobre: revienta, los jugadores pasan de uno en
 * uno (de menos a más, y los cracks salen antes a escena) y al final vuelan a su sitio en el campo.
 * Se puede tocar para ir más deprisa o saltar entera. Solo enseña lo repartido.
 */
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { SkipForward } from 'lucide-react';
import { useContext, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { competitionByCode, leagueLogo } from '../../data/competitions';
import { countryEs } from '../../data/countries';
import { FORMATIONS } from '../../data/formations';
import { teamById } from '../../data/teams';
import { t } from '../../i18n';
import { play, unlockAudio } from '../../lib/audio';
import { spring } from '../../lib/core';
import { money, placeLineup, type FantasyState, type SquadPlayer } from '../../lib/fantasy';
import { confetti, vibrate } from '../../lib/fx';
import { useSettings } from '../../lib/settings';
import { levelOf } from '../../logic/tiers';
import { LOOKS, type Metal } from '../CardShell';
import { Flag, TeamCrest } from '../club';
import { CountUp } from '../ui';
import { FutMini } from './FutMini';
import { Stage } from './SquadPitch';
import { RatingsContext, StarsContext } from './stars';

const VOLT = '#00f58c';
const GOLD = '#F5B73B';
/** Lo que tarda cada anuncio de un crack: país, puesto, club y carta */
const WALK = [450, 1050, 1650, 2350];
/** Cuánto se queda cada carta antes de pasar sola */
const STAY = 1500;
const BIG_STAY = 3200;
const LINE_MS = 750;
const MATE_MS = 110;

type Phase = 'pack' | 'cards' | 'pitch' | 'bench' | 'ready';

/** Haces que barren y chispas que suben, del color de lo que está saliendo. */
function Lights({ color }: { color: string }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {[8, 34, 62, 88].map((x, i) => (
        <motion.span
          key={x}
          className="absolute -top-16 h-[125%] w-16 origin-top blur-2xl"
          style={{ left: `${x}%`, background: `linear-gradient(to bottom, ${color}, transparent 78%)`, opacity: 0.35 }}
          animate={{ rotate: i % 2 ? [20, -6] : [-20, 6] }}
          transition={{ duration: 1.8 + i * 0.4, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' }}
        />
      ))}
      {Array.from({ length: 28 }, (_, i) => (
        <motion.span
          key={i}
          className="absolute size-1 rounded-full"
          style={{ left: `${(i * 37) % 100}%`, top: `${55 + ((i * 23) % 45)}%`, background: i % 3 ? color : '#fff' }}
          animate={{ y: [0, -260], opacity: [0, 1, 0] }}
          transition={{ duration: 1.5 + (i % 5) * 0.25, delay: (i % 9) * 0.13, repeat: Infinity }}
        />
      ))}
    </div>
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
  const [settings] = useSettings();
  const reduced = useReducedMotion();
  const stars = useContext(StarsContext);
  const ratings = useContext(RatingsContext);
  // Con ahorro de batería o sin animaciones se va directo al final
  const [still] = useState(() => settings.saver || !!reduced);
  const [phase, setPhase] = useState<Phase>(still ? 'ready' : 'pack');
  const [at, setAt] = useState(0);
  const [step, setStep] = useState(0);
  const [skipped, setSkipped] = useState(still);
  const dialog = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const close = useRef(onClose);
  close.current = onClose;
  const info = competitionByCode(competition);
  const [logoFailed, setLogoFailed] = useState(false);

  const byId = new Map(data.squad.map((p) => [p.id, p]));
  const formation = data.lineup?.formation ?? '4-3-3';
  const placed = placeLineup(formation, data.lineup?.players ?? data.squad.map((p) => p.id), (id) => byId.get(id)?.position);
  // De la portería a la delantera
  const eleven = FORMATIONS[formation]
    .flatMap((slot) => (placed[slot.id] ? [{ slot, player: byId.get(placed[slot.id])! }] : []))
    .sort((a, b) => b.slot.y - a.slot.y || a.slot.x - b.slot.x);
  const lines = [...new Set(eleven.map((x) => x.slot.y))];
  const starting = new Set(eleven.map((x) => x.player.id));
  const bench = data.squad.filter((p) => !starting.has(p.id));
  const total = eleven.reduce((a, x) => a + x.player.points, 0);
  const captain = data.lineup?.captain;
  const title = initial ? t('Tu plantilla inicial') : t('Tu plantilla');

  const rating = (p: SquadPlayer) => ratings.get(p.id) ?? 70;
  // Pasan de menos a más: lo mejor, al final
  const parade = [...data.squad].sort((a, b) => rating(a) - rating(b) || a.value - b.value);
  const now = parade[Math.min(at, parade.length - 1)];
  const big = !!now && (rating(now) >= 86 || at === parade.length - 1);
  const metal: Metal = now ? levelOf(rating(now)) : 'plain';
  const glow = phase === 'cards' ? LOOKS[metal].shine : VOLT;
  const shown = !big || step >= WALK.length;

  const later = (ms: number, run: () => void) => timers.current.push(setTimeout(run, ms));
  const stop = () => timers.current.splice(0).forEach(clearTimeout);

  const tear = () => {
    unlockAudio();
    play('sparkle');
    vibrate([40, 30, 80]);
    setPhase('cards');
  };
  /** Todos al campo, línea a línea */
  const deploy = () => {
    stop();
    setPhase('pitch');
    lines.forEach((_, i) => later(i * LINE_MS + 150, () => { play('card'); vibrate(20); }));
    later(lines.length * LINE_MS + 500, () => { setPhase('bench'); play('reveal'); });
    later(lines.length * LINE_MS + 1500, () => { setPhase('ready'); play('flare'); confetti([VOLT, '#38bdf8', GOLD]); });
  };
  const advance = () => {
    if (at + 1 < parade.length) {
      setAt(at + 1);
      setStep(0);
    } else deploy();
  };
  /** Tocar: si el crack aún se está anunciando, sale ya; si no, el siguiente */
  const tap = () => (shown ? advance() : setStep(WALK.length));
  const skip = () => {
    stop();
    setSkipped(true);
    setPhase('ready');
  };

  useEffect(() => {
    dialog.current?.focus();
    unlockAudio();
    if (!still) play('rumble');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    return () => {
      stop();
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // El sobre se abre solo si no se toca
  useEffect(() => {
    if (phase !== 'pack') return;
    const timer = setTimeout(tear, 4000);
    return () => clearTimeout(timer);
  }, [phase]);

  // Los anuncios de un crack, uno detrás de otro
  useEffect(() => {
    if (phase !== 'cards' || !big) return;
    const list = WALK.map((ms, i) => setTimeout(() => setStep((s) => Math.max(s, i + 1)), ms));
    return () => list.forEach(clearTimeout);
  }, [phase, at]);

  // La carta suena al salir y, pasado un momento, deja sitio a la siguiente
  useEffect(() => {
    if (phase !== 'cards') return;
    if (!shown) {
      if (step > 0) { play('card'); vibrate(30); }
      return;
    }
    play(big ? 'goal' : 'card');
    if (big) {
      vibrate([60, 50, 60, 50, 150]);
      confetti([LOOKS[metal].shine, '#ffffff', GOLD]);
    } else vibrate(15);
    const timer = setTimeout(advance, big ? BIG_STAY : STAY);
    return () => clearTimeout(timer);
  }, [phase, at, shown, step]);

  const showBench = phase === 'bench' || phase === 'ready';
  const card = (p: SquadPlayer) => <FutMini player={p} captain={p.id === captain} />;
  const announce = now && [
    now.nation ? <Flag key="pais" nation={countryEs(now.nation)} size={150} /> : <TeamCrest key="pais" team={now.team} size={120} />,
    <span key="puesto" className="display text-[7rem] uppercase italic leading-none">{t(now.position)}</span>,
    <TeamCrest key="club" team={now.team} size={150} />,
  ];

  return createPortal(
    <div ref={dialog} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="fixed inset-0 z-[70] flex flex-col overflow-hidden bg-[#04060a] outline-none">
      {!still && <Lights color={glow} />}

      <div className="relative z-30 flex items-center justify-between gap-2 px-3 pt-[calc(env(safe-area-inset-top)+0.6rem)]">
        <span className="min-w-0">
          <span className="display block truncate text-2xl uppercase italic text-volt">{title}</span>
          <span className="block truncate text-[11px] font-bold text-muted">{league} · {info.code === competition ? info.name : ''}</span>
        </span>
        {phase !== 'ready' && (
          <button type="button" onClick={skip} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.06] px-4 text-xs font-extrabold uppercase tracking-widest text-muted">
            {t('Saltar')} <SkipForward size={14} aria-hidden />
          </button>
        )}
      </div>

      <AnimatePresence mode="wait">
        {phase === 'pack' && (
          <motion.button key="pack" type="button" onClick={tear} className="relative z-10 flex flex-1 flex-col items-center justify-center gap-8" exit={{ opacity: 0, scale: 1.8, filter: 'brightness(4)' }} transition={{ duration: 0.3 }}>
            <motion.span aria-hidden className="absolute size-[150vmax] rounded-full opacity-40" style={{ background: 'repeating-conic-gradient(from 0deg, rgb(0 245 140 / 0.5) 0deg 4deg, transparent 4deg 18deg)', maskImage: 'radial-gradient(circle, #000, transparent 48%)' }} animate={{ rotate: 360 }} transition={{ duration: 18, repeat: Infinity, ease: 'linear' }} />
            <motion.span
              className="relative block aspect-[3/4.2] w-60 overflow-hidden rounded-[28px] p-[3px]"
              style={{ background: `conic-gradient(from 200deg, ${VOLT}, #38bdf8, #7c3aed, ${GOLD}, ${VOLT})`, boxShadow: '0 0 90px rgb(0 245 140 / 0.6)' }}
              initial={{ y: -420, rotate: -18, scale: 0.6 }}
              animate={{ y: [null, 0, -12, 0], rotate: [null, 0, -2.5, 2.5, 0], scale: 1 }}
              transition={{ y: { duration: 1.6, times: [0, 0.45, 0.75, 1], repeat: Infinity, repeatType: 'mirror' }, rotate: { duration: 1.6, times: [0, 0.4, 0.6, 0.8, 1], repeat: Infinity, repeatType: 'mirror' }, scale: { duration: 0.5 } }}
              whileTap={{ scale: 0.94 }}
            >
              <span className="relative flex size-full flex-col items-center justify-between overflow-hidden rounded-[26px] bg-[linear-gradient(155deg,#1b2947,#05070c_52%,#123b2b)] p-5 text-center">
                <span aria-hidden className="absolute inset-0 opacity-20" style={{ backgroundImage: 'repeating-linear-gradient(60deg, #fff 0 2px, transparent 2px 16px)' }} />
                <motion.span aria-hidden className="absolute inset-y-0 left-0 w-24 -skew-x-12 bg-white/30 blur-md will-change-transform" initial={{ x: '-150%' }} animate={{ x: '450%' }} transition={{ duration: 1.1, repeat: Infinity, repeatDelay: 0.9 }} />
                <span className="absolute inset-x-0 top-0 h-7 border-b-2 border-dashed border-white/50 bg-white/15" />
                <b className="relative mt-5 text-[11px] font-extrabold uppercase tracking-[0.35em] text-volt">2026/27</b>
                {info.code === competition && !logoFailed ? (
                  <img src={leagueLogo(info)} alt="" referrerPolicy="no-referrer" onError={() => setLogoFailed(true)} className="relative size-32 object-contain drop-shadow-[0_0_30px_rgb(255_255_255/0.45)]" />
                ) : (
                  <img src="./icon.svg" alt="" className="relative size-28 rounded-3xl" />
                )}
                <span className="relative">
                  <span className="display block text-4xl uppercase italic leading-none">{data.squad.length}</span>
                  <span className="display block text-xl uppercase text-gold">{t('jugadores')}</span>
                </span>
              </span>
            </motion.span>
            <motion.span className="display relative rounded-full bg-volt px-10 py-3 text-2xl uppercase italic text-night will-change-transform" animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 1.3, repeat: Infinity }}>
              {/* La onda que sale del botón: solo escala y opacidad */}
              <motion.span aria-hidden className="pointer-events-none absolute inset-0 rounded-full border-2 border-volt" animate={{ scale: [1, 1.35], opacity: [0.7, 0] }} transition={{ duration: 1.3, repeat: Infinity, ease: 'easeOut' }} />
              {t('Abrir plantilla')}
            </motion.span>
          </motion.button>
        )}

        {phase === 'cards' && now && (
          <motion.button key="cards" type="button" onClick={tap} aria-label={t('Toca para continuar')} className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.7 }} transition={{ duration: 0.25 }}>
            <motion.span aria-hidden className="absolute inset-0 bg-white" initial={{ opacity: 0.95 }} animate={{ opacity: 0 }} transition={{ duration: 0.55 }} />
            {big && shown && (
              <>
                <motion.span key={`f${at}`} aria-hidden className="pointer-events-none absolute inset-0 bg-white" initial={{ opacity: 0.9 }} animate={{ opacity: 0 }} transition={{ duration: 0.7 }} />
                <motion.span aria-hidden className="pointer-events-none absolute size-[160vmax] rounded-full opacity-45" style={{ background: `repeating-conic-gradient(from 0deg, ${LOOKS[metal].shine}88 0deg 4deg, transparent 4deg 17deg)`, maskImage: 'radial-gradient(circle, #000, transparent 52%)' }} animate={{ rotate: 360 }} transition={{ duration: 20, repeat: Infinity, ease: 'linear' }} />
              </>
            )}
            <span className="display relative text-lg uppercase tracking-widest text-muted">{at + 1} / {parade.length}</span>

            <span className="relative mt-2 grid h-[min(52vh,25rem)] w-full place-items-center" style={{ perspective: 1000 }}>
              <AnimatePresence mode="popLayout">
                {!shown ? (
                  <motion.span key={`w${at}-${step}`} className="grid place-items-center" style={{ textShadow: `0 0 34px ${glow}` }} initial={{ scale: 3.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.3, opacity: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }}>
                    {step === 0
                      ? <motion.span aria-hidden className="block size-24 rounded-full blur-2xl" style={{ background: glow }} animate={{ scale: [0.5, 1.6, 0.8, 2], opacity: [0.3, 1, 0.5, 1] }} transition={{ duration: 0.45 }} />
                      : announce?.[step - 1]}
                  </motion.span>
                ) : (
                  <motion.span
                    key={`c${at}`}
                    className="block w-[min(66vw,16rem)]"
                    style={{ filter: `drop-shadow(0 0 ${big ? 38 : 20}px ${glow})` }}
                    initial={big ? { rotateY: 900, scale: 0.1, y: 80 } : { rotateY: -110, x: 190, scale: 0.7, opacity: 0 }}
                    animate={{ rotateY: 0, scale: 1, x: 0, y: 0, opacity: 1 }}
                    // La anterior cae al montón de abajo
                    exit={{ y: 330, x: -90, scale: 0.22, rotate: -28, opacity: 0 }}
                    transition={big ? { duration: 1.1, ease: 'easeOut' } : { type: 'spring', stiffness: 240, damping: 24 }}
                  >
                    {card(now)}
                  </motion.span>
                )}
              </AnimatePresence>
            </span>

            <span className="relative mt-1 block h-24 w-full px-4 text-center">
              {shown && (
                <motion.span key={`i${at}`} className="block" initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: big ? 0.7 : 0.12 }}>
                  <span className="display block truncate text-4xl uppercase italic [text-shadow:0_3px_14px_#000]">{now.name}</span>
                  <span className="mt-0.5 flex items-center justify-center gap-2 text-xs font-bold text-muted">
                    <TeamCrest team={now.team} size={20} /> {teamById(now.team).name} · {t(now.position)}
                  </span>
                  <span className="display mt-0.5 block text-2xl text-gold">{money(now.value)} <span className="text-volt">· {now.points} {t('PTS')}</span></span>
                </motion.span>
              )}
            </span>

            {/* El montón de los que ya han salido */}
            <span aria-hidden className="relative mt-1 flex h-16 items-end justify-center">
              {parade.slice(0, at).slice(-8).map((p, i, list) => (
                <motion.span key={p.id} layout className="-ml-3 block w-11" initial={{ y: -40, opacity: 0, scale: 1.8 }} animate={{ y: Math.abs(i - (list.length - 1) / 2) * 2, opacity: 1, scale: 1, rotate: (i - (list.length - 1) / 2) * 5 }} transition={spring}>
                  <FutMini player={p} />
                </motion.span>
              ))}
            </span>
            <span className="relative mt-2 block pb-[calc(env(safe-area-inset-bottom)+0.6rem)] text-[11px] font-extrabold uppercase tracking-widest text-faint">{t('Toca para continuar')}</span>
          </motion.button>
        )}

        {(phase === 'pitch' || phase === 'bench' || phase === 'ready') && (
          <motion.div key="pitch" className="relative z-10 flex min-h-0 flex-1 flex-col" initial={still ? false : { opacity: 0, scale: 1.2 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }}>
            <p aria-live="polite" className="display flex h-9 items-end justify-center text-2xl uppercase italic tracking-widest">{formation}</p>
            <div className="relative mx-auto mb-2 mt-1 min-h-0 w-full max-w-xl flex-1" style={{ containerType: 'size' }}>
              <Stage />
              {eleven.map(({ slot, player }) => {
                const row = lines.indexOf(slot.y);
                const mate = eleven.filter((x) => x.slot.y === slot.y).findIndex((x) => x.player.id === player.id);
                const delay = skipped ? 0 : (row * LINE_MS + mate * MATE_MS) / 1000;
                return (
                  // Cada carta sale del centro, por encima de la pantalla, y cae en su sitio
                  <motion.div
                    key={player.id}
                    className="absolute w-[min(19%,12.5cqh,5.2rem)] -translate-x-1/2 -translate-y-1/2"
                    style={{ zIndex: Math.round(slot.y) }}
                    initial={skipped ? false : { left: '50%', top: '112%' }}
                    animate={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                    transition={{ type: 'spring', stiffness: 150, damping: 18, delay }}
                  >
                    <motion.div
                      initial={skipped ? false : { opacity: 0, scale: 2.8, rotate: (mate % 2 ? 1 : -1) * 38, rotateY: 360 }}
                      animate={{ opacity: 1, scale: stars.has(player.id) && !skipped ? [2.8, 0.85, 1.25, 1] : 1, rotate: 0, rotateY: 0 }}
                      transition={{ delay, duration: 0.75, ease: 'easeOut' }}
                    >
                      {card(player)}
                    </motion.div>
                    {/* La onda al aterrizar */}
                    {!skipped && <motion.span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto h-3 w-full rounded-full border-2 border-volt" initial={{ opacity: 0, scale: 0.3 }} animate={{ opacity: [0, 1, 0], scale: 2.1 }} transition={{ delay: delay + 0.55, duration: 0.55 }} />}
                  </motion.div>
                );
              })}
            </div>

            <motion.div initial={false} animate={{ y: showBench ? 0 : 140, opacity: showBench ? 1 : 0 }} transition={{ type: 'spring', stiffness: 260, damping: 28 }} className="border-t border-white/10 bg-black/75 px-3 py-2">
              <p className="mb-1 text-center text-[10px] font-extrabold uppercase tracking-widest text-sky-300">{t('Banquillo (no influyen en puntos)')}</p>
              <ul className="no-scrollbar flex justify-start gap-2 overflow-x-auto pc:justify-center">
                {bench.map((p) => <li key={p.id} className="w-14 shrink-0 opacity-85">{card(p)}</li>)}
              </ul>
            </motion.div>

            <AnimatePresence>
              {phase === 'ready' && (
                <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="border-t border-white/10 bg-black/90 px-4 pb-[calc(env(safe-area-inset-bottom)+0.6rem)] pt-2">
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <p>
                      <span className="block text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Presupuesto')}</span>
                      <b className={`display text-2xl ${data.balance < 0 ? 'text-crimson' : 'text-volt'}`}>{money(data.balance)}</b>
                    </p>
                    <p>
                      <span className="block text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Puntos del once')}</span>
                      <b className="display text-2xl text-gold"><CountUp value={total} /></b>
                    </p>
                  </div>
                  <motion.button type="button" onClick={onClose} whileTap={{ scale: 0.96 }} className="display mx-auto mt-1 block min-h-12 w-full max-w-xl rounded-full bg-volt text-xl uppercase italic text-night shadow-[0_0_30px_rgb(0_245_140/0.55)]">
                    {t('Confirmar equipo y entrar')} <span aria-hidden>⚽</span>
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.getElementById('app-frame') ?? document.body,
  );
}
