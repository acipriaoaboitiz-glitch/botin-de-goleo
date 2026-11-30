/*
 * Presentación de la plantilla: el sobre, el once saliendo al campo línea a línea
 * (portería, defensa, medios y delantera), el banquillo y a jugar. Unos ocho
 * segundos, y siempre se puede saltar. Solo enseña lo repartido.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { SkipForward } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { competitionByCode, leagueLogo } from '../../data/competitions';
import { FORMATIONS } from '../../data/formations';
import { play, unlockAudio } from '../../lib/audio';
import { money, placeLineup, type FantasyState, type SquadPlayer } from '../../lib/fantasy';
import { confetti, vibrate } from '../../lib/fx';
import { useSettings } from '../../lib/settings';
import { t } from '../../i18n';
import { FutMini } from './FutMini';
import { Stage } from './SquadPitch';

const VOLT = '#B8FF00';
const CYAN = '#00E5FF';
const GOLD = '#F5B73B';
/** Cuándo pasa cada cosa, en milisegundos */
const OPEN_AT = 500;
/** Lo que dura la salida de cada línea y la pausa entre sus jugadores */
const LINE_MS = 1300;
const MATE_MS = 140;

type Phase = 'pack' | 'pitch' | 'bench' | 'ready';

/** Haces geométricos y partículas que suben. */
function Lights() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {[VOLT, CYAN, GOLD, VOLT].map((color, i) => (
        <motion.span
          key={i}
          className="absolute h-[140%] w-[3px] origin-top"
          style={{ left: `${12 + i * 26}%`, top: '-20%', background: `linear-gradient(to bottom, transparent, ${color}, transparent)`, rotate: i % 2 ? 24 : -24 }}
          animate={{ x: [-40, 40, -40], opacity: [0.15, 0.55, 0.15] }}
          transition={{ duration: 2.4 + i * 0.4, repeat: Infinity }}
        />
      ))}
      {Array.from({ length: 26 }, (_, i) => (
        <motion.span
          key={i}
          className="absolute size-[3px] rounded-full"
          style={{ left: `${(i * 37) % 100}%`, top: `${55 + ((i * 23) % 45)}%`, background: [VOLT, CYAN, GOLD][i % 3] }}
          animate={{ y: [0, -220], opacity: [0, 1, 0] }}
          transition={{ duration: 1.4 + (i % 5) * 0.2, delay: (i % 9) * 0.12, repeat: Infinity }}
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
  // Con ahorro de batería o sin animaciones se va directo al final
  const [still] = useState(() => settings.saver || window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [phase, setPhase] = useState<Phase>(still ? 'ready' : 'pack');
  const dialog = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  // La línea que está saliendo, empezando por la portería
  const [line, setLine] = useState(0);
  const [skipped, setSkipped] = useState(still);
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
  const lineName = { POR: t('Portería'), DEF: t('Defensa'), MED: t('Centro del campo'), DEL: t('Delantera') };
  const current = eleven.find((x) => x.slot.y === lines[line]);
  const starting = new Set(eleven.map((x) => x.player.id));
  const bench = data.squad.filter((p) => !starting.has(p.id));
  const stars = new Set([...eleven].sort((a, b) => b.player.points - a.player.points || b.player.value - a.player.value).slice(0, 3).map((x) => x.player.id));
  const total = eleven.reduce((a, x) => a + x.player.points, 0);
  const captain = data.lineup?.captain;
  const title = initial ? t('Tu plantilla inicial') : t('Tu plantilla');

  const later = (ms: number, run: () => void) => timers.current.push(setTimeout(run, ms));
  const stop = () => timers.current.splice(0).forEach(clearTimeout);

  const deploy = () => {
    stop();
    unlockAudio();
    play('flare');
    vibrate([40, 30, 80]);
    setPhase('pitch');
    lines.forEach((y, i) => later(i * LINE_MS, () => {
      setLine(i);
      play('card');
      if (eleven.some((x) => x.slot.y === y && stars.has(x.player.id))) vibrate(30);
    }));
    later(lines.length * LINE_MS, () => { setPhase('bench'); play('reveal'); });
    later(lines.length * LINE_MS + 1200, () => { setPhase('ready'); confetti([VOLT, CYAN, GOLD]); });
  };
  const skip = () => {
    stop();
    setSkipped(true);
    setPhase('ready');
  };

  useEffect(() => {
    dialog.current?.focus();
    unlockAudio();
    if (!still) {
      play('rumble');
      // Si no se pulsa, el sobre se abre solo
      later(OPEN_AT, deploy);
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    window.addEventListener('keydown', onKey);
    return () => {
      stop();
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const showBench = phase === 'bench' || phase === 'ready';
  const card = (p: SquadPlayer) => <FutMini player={p} captain={p.id === captain} />;

  return createPortal(
    <div ref={dialog} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="fixed inset-0 z-[70] flex flex-col overflow-hidden bg-[#04060a] outline-none">
      {!still && <Lights />}

      <div className="relative z-20 flex items-center justify-between gap-2 px-3 pt-[calc(env(safe-area-inset-top)+0.6rem)]">
        <span className="min-w-0">
          <span className="display block truncate text-2xl uppercase" style={{ color: VOLT }}>{title}</span>
          <span className="block truncate text-[11px] font-bold text-muted">{league} · {info.code === competition ? info.name : ''}</span>
        </span>
        {phase !== 'ready' && (
          <button type="button" onClick={skip} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.06] px-4 text-xs font-extrabold uppercase tracking-widest text-muted">
            {t('Saltar')} <SkipForward size={14} aria-hidden />
          </button>
        )}
      </div>

      <AnimatePresence mode="wait">
        {phase === 'pack' ? (
          <motion.div key="pack" className="relative flex flex-1 flex-col items-center justify-center gap-6" exit={{ opacity: 0, scaleX: 3, filter: 'brightness(3)' }} transition={{ duration: 0.25 }}>
            <motion.div initial={{ rotateY: -50, scale: 0.7, opacity: 0 }} animate={{ rotateY: [-14, 14], scale: 1, opacity: 1 }} transition={{ rotateY: { duration: 0.5, repeat: Infinity, repeatType: 'reverse' }, duration: 0.25 }} style={{ transformPerspective: 800, background: `conic-gradient(from 200deg, ${VOLT}, ${CYAN}, #7c3aed, ${GOLD}, ${VOLT})` }} className="aspect-[3/4] w-48 rounded-[24px] p-[3px] shadow-[0_0_70px_rgb(184_255_0/0.55)]">
              <span className="flex size-full flex-col items-center justify-between rounded-[22px] bg-[linear-gradient(155deg,#1b2233,#05070c_55%,#141c2c)] p-4 text-center">
                <b className="text-[10px] font-extrabold uppercase tracking-[0.3em]" style={{ color: CYAN }}>2026/27</b>
                {info.code === competition && !logoFailed ? (
                  <img src={leagueLogo(info)} alt="" referrerPolicy="no-referrer" onError={() => setLogoFailed(true)} className="size-24 object-contain" />
                ) : (
                  <span aria-hidden className="display text-7xl text-gold">★</span>
                )}
                <span className="display text-xl uppercase">Starter Pack</span>
              </span>
            </motion.div>
            <button type="button" onClick={deploy} className="display min-h-12 rounded-full px-8 text-xl uppercase text-night" style={{ background: VOLT }}>{t('Abrir plantilla')}</button>
          </motion.div>
        ) : (
          <motion.div key="pitch" className="relative z-10 flex min-h-0 flex-1 flex-col" initial={still ? false : { opacity: 0, scale: 1.15 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.25 }}>
            {/* Qué línea está saliendo */}
            <p aria-live="polite" className="flex h-9 items-end justify-center">
              {phase === 'pitch' && !skipped && current && (
                <motion.b key={line} initial={{ opacity: 0, letterSpacing: '0.6em' }} animate={{ opacity: 1, letterSpacing: '0.12em' }} transition={{ duration: 0.6 }} className="display text-2xl uppercase text-white">
                  {lineName[current.slot.role]}
                </motion.b>
              )}
            </p>
            <div className="relative mx-auto mb-2 mt-1 min-h-0 w-full max-w-xl flex-1" style={{ containerType: 'size' }}>
              <Stage />
              {eleven.map(({ slot, player }) => {
                const row = lines.indexOf(slot.y);
                const mate = eleven.filter((x) => x.slot.y === slot.y).findIndex((x) => x.player.id === player.id);
                // Las líneas que ya han salido se apagan un poco para mirar la nueva
                const dim = phase === 'pitch' && !skipped && row < line;
                return (
                  <div key={player.id} className={`absolute w-[min(19%,13.5cqh,5.2rem)] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-500 ${dim ? 'opacity-45' : ''}`} style={{ left: `${slot.x}%`, top: `${slot.y}%`, zIndex: Math.round(slot.y) }}>
                    <motion.div
                      key={String(skipped)}
                      initial={skipped ? false : { opacity: 0, scale: 2, y: -40, filter: 'brightness(3)' }}
                      animate={{ opacity: 1, scale: stars.has(player.id) && !skipped ? [2, 1.25, 1] : 1, y: 0, filter: 'brightness(1)' }}
                      transition={{ delay: skipped ? 0 : (row * LINE_MS + mate * MATE_MS) / 1000, duration: stars.has(player.id) ? 0.9 : 0.65, ease: 'easeOut' }}
                    >
                      {card(player)}
                    </motion.div>
                  </div>
                );
              })}
            </div>

            <motion.div initial={false} animate={{ y: showBench ? 0 : 140, opacity: showBench ? 1 : 0 }} transition={{ type: 'spring', stiffness: 260, damping: 28 }} className="border-t border-white/10 bg-black/75 px-3 py-2">
              <p className="mb-1 text-center text-[10px] font-extrabold uppercase tracking-widest" style={{ color: CYAN }}>{t('Banquillo (no influyen en puntos)')}</p>
              <ul className="no-scrollbar flex justify-start gap-2 overflow-x-auto pc:justify-center">
                {bench.map((p) => <li key={p.id} className="w-16 shrink-0 opacity-80">{card(p)}</li>)}
              </ul>
            </motion.div>

            <AnimatePresence>
              {phase === 'ready' && (
                <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="border-t border-white/10 bg-black/90 px-4 pb-[calc(env(safe-area-inset-bottom)+0.6rem)] pt-2">
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <p>
                      <span className="block text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Presupuesto')}</span>
                      <b className={`display text-2xl ${data.balance < 0 ? 'text-crimson' : ''}`} style={data.balance < 0 ? undefined : { color: VOLT }}>{money(data.balance)}</b>
                    </p>
                    <p>
                      <span className="block text-[10px] font-extrabold uppercase tracking-widest text-muted">{t('Puntos del once')}</span>
                      <b className="display text-2xl text-gold">{total}</b>
                    </p>
                  </div>
                  <motion.button type="button" onClick={onClose} whileTap={{ scale: 0.96 }} className="display mx-auto mt-1 block min-h-12 w-full max-w-xl rounded-full text-xl uppercase text-night" style={{ background: VOLT, boxShadow: '0 0 30px rgb(184 255 0 / 0.55)' }}>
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
