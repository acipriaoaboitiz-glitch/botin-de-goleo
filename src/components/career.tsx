/* El espectáculo de la carrera: temporada a temporada, el partido clave y la gráfica. */
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { play } from '../lib/audio';
import { spring } from '../lib/core';
import { money } from '../lib/fantasy';
import { celebrate, confetti } from '../lib/fx';
import { useSettings } from '../lib/settings';
import { penalty, type Zone } from '../logic/arcade';
import { END_AGE, marketValue, START_AGE, type Position, type Season, type Trophy } from '../logic/career';
import { rivalShot } from '../logic/shootout';
import { m, t } from '../i18n';
import { levelOf } from '../logic/tiers';
import { PowerMeter } from './arcade';
import { Ball, Button, CountUp } from './ui';

const TIERS = {
  top: { name: m('Top'), color: '#ff4d6a' },
  gold: { name: m('Oro'), color: '#f5b73b' },
  platinum: { name: m('Platino'), color: '#34e0a1' },
  silver: { name: m('Plata'), color: '#cbd5e1' },
  bronze: { name: m('Bronce'), color: '#d08a52' },
};

/** Metal de la carta según la media: las mismas franjas que el Draft. */
export const tierOfOvr = (ovr: number) =>
  TIERS[levelOf(ovr)];

/** La media año a año, de los 16 a los 38. La línea se dibuja sola. */
export function OvrChart({ seasons, now }: { seasons: Season[]; now: number }) {
  const x = (age: number) => ((age - START_AGE) / (END_AGE - START_AGE)) * 300;
  const y = (ovr: number) => 80 - ((ovr - 45) / 54) * 74;
  const points = [...seasons.map((s) => [s.age, s.ovr]), [seasons.length ? seasons.at(-1)!.age + 1 : START_AGE, now]];
  const line = points.map(([a, o]) => `${x(a)},${y(o)}`).join(' ');
  const [lastAge, lastOvr] = points.at(-1)!;
  return (
    <svg viewBox="-14 -4 322 98" className="block w-full" role="img" aria-label={t('Evolución de la media')}>
      {[60, 70, 80, 90].map((v) => (
        <g key={v}>
          <path d={`M0 ${y(v)}H300`} stroke="#fff" strokeOpacity="0.08" />
          <text x="-2" y={y(v) + 2} textAnchor="end" fontSize="6" fill="#64748b">{v}</text>
        </g>
      ))}
      {[16, 20, 24, 28, 32, 36].map((a) => <text key={a} x={x(a)} y="90" textAnchor="middle" fontSize="6" fill="#64748b">{a}</text>)}
      <motion.polyline key={points.length} points={line} fill="none" stroke="#00f58c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
      <circle cx={x(lastAge)} cy={y(lastOvr)} r="3.5" fill={tierOfOvr(lastOvr).color} />
    </svg>
  );
}

