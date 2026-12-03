/* El espectáculo de la carrera: temporada a temporada, el partido clave y la gráfica. */
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { play } from '../lib/audio';
import { spring } from '../lib/core';
import { money } from '../lib/fantasy';
import { celebrate, confetti } from '../lib/fx';
import { useSettings } from '../lib/settings';
import type { Zone } from '../logic/arcade';
import { takePenalty, zoneOf, type Spot } from '../logic/penalty';
import { END_AGE, marketValue, START_AGE, type Position, type Season, type Trophy } from '../logic/career';
import { rivalShot } from '../logic/shootout';
import { m, t } from '../i18n';
import { rarityOf } from '../logic/rarity';
import { AimRing } from './AimRing';
import { PowerMeter } from './arcade';
import { EvolvingCard } from './CareerCard';
import { BallArt, Figure, pctX, pctY, place, Stadium, VIEW, VIEWBOX } from './SetPiece';
import { Button, CountUp } from './ui';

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
      <circle cx={x(lastAge)} cy={y(lastOvr)} r="3.5" fill={rarityOf(lastOvr).color} />
    </svg>
  );
}

/** Pasa las temporadas recién jugadas de una en una. Solo enseña: ya está todo guardado. */
export function SeasonReel({ seasons, after, badge, card, clubName, cupName, onClose }: {
  /** Tu carta tal como quedas esa temporada */
  card: (ovr: number, club: string) => ReactNode;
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
    // Si la carta cambia de rareza se queda un poco más, para disfrutarlo
    const evolves = rarityOf(next).id !== rarityOf(season.ovr).id;
    const timer = setTimeout(() => setAt((n) => n + 1), evolves ? 3800 : season.trophies.length ? 2800 : 2200);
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
        <motion.div key={season.age} initial={still ? false : { rotateY: 90, scale: 0.85, opacity: 0 }} animate={{ rotateY: 0, scale: 1, opacity: 1 }} transition={spring} className="card p-5" style={{ borderColor: rarityOf(next).color }}>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-muted">{t('{n} años', { n: season.age })}</p>
          <motion.p initial={still ? false : { y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.15 }} className="display mt-1 text-3xl uppercase" style={{ color: rarityOf(next).color }}>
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
          <div className="mt-4">
            <EvolvingCard from={season.ovr} to={next} still={still} render={(ovr) => card(ovr, season.club)} />
          </div>
          <div className="mt-1 flex items-center justify-center gap-3">
            {change !== 0 && (
              <motion.span initial={still ? false : { y: change > 0 ? 12 : -12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }} className={`display flex items-center rounded-full px-2.5 py-1 text-xl text-night ${change > 0 ? 'bg-volt' : 'bg-crimson'}`}>
                {change > 0 ? <ArrowUp size={16} /> : <ArrowDown size={16} />}{Math.abs(change)}
              </motion.span>
            )}
            <p className="display text-2xl text-volt">{money(marketValue(next, season.age + 1))}</p>
          </div>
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
function Counter({ value, still }: { value: number; still: boolean }) {
  const [shown, setShown] = useState(still ? value : 0);
  useEffect(() => {
    const timer = setTimeout(() => setShown(value), still ? 0 : 250);
    return () => clearTimeout(timer);
  }, [value, still]);
  return <CountUp value={shown} className="display text-2xl" />;
}

/* ---------------------------------------------------------------- Partido clave */

export type Action = 'tiro' | 'pase' | 'entrada' | 'parada';
export const actionOf = (position: Position): Action =>
  position === 'POR' ? 'parada' : ['DC', 'EI', 'ED'].includes(position) ? 'tiro' : ['MCO', 'MC', 'MI', 'MD'].includes(position) ? 'pase' : 'entrada';

const TEXT: Record<Action, { ask: string; button: string; win: string; lose: string }> = {
  tiro: { ask: m('Penalti decisivo: pon la mira y chuta cuando el anillo pise la franja dorada.'), button: m('¡Chutar!'), win: m('¡Gol! El título es vuestro.'), lose: m('No entra. Se escapa el título.') },
  pase: { ask: m('Último pase: para la barra en la zona marcada.'), button: m('¡Pasar!'), win: m('¡Asistencia de oro! Sois campeones.'), lose: m('El pase se queda corto.') },
  entrada: { ask: m('Van solos hacia tu portería: entra en el momento justo.'), button: m('¡Entrar!'), win: m('¡Corte providencial! Sois campeones.'), lose: m('Llegas tarde y encajáis.') },
  parada: { ask: m('Penalti en contra en el último minuto: ¿adónde te tiras?'), button: '', win: m('¡Paradón! Sois campeones.'), lose: m('Gol. Se escapa el título.') },
};
const ZONES: Zone[] = [1, 0].flatMap((row) => [0, 1, 2].map((col) => ({ col, row }) as Zone));
const spot = (z: Zone) => ({ x: [-33, 0, 33][z.col], y: z.row === 1 ? -30 : -10 });
/** El rival de la final viste de oscuro */
const FOE: [string, string] = ['#b3172f', '#0b0f19'];

/** Una jugada que decides tú. Se resuelve una sola vez y avisa de si salió bien. */
export function KeyMatch({ action, title, onDone, colors, number, rating }: { action: Action; title: string; onDone: (won: boolean) => void; colors: [string, string]; number: number; rating: number }) {
  /** Dónde apuntas el penalti, y la fuerza que marca el anillo en cada instante */
  const [aim, setAim] = useState<Spot>();
  const power = useRef(0);
  const goal = useRef<HTMLDivElement>(null);
  const [shot, setShot] = useState<{ won: boolean; ball: { x: number; y: number }; keeper: Zone }>();
  const done = useRef(false);
  const meter = action === 'pase' || action === 'entrada';

  const finish = (won: boolean, ball: { x: number; y: number }, keeper: Zone) => {
    if (done.current) return;
    done.current = true;
    setShot({ won, ball, keeper });
    if (won) {
      celebrate('goal', true);
      confetti();
    } else play('wrong');
  };
  const shoot = () => {
    if (!aim || done.current) return;
    // El mismo penalti que en la tanda: tu media decide cuánto se desvía
    const result = takePenalty({ aim, power: power.current, rating, keeperRating: 82, history: [] });
    play('kick');
    const saved = result.result === 'parada';
    const ball = saved ? { x: result.end.x * 0.85, y: Math.min(-6, result.end.y + 2) } : result.end;
    // Si para, el portero tiene que llegar donde está el balón
    finish(result.result === 'gol', ball, saved ? zoneOf(result.end) : result.keeper);
  };
  /** Un toque en la portería pone la mira; otro encima, dispara */
  const mark = (e: PointerEvent<HTMLDivElement>) => {
    const box = goal.current!.getBoundingClientRect();
    const x = ((e.clientX - box.left) / box.width) * VIEW.w + VIEW.x;
    const y = ((e.clientY - box.top) / box.height) * VIEW.h + VIEW.y;
    const p = { x: Math.max(-45, Math.min(45, x)), y: Math.max(-36, Math.min(-4, y)) };
    if (aim && Math.hypot(p.x - aim.x, p.y - aim.y) < 11) return shoot();
    play('tap');
    setAim(p);
  };
  const timing = (power: number) => {
    const won = power >= 55 && power <= 85;
    finish(won, { x: won ? 6 : 42, y: won ? -22 : 20 }, { col: won ? 1 : 0, row: 0 });
  };
  const dive = (zone: Zone) => {
    const result = rivalShot(zone);
    finish(result.result !== 'gol', result.result === 'fuera' ? { x: spot(result.aim).x, y: -47 } : spot(result.aim), zone);
  };

  return (
    <motion.section initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="card !border-gold/60 p-3 text-center">
      <motion.p animate={{ opacity: [1, 0.5, 1] }} transition={{ repeat: 3, duration: 0.7 }} className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-crimson">● {t('Minuto 90')}</motion.p>
      <h3 className="display text-2xl uppercase text-gold">{title}</h3>
      <p className="text-xs text-muted">{t(TEXT[action].ask)}</p>
      <div className="mx-auto mt-2 w-full max-w-md">
        <Stadium
          colors={[colors[0], FOE[0]]}
          overlay={shot && (
            <motion.p role="status" initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring, delay: 0.5 }} className={`display absolute inset-x-3 bottom-3 z-40 rounded-2xl border-2 bg-night/90 px-2 py-1.5 text-2xl uppercase italic ${shot.won ? 'border-volt text-volt shadow-[0_0_30px_rgb(0_245_140/0.7)]' : 'border-crimson text-crimson'}`}>
              {t(shot.won ? TEXT[action].win : TEXT[action].lose)}
            </motion.p>
          )}
        >
          {/* En una parada, el portero eres tú */}
          <motion.div className="pointer-events-none absolute" initial={false} animate={place(shot ? [-24, 0, 24][shot.keeper.col] : 0, shot?.keeper.row ? -8 : 0.5, 18)} transition={{ ...spring, delay: shot ? 0.3 : 0 }}>
            <motion.span className="block" animate={shot && !meter ? { rotate: [-1, 0, 1][shot.keeper.col] * (shot.keeper.row ? 42 : 72) } : { rotate: 0 }} transition={{ delay: 0.3 }}>
              <Figure team="final" colors={action === 'parada' ? colors : FOE} number={action === 'parada' ? number : 1} pose={!shot || meter ? 'ready' : shot.keeper.col === 0 ? 'left' : shot.keeper.col === 2 ? 'right' : 'up'} keeper />
            </motion.span>
          </motion.div>
          <motion.div className="pointer-events-none absolute z-10" initial={false} animate={shot ? place(-4.5, 31, 19) : place(-13, 39, 22)} transition={{ duration: 0.3 }}>
            <Figure team="final" colors={action === 'parada' ? FOE : colors} number={action === 'parada' ? 9 : number} pose={shot ? 'run' : 'ready'} back />
          </motion.div>
          {meter && (
            <motion.div className="pointer-events-none absolute z-10" initial={false} animate={shot ? place(shot.won ? 8 : 36, shot.won ? 8 : 38, 16) : place(26, 18, 15)} transition={{ ...spring, delay: shot ? 0.25 : 0 }}>
              <Figure team="final" colors={action === 'pase' ? colors : FOE} number={action === 'pase' ? 9 : 10} pose={shot ? 'run' : 'ready'} />
            </motion.div>
          )}
          <svg viewBox={VIEWBOX} aria-hidden className="pointer-events-none absolute inset-0 z-20 size-full overflow-visible">
            <motion.g initial={false} animate={{ x: shot ? shot.ball.x : 0, y: shot ? shot.ball.y : 24.5, scale: shot ? 0.65 : 1, rotate: shot ? 720 : 0 }} transition={shot ? { delay: 0.3, duration: 0.45, ease: 'easeOut' } : { duration: 0 }}>
              <BallArt r={5} />
            </motion.g>
            {action === 'tiro' && !shot && aim && <AimRing key={`${aim.x} ${aim.y}`} at={aim} rating={rating} power={power} />}
          </svg>
          {action === 'tiro' && !shot && <div ref={goal} role="button" tabIndex={-1} aria-label={t('Dónde chutas')} onPointerDown={mark} className="absolute inset-0 z-30 cursor-crosshair touch-none" />}
          {action === 'parada' && !shot && (
            <div className="absolute z-30 grid grid-cols-3 grid-rows-2 gap-1" style={{ left: `${pctX(-49)}%`, right: `${100 - pctX(49)}%`, top: `${pctY(-39)}%`, bottom: `${100 - pctY(-0.5)}%` }}>
              {ZONES.map((z) => {
                return (
                  <button key={`${z.col}${z.row}`} type="button" aria-label={`${t('Zona')} ${z.row ? 4 + z.col : 1 + z.col}`} onClick={() => dive(z)} className="grid !min-h-0 !min-w-0 place-items-center rounded-xl border-2 border-white/15">
                    <span aria-hidden className="size-2.5 rounded-full bg-white/70" />
                  </button>
                );
              })}
            </div>
          )}
        </Stadium>
      </div>
      <div className="mt-2">
        {shot ? (
          <Button className="w-full" onClick={() => onDone(shot.won)}>{t('Continuar')}</Button>
        ) : meter ? (
          <PowerMeter onStop={timing} label={t(TEXT[action].button)} />
        ) : action === 'tiro' && aim ? (
          <Button className="!min-h-14 w-full" onClick={shoot}>{t(TEXT[action].button)}</Button>
        ) : (
          <p className="text-sm font-bold">{t('Toca la portería.')}</p>
        )}
      </div>
    </motion.section>
  );
}
