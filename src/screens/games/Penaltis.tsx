/* Tanda de penaltis contra otro equipo: lanzas los tuyos y paras los suyos. */
import { motion } from 'framer-motion';
import { useMemo, useRef, useState, type PointerEvent } from 'react';
import type { ScreenProps } from '../../App';
import { AimRing } from '../../components/AimRing';
import { GameShell } from '../../components/arcade';
import { TeamCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { BallArt, Figure, pctX, pctY, place, ScoreBug, Stadium, VIEW, VIEWBOX, type Pose } from '../../components/SetPiece';
import { famous, type GamePlayer } from '../../data/pools';
import { Button } from '../../components/ui';
import { castFrom, fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { play } from '../../lib/audio';
import { celebrate, confetti } from '../../lib/fx';
import { spring } from '../../lib/core';
import { teamById } from '../../data/teams';
import { useStored } from '../../lib/storage';
import type { PenaltyResult, Zone } from '../../logic/arcade';
import { habit, takePenalty, zoneOf } from '../../logic/penalty';
import { ratingsFor } from '../../logic/ratings';
import { rivalShot, ROUNDS, winner } from '../../logic/shootout';
import { m, t } from '../../i18n';

export function Penaltis({ go }: ScreenProps) {
  return (
    <GameShell title={t('Penaltis')} kicker={t('Lanzas y paras')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const any = (list: GamePlayer[]) => list[Math.floor(Math.random() * list.length)];

/** Tu lanzador y tu portero, y los del rival. */
function duel(cast: GamePlayer[]) {
  const shooters = fresh(famous(cast.filter((p) => p.position === 'DEL' || p.position === 'MED'), 200));
  const keepers = fresh(famous(cast.filter((p) => p.position === 'POR'), 100), 12);
  const kicker = any(shooters);
  const keeper = any(keepers.filter((p) => p.team !== kicker?.team));
  // Si no hay dos porteros de clubes distintos, vale cualquier otro
  const own = any(keepers.filter((p) => p.team !== keeper?.team && p.id !== keeper?.id)) ?? any(keepers.filter((p) => p.id !== keeper?.id)) ?? keeper;
  const striker = any(shooters.filter((p) => p.id !== kicker?.id && p.team !== kicker?.team));
  markSeen([kicker?.id, keeper?.id, own?.id, striker?.id]);
  return { kicker, keeper, own, striker };
}

/** Centro de cada zona de la portería, en las medidas del campo. */
const spot = (z: Zone) => ({ x: [-33, 0, 33][z.col], y: z.row === 1 ? -30 : -10 });
/** Un punto dentro de los palos. */
const inside = (p: Point): Point => ({ x: Math.max(-45, Math.min(45, p.x)), y: Math.max(-36, Math.min(-4, p.y)) });
/** Un punto cualquiera de una zona, para que el rival no tire siempre al mismo sitio. */
const somewhere = (z: Zone): Point => inside({ x: spot(z).x + (Math.random() - 0.5) * 18, y: spot(z).y + (Math.random() - 0.5) * 12 });
type Point = { x: number; y: number };
/** Dónde espera el balón */
const BALL = { x: 0, y: 24.5 };
/** Cuánto tarda en llegar al balón quien lanza */
const RUN = 0.42;
const TEXT: Record<PenaltyResult, string> = { gol: m('¡Gol!'), parada: m('¡Paradón!'), fuera: m('Fuera') };
const HABIT = [m('El portero te tiene estudiado: sueles tirar a la izquierda'), m('El portero te tiene estudiado: sueles tirar al centro'), m('El portero te tiene estudiado: sueles tirar a la derecha')];

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [players, setPlayers] = useState(() => duel(castFrom(data)));
  const [aim, setAim] = useState<Point>();
  /** El tiro en marcha: `aim` es donde acaba el balón */
  const [shot, setShot] = useState<{ result: PenaltyResult; keeper: Zone; dive: Point; aim: Point; mine: boolean; post?: boolean }>();
  const [mine, setMine] = useState<PenaltyResult[]>([]);
  const [theirs, setTheirs] = useState<PenaltyResult[]>([]);
  const [, offerBest] = useBest('penaltis');
  const { award } = useRewards();
  const goal = useRef<HTMLDivElement>(null);
  const { kicker, keeper, own, striker } = players;
  const ratings = useMemo(() => ratingsFor(data.all, (team) => teamById(team).name), [data.all]);
  const ratingFor = (p: GamePlayer) => ratings.get(p.id) ?? 70;
  /** Hacia dónde has tirado últimamente: el portero lo tiene apuntado */
  const [history, setHistory] = useStored<Zone[]>('penaltis-tiros', []);
  /** La fuerza que marca el anillo en cada instante */
  const power = useRef(0);

  if (!kicker || !keeper || !own || !striker) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores con foto.')}</p>;

  const scored = (list: PenaltyResult[]) => list.filter((r) => r === 'gol').length;
  const saves = theirs.filter((r) => r === 'parada').length;
  const champion = winner(mine, theirs);
  const over = !!champion && !shot;
  /** Se alterna: primero lanzas tú y después paras */
  const kicking = shot ? shot.mine : mine.length === theirs.length;
  const shooter = kicking ? kicker : striker;
  const goalie = kicking ? keeper : own;

  const kick = () => {
    if (!aim || shot) return;
    const outcome = takePenalty({ aim, power: power.current, rating: ratingFor(kicker), keeperRating: ratingFor(keeper), history });
    // Un tiro flojo lo atrapa aunque se haya movido: que se le vea llegar
    const saved = outcome.result === 'parada';
    const zone = saved ? zoneOf(outcome.end) : outcome.keeper;
    setShot({ result: outcome.result, keeper: zone, dive: saved ? outcome.end : spot(zone), aim: outcome.end, mine: true, post: outcome.post });
    setHistory([...history, zoneOf(aim)].slice(-20));
    const next = [...mine, outcome.result];
    setMine(next);
    // El récord sigue siendo de cinco: la muerte súbita no suma
    offerBest(scored(next.slice(0, ROUNDS)));
    play('kick');
    // El ruido de la grada llega cuando el balón entra
    setTimeout(() => {
      if (outcome.result === 'gol') celebrate('goal', true);
      else play(saved ? 'save' : 'miss');
    }, RUN * 1000 + 380);
    if (outcome.result === 'gol') award(20);
    if (winner(next, theirs) === 'tu') confetti();
  };
  const dive = (where: Point) => {
    const zone = zoneOf(where);
    const outcome = rivalShot(zone);
    const target = somewhere(outcome.aim);
    setShot({ result: outcome.result, aim: outcome.result === 'parada' ? where : target, keeper: zone, dive: where, mine: false });
    const next = [...theirs, outcome.result];
    setTheirs(next);
    play('kick');
    setTimeout(() => {
      if (outcome.result === 'gol') play('miss');
      else {
        if (outcome.result === 'parada') award(10);
        celebrate('save');
      }
    }, RUN * 1000 + 380);
    if (winner(mine, next) === 'tu') confetti();
  };
  const resume = () => {
    setShot(undefined);
    setAim(undefined);
  };
  const again = () => {
    setPlayers(duel(castFrom(data)));
    setMine([]);
    setTheirs([]);
    resume();
  };
  /** El dedo, en las medidas del campo */
  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const box = goal.current!.getBoundingClientRect();
    const p = inside({ x: ((e.clientX - box.left) / box.width) * VIEW.w + VIEW.x, y: ((e.clientY - box.top) / box.height) * VIEW.h + VIEW.y });
    if (!kicking) return dive(p);
    // Un segundo toque sobre la mira es el disparo; en otro sitio, la mueve
    if (aim && Math.hypot(p.x - aim.x, p.y - aim.y) < 11) return kick();
    play(aim ? 'tap' : 'whistle');
    setAim(p);
  };

  // El balón acaba donde se apuntó, en las manos del portero o por encima
  const ball = !shot
    ? { ...BALL, scale: 1 }
    : shot.result === 'fuera'
      ? shot.post
        // Del palo sale rebotado hacia el campo
        ? { x: shot.aim.x * 0.7, y: Math.min(-2, shot.aim.y + 24), scale: 0.65 }
        : { x: Math.max(-57, Math.min(57, shot.aim.x * (shot.mine ? 1 : 1.1))), y: shot.mine ? Math.max(-50, Math.min(shot.aim.y, -3)) : -48, scale: 0.45 }
      : shot.result === 'parada'
        ? { x: shot.dive.x * 0.85, y: Math.min(-6, shot.dive.y + 2), scale: 0.55 }
        : { x: shot.aim.x, y: shot.aim.y, scale: 0.52 };
  // El portero vuela hacia donde ha elegido
  const dived = shot?.keeper;
  const pose: Pose = !dived ? 'ready' : dived.col === 0 ? 'left' : dived.col === 2 ? 'right' : dived.row ? 'up' : 'ready';
  const jump = !shot || !dived
    ? { x: 0, y: 0.5, rotate: 0 }
    : { x: dived.col === 1 ? 0 : shot.dive.x * 0.72, y: dived.row ? -8 : 2, rotate: dived.col === 1 ? 0 : [-1, 0, 1][dived.col] * (dived.row ? 40 : 70) };
  const good = !!shot && (shot.result === 'gol') === shot.mine;
  const taken = Math.max(mine.length, theirs.length + (kicking ? 1 : 0));
  const number = shot ? Math.max(mine.length, theirs.length) : Math.max(1, taken || 1);

  const dots = (list: PenaltyResult[]) => {
    // En muerte súbita se ven los cinco últimos
    const from = Math.max(0, list.length - ROUNDS);
    return (
      <span className="flex gap-[3px]">
        {Array.from({ length: ROUNDS }, (_, i) => {
          const r = list[from + i];
          return (
            <motion.span
              key={`${i}-${r ?? ''}`}
              initial={r ? { scale: 2.4 } : false}
              animate={{ scale: 1 }}
              transition={{ ...spring, delay: r ? RUN + 0.5 : 0 }}
              className={`size-2 rounded-full ${r === 'gol' ? 'bg-volt shadow-[0_0_6px_rgb(0_245_140/0.9)]' : r ? 'bg-crimson' : 'bg-white/25'}`}
            />
          );
        })}
      </span>
    );
  };
  const hint = !kicking ? t('Toca adónde te tiras') : t('Toca dónde quieres colocarla');
  const known = kicking ? habit(history) : undefined;
  /** Lo que pone el letrero al acabar el tiro */
  const verdict = !shot ? '' : shot.post ? t('¡Al palo!') : shot.result === 'fuera' && shot.aim.y < -40 ? t('Por encima') : t(TEXT[shot.result]);
  /** El balón que va al palo pasa primero por él */
  const bounce = shot?.result === 'fuera' && shot.post;

  return (
    <div className="space-y-3">
      <Stadium
        colors={[teamById(kicker.team).colors[0], teamById(keeper.team).colors[0]]}
        zoom={shot ? (shot.result === 'parada' ? shot.dive : shot.result === 'gol' || shot.post ? shot.aim : undefined) : undefined}
        shake={shot?.result === 'gol'}
        hud={
          <div className="flex items-start justify-between gap-2">
            <ScoreBug
              left={<><TeamCrest team={kicker.team} size={18} /><span>{t('Tú')}</span>{dots(mine)}</>}
              middle={<>{scored(mine)}<span className="px-1 opacity-40">-</span>{scored(theirs)}</>}
              right={<>{dots(theirs)}<span>{t('Rival')}</span><TeamCrest team={keeper.team} size={18} /></>}
              below={<span className="rounded bg-gold px-1.5 py-px text-[9px] font-black uppercase tracking-widest text-night">{number > ROUNDS ? t('Muerte súbita') : t('Penalti {n}', { n: number })}</span>}
            />
          </div>
        }
        overlay={
          <>
            {shot && (
              <motion.div role="status" initial={{ scale: 2.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 18, delay: RUN + 0.5 }} className="pointer-events-none absolute inset-x-0 bottom-[8%] z-40 flex justify-center">
                <span className={`display rounded-xl border-2 bg-night/90 px-5 py-0.5 text-[clamp(1.6rem,8vw,2.6rem)] uppercase italic ${good ? 'border-volt text-volt shadow-[0_0_30px_rgb(0_245_140/0.6)]' : 'border-crimson text-crimson shadow-[0_0_30px_rgb(255_46_76/0.55)]'}`}>
                  {verdict}
                </span>
              </motion.div>
            )}
            {/* Rótulo de quien lanza, como en la tele */}
            {!shot && !over && (
              <div className="pointer-events-none absolute bottom-2 right-2 z-40 max-w-[46%] text-right">
                <p className="truncate rounded-t-md bg-white px-2 py-px text-[10px] font-black uppercase tracking-wider text-night">{kicking ? t('Lanzas tú') : t('Paras tú')} · {ratingFor(kicking ? shooter : goalie)}</p>
                <p className="display truncate rounded-b-md bg-night/90 px-2 py-0.5 text-sm uppercase italic">{(kicking ? shooter : goalie).name}</p>
              </div>
            )}
          </>
        }
      >
        {/* El portero */}
        <motion.div className="pointer-events-none absolute" initial={false} animate={place(jump.x, jump.y, 18)} transition={{ type: 'spring', stiffness: 130, damping: 17, delay: shot ? RUN : 0 }}>
          <motion.span
            className="block"
            animate={shot ? { rotate: jump.rotate, scaleY: [1, 0.9, 1.05, 1] } : { rotate: 0, x: ['-8%', '8%', '-8%'], y: [0, -2, 0] }}
            transition={shot ? { delay: RUN - 0.1, duration: 0.45 } : { x: { duration: 1.8, repeat: Infinity }, y: { duration: 0.45, repeat: Infinity } }}
          >
            <Figure team={goalie.team} player={goalie} pose={pose} keeper />
          </motion.span>
        </motion.div>
        {/* Quien lanza, de espaldas: respira, toma carrerilla y golpea */}
        <motion.div className="pointer-events-none absolute z-10" initial={false} animate={shot ? place(-4.5, 31, 19) : place(-13, 39, 22)} transition={{ duration: RUN, ease: 'easeIn' }}>
          <motion.span className="block" animate={shot ? { rotate: [0, -5, 10, 3] } : { y: [0, -1.5, 0] }} transition={shot ? { duration: RUN + 0.25 } : { duration: 1.6, repeat: Infinity }}>
            <Figure team={shooter.team} player={shooter} pose={shot ? 'run' : 'ready'} back />
          </motion.span>
        </motion.div>
        <svg viewBox={VIEWBOX} aria-hidden className="pointer-events-none absolute inset-0 z-20 size-full overflow-visible">
          <motion.ellipse rx="4" ry="1.2" fill="#000" initial={false} animate={{ cx: ball.x, cy: shot ? 1.5 : BALL.y + 4.4, opacity: shot ? 0.2 : 0.5 }} transition={{ delay: shot ? RUN : 0, duration: 0.4 }} />
          {/* La estela del balón */}
          {shot && [3, 2, 1].map((ghost) => (
            <motion.g key={ghost} initial={{ x: BALL.x, y: BALL.y, scale: 1, opacity: 0 }} animate={{ x: ball.x, y: ball.y, scale: ball.scale, opacity: [0, 0.3 - ghost * 0.07, 0] }} transition={{ delay: RUN + ghost * 0.045, duration: 0.42, ease: 'easeOut' }}>
              <circle r="4.6" fill="#fff" />
            </motion.g>
          ))}
          <motion.g initial={false} animate={bounce ? { x: [BALL.x, shot.aim.x, ball.x], y: [BALL.y, shot.aim.y, ball.y], scale: [1, 0.48, ball.scale], rotate: 900 } : { x: ball.x, y: ball.y, scale: ball.scale, rotate: shot ? 720 : 0 }} transition={shot ? { delay: RUN, duration: bounce ? 0.8 : 0.42, ease: 'easeOut' } : { duration: 0 }}>
            <BallArt r={4.6} />
          </motion.g>
          {/* La mira, con su anillo cerrándose */}
          {!shot && !over && aim && kicking && <AimRing key={`${aim.x} ${aim.y}`} at={aim} rating={ratingFor(shooter)} power={power} />}
          {/* El golpeo levanta césped */}
          {shot && [-1, 0, 1, 2].map((i) => (
            <motion.circle key={`c${i}`} r="0.6" fill="#7ddb8c" initial={{ cx: BALL.x, cy: BALL.y + 3.5, opacity: 0 }} animate={{ cx: BALL.x - 8 + i * 5, cy: BALL.y - 3 + Math.abs(i) * 3, opacity: [0, 1, 0] }} transition={{ delay: RUN, duration: 0.45 }} />
          ))}
          {/* La red se estremece donde entra */}
          {shot?.result === 'gol' && [0, 1, 2].map((i) => (
            <motion.circle key={i} cx={ball.x} cy={ball.y} fill="none" stroke="#fff" strokeWidth="0.5" initial={{ r: 2, opacity: 0 }} animate={{ r: 15, opacity: [0, 0.9, 0] }} transition={{ delay: RUN + 0.4 + i * 0.13, duration: 0.65 }} />
          ))}
          {/* Y los guantes sacan chispas en la parada */}
          {shot?.result === 'parada' && Array.from({ length: 8 }, (_, i) => (
            <motion.path key={i} d="M0 -3v-3" stroke="#ffe08a" strokeWidth="0.8" strokeLinecap="round" initial={{ x: ball.x, y: ball.y, rotate: i * 45, opacity: 0, scale: 0.4 }} animate={{ opacity: [0, 1, 0], scale: 1.8 }} transition={{ delay: RUN + 0.4, duration: 0.5 }} />
          ))}
        </svg>
        {shot?.result === 'gol' && <motion.span aria-hidden className="pointer-events-none absolute inset-0 z-30 bg-white" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.45, 0] }} transition={{ delay: RUN + 0.38, duration: 0.4 }} />}
        {/* Toda la portería se puede tocar: dónde chutas o adónde te tiras */}
        {!shot && !over && (
          <div ref={goal} className="absolute inset-0 z-30 cursor-crosshair touch-none" onPointerDown={pick} role="button" tabIndex={-1} aria-label={kicking ? t('Dónde chutas') : t('Dónde te tiras')}>
            <span aria-hidden className={`absolute rounded-md border-2 border-dashed ${kicking ? 'border-white/15' : 'border-gold/50 bg-gold/[0.06]'}`} style={{ left: `${pctX(-49)}%`, right: `${100 - pctX(49)}%`, top: `${pctY(-39)}%`, bottom: `${100 - pctY(-0.5)}%` }} />
          </div>
        )}
      </Stadium>

      {over ? (
        <ResultCard
          title={champion === 'tu' ? t('¡Has ganado la tanda!') : t('Gana el rival')}
          good={champion === 'tu'}
          stars={champion === 'tu' ? (scored(mine) === mine.length ? 3 : 2) : scored(mine) >= 3 ? 1 : 0}
          coins={scored(mine) * 20 + saves * 10}
          share={`${t('Tanda de penaltis')}: ${scored(mine)}-${scored(theirs)}\n${mine.map((r) => (r === 'gol' ? '⚽' : '❌')).join('')}\n${theirs.map((r) => (r === 'gol' ? '⚽' : '🧤')).join('')}`}
          again={again}
          againLabel={t('Otra tanda')}
        />
      ) : shot ? (
        <Button className="!min-h-14 w-full" onClick={resume}>{champion ? t('Ver el resultado') : shot.mine ? t('Ahora paras tú') : t('Siguiente penalti')}</Button>
      ) : kicking && aim ? (
        <div className="space-y-1.5">
          <Button className="!min-h-16 w-full !text-xl uppercase italic" onClick={kick}>{t('¡Chutar!')}</Button>
          <p className="text-center text-[11px] text-muted">{t('Chuta cuando el anillo pise la franja dorada. Cuanto mejor es quien lanza, menos se desvía.')}</p>
        </div>
      ) : (
        <p className={`grid min-h-14 place-items-center rounded-2xl border px-3 text-center text-sm font-bold ${kicking ? 'border-white/10 text-muted' : 'border-gold/30 bg-gold/10 text-gold'}`}>{hint}</p>
      )}
      {!over && !shot && known !== undefined && <p role="status" className="text-center text-xs font-bold text-gold">{t(HABIT[known])}</p>}
    </div>
  );
}