/** Pasa las temporadas recién jugadas de una en una. Solo enseña: ya está todo guardado. */
export function SeasonReel({ seasons, after, badge, clubName, cupName, onClose }: {
  seasons: Season[];
  /** Media al terminar el tramo */
  after: number;
  badge: (club: string) => ReactNode;
  clubName: (club: string) => string;
  cupName: (trophy: Trophy, club: string) => ReactNode;
  onClose: () => void;
}) {
  const [settings] = useSettings();
  const still = useReducedMotion() || settings.saver;
  const [at, setAt] = useState(still ? seasons.length - 1 : 0);
  const season = seasons[at];
  const next = at + 1 < seasons.length ? seasons[at + 1].ovr : after;
  const change = next - season.ovr;
  const last = at === seasons.length - 1;
  const big = season.trophies.some((x) => x === 'champions' || x === 'mundial' || x === 'balon' || x === 'continente');

  useEffect(() => {
    if (season.trophies.length) celebrate('goal', big);
    else play(change > 0 ? 'correct' : 'card');
    if (last || still) return;
    const timer = setTimeout(() => setAt((n) => n + 1), season.trophies.length ? 2600 : 1800);
    return () => clearTimeout(timer);
  }, [at]);

  const headline = season.trophies.includes('balon') ? t('El mejor del planeta')
    : season.trophies.includes('mundial') ? t('Campeón del mundo')
    : big ? t('Noche histórica')
    : season.trophies.length ? t('Campeón')
    : season.goals >= 25 ? t('Temporada de récord')
    : change >= 4 ? t('Explosión de talento')
    : change < -1 ? t('Año difícil')
    : season.games < 14 ? t('Pocos minutos')
    : t('Temporada sólida');

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={headline} className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-night/95 p-4">
      <div className="w-full max-w-sm text-center">
        <div className="mb-3 flex justify-center gap-1.5" aria-hidden>
          {seasons.map((s, i) => <span key={s.age} className={`h-1.5 flex-1 rounded-full ${i <= at ? 'bg-volt' : 'bg-white/10'}`} />)}
        </div>
        <motion.div key={season.age} initial={still ? false : { rotateY: 90, scale: 0.85, opacity: 0 }} animate={{ rotateY: 0, scale: 1, opacity: 1 }} transition={spring} className="card p-5" style={{ borderColor: tierOfOvr(next).color }}>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-muted">{t('{n} años', { n: season.age })}</p>
          <motion.p initial={still ? false : { y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 }} className="display mt-1 text-3xl uppercase" style={{ color: tierOfOvr(next).color }}>
            {headline}
          </motion.p>
          <div className="mt-3 flex items-center justify-center gap-3">
            <motion.span initial={still ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ ...spring, delay: 0.2 }}>{badge(season.club)}</motion.span>
            <span className="display min-w-0 truncate text-2xl uppercase">{clubName(season.club)}</span>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {([[t('PJ'), season.games], [t('GLS'), season.goals], [t('AST'), season.assists]] as const).map(([label, value]) => (
              <div key={label} className="rounded-xl bg-black/40 py-2">
                <p className="text-[9px] font-extrabold uppercase tracking-widest text-muted">{label}</p>
                <Counter value={value} still={still} />
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-center gap-3">
            <p className="display text-5xl"><Counter value={next} from={season.ovr} still={still} big /></p>
            {change !== 0 && (
              <motion.span initial={still ? false : { y: change > 0 ? 12 : -12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }} className={`display flex items-center rounded-full px-2.5 py-1 text-xl text-night ${change > 0 ? 'bg-volt' : 'bg-crimson'}`}>
                {change > 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}{Math.abs(change)}
              </motion.span>
            )}
          </div>
          <p className="text-xs font-bold text-volt">{money(marketValue(next, season.age + 1))}</p>
          <ul className="mt-3 space-y-1.5">
            {season.trophies.map((trophy, i) => (
              <motion.li key={trophy} initial={still ? false : { scale: 0, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ ...spring, delay: 0.55 + i * 0.25 }} className="display rounded-full border border-gold/60 bg-gold/15 px-3 py-1.5 text-lg uppercase text-gold">
                {cupName(trophy, season.club)}
              </motion.li>
            ))}
          </ul>
        </motion.div>
        <div className="mt-3 flex gap-2">
          {!last && <Button variant="ghost" className="flex-1" onClick={onClose}>{t('Saltar')}</Button>}
          <Button className="flex-1" onClick={() => (last ? onClose() : setAt(at + 1))}>{last ? t('Continuar') : t('Siguiente')}</Button>
        </div>
      </div>
    </div>,
    document.getElementById('app-frame') ?? document.body,
  );
}

/** Número que sube desde cero (o desde donde estaba) al aparecer. */
function Counter({ value, from = 0, still, big }: { value: number; from?: number; still: boolean; big?: boolean }) {
  const [shown, setShown] = useState(still ? value : from);
  useEffect(() => {
    const timer = setTimeout(() => setShown(value), still ? 0 : 250);
    return () => clearTimeout(timer);
  }, [value, still]);
  return <CountUp value={shown} className={big ? undefined : 'display text-2xl'} />;
}

/* ---------------------------------------------------------------- Partido clave */

export type Action = 'tiro' | 'pase' | 'entrada' | 'parada';
export const actionOf = (position: Position): Action =>
  position === 'POR' ? 'parada' : ['DC', 'EI', 'ED'].includes(position) ? 'tiro' : ['MCO', 'MC', 'MI', 'MD'].includes(position) ? 'pase' : 'entrada';

const TEXT: Record<Action, { ask: string; button: string; win: string; lose: string }> = {
  tiro: { ask: m('Penalti decisivo: elige esquina y fuerza.'), button: m('¡Chutar!'), win: m('¡Gol! El título es vuestro.'), lose: m('No entra. Se escapa el título.') },
  pase: { ask: m('Último pase: para la barra en la zona marcada.'), button: m('¡Pasar!'), win: m('¡Asistencia de oro! Sois campeones.'), lose: m('El pase se queda corto.') },
  entrada: { ask: m('Van solos hacia tu portería: entra en el momento justo.'), button: m('¡Entrar!'), win: m('¡Corte providencial! Sois campeones.'), lose: m('Llegas tarde y encajáis.') },
  parada: { ask: m('Penalti en contra en el último minuto: ¿adónde te tiras?'), button: '', win: m('¡Paradón! Sois campeones.'), lose: m('Gol. Se escapa el título.') },
};
const ZONES: Zone[] = [1, 0].flatMap((row) => [0, 1, 2].map((col) => ({ col, row }) as Zone));
const spot = (z: Zone) => ({ left: `${[20, 50, 80][z.col]}%`, top: `${z.row === 1 ? 26 : 56}%` });

/** Una jugada que decides tú. Se resuelve una sola vez y avisa de si salió bien. */
export function KeyMatch({ action, title, onDone }: { action: Action; title: string; onDone: (won: boolean) => void }) {
  const [aim, setAim] = useState<Zone>();
  const [shot, setShot] = useState<{ won: boolean; ball: { left: string; top: string }; keeper: Zone }>();
  const done = useRef(false);
  const meter = action === 'pase' || action === 'entrada';

  const finish = (won: boolean, ball: { left: string; top: string }, keeper: Zone) => {
    if (done.current) return;
    done.current = true;
    setShot({ won, ball, keeper });
    if (won) {
      celebrate('goal', true);
      confetti();
    } else play('wrong');
  };
  const shoot = (power: number) => {
    if (!aim) return;
    const result = penalty(aim, power);
    const ball = result.result === 'fuera' ? { left: spot(aim).left, top: '3%' } : result.result === 'parada' ? spot(result.keeper) : spot(aim);
    finish(result.result === 'gol', ball, result.keeper);
  };
  const timing = (power: number) => {
    const won = power >= 55 && power <= 85;
    finish(won, { left: won ? '50%' : '82%', top: won ? '40%' : '70%' }, { col: won ? 1 : 0, row: 0 });
  };
  const dive = (zone: Zone) => {
    const result = rivalShot(zone);
    finish(result.result !== 'gol', result.result === 'fuera' ? { left: spot(result.aim).left, top: '3%' } : spot(result.aim), zone);
  };

  return (
    <motion.section initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="card !border-gold/60 p-3 text-center">
      <motion.p animate={{ opacity: [1, 0.5, 1] }} transition={{ repeat: 3, duration: 0.7 }} className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-crimson">● {t('Minuto 90')}</motion.p>
      <h3 className="display text-2xl uppercase text-gold">{title}</h3>
      <p className="text-xs text-muted">{t(TEXT[action].ask)}</p>
      <div className="relative mx-auto mt-2 aspect-[16/10] w-full max-w-md overflow-hidden rounded-2xl" style={{ background: 'linear-gradient(#0a1120 0 66%, #0d2417 66%)' }}>
        <div aria-hidden className="absolute left-[8%] right-[8%] top-[12%] h-[56%] rounded-t-md border-x-4 border-t-4 border-white" style={{ backgroundImage: 'repeating-linear-gradient(45deg, rgb(255 255 255 / 0.1) 0 1px, transparent 1px 12px), repeating-linear-gradient(-45deg, rgb(255 255 255 / 0.1) 0 1px, transparent 1px 12px)' }} />
        {/* el portero */}
        <motion.span aria-hidden className="display absolute grid size-11 place-items-center rounded-full border-2 border-white bg-crimson text-lg" style={{ x: '-50%', y: '-50%' }} initial={false} animate={shot ? spot(shot.keeper) : { left: '50%', top: '50%' }} transition={{ ...spring, stiffness: 220 }}>
          1
        </motion.span>
        <motion.span aria-hidden className="absolute" style={{ x: '-50%', y: '-50%' }} initial={false} animate={shot ? shot.ball : { left: '50%', top: '88%' }} transition={{ type: 'spring', stiffness: 170, damping: 22 }}>
          <Ball className="size-7" />
        </motion.span>
        {!shot && !meter && (
          <div className="absolute left-[9%] right-[9%] top-[13%] grid h-[54%] grid-cols-3 grid-rows-2 gap-1">
            {ZONES.map((z) => {
              const on = aim?.col === z.col && aim.row === z.row;
              return (
                <button key={`${z.col}${z.row}`} type="button" aria-label={`${t('Zona')} ${z.row ? 4 + z.col : 1 + z.col}`} aria-pressed={on} onClick={() => (action === 'parada' ? dive(z) : setAim(z))} className={`z-10 rounded-lg border border-dashed ${on ? 'border-volt bg-volt/30' : 'border-white/30'}`} />
              );
            })}
          </div>
        )}
        {shot && (
          <motion.p role="status" initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring, delay: 0.35 }} className={`display absolute inset-x-2 bottom-2 text-2xl uppercase [text-shadow:0_3px_12px_#000] ${shot.won ? 'text-volt' : 'text-crimson'}`}>
            {t(shot.won ? TEXT[action].win : TEXT[action].lose)}
          </motion.p>
        )}
      </div>
      <div className="mt-2">
        {shot ? (
          <Button className="w-full" onClick={() => onDone(shot.won)}>{t('Continuar')}</Button>
        ) : meter ? (
          <PowerMeter onStop={timing} label={t(TEXT[action].button)} />
        ) : action === 'tiro' && aim ? (
          <PowerMeter onStop={shoot} label={t(TEXT[action].button)} />
        ) : (
          <p className="text-sm font-bold">{t('Toca la portería.')}</p>
        )}
      </div>
    </motion.section>
  );
}
