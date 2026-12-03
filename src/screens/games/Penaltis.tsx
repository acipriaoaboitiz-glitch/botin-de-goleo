/* Tanda de penaltis contra otro equipo: lanzas los tuyos y paras los suyos. */
import { motion } from 'framer-motion';
import { useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PowerMeter } from '../../components/arcade';
import { PlayerPortrait, TeamCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { BallArt, Figure, pctX, pctY, place, Stadium, VIEWBOX, type Pose } from '../../components/SetPiece';
import { famous, type GamePlayer } from '../../data/pools';
import { Button } from '../../components/ui';
import { castFrom, fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { play } from '../../lib/audio';
import { celebrate, confetti } from '../../lib/fx';
import { spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { teamById } from '../../data/teams';
import { penalty, type PenaltyResult, type Zone } from '../../logic/arcade';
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
/** Dónde espera el balón */
const BALL = { x: 0, y: 24.5 };
/** Cuánto tarda en llegar al balón quien lanza */
const RUN = 0.42;
const ZONES: Zone[] = [1, 0].flatMap((row) => [0, 1, 2].map((col) => ({ col, row }) as Zone));
/** Fila de abajo y de arriba, de izquierda a derecha. */
const NAMES = [
  [m('Chutar abajo a la izquierda'), m('Chutar abajo al centro'), m('Chutar abajo a la derecha')],
  [m('Chutar arriba a la izquierda'), m('Chutar arriba al centro'), m('Chutar arriba a la derecha')],
];
const DIVES = [
  [m('Tirarte abajo a la izquierda'), m('Quedarte abajo en el centro'), m('Tirarte abajo a la derecha')],
  [m('Volar arriba a la izquierda'), m('Saltar arriba en el centro'), m('Volar arriba a la derecha')],
];
const TEXT: Record<PenaltyResult, string> = { gol: m('¡Gol!'), parada: m('¡Paradón!'), fuera: m('Por encima') };

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [players, setPlayers] = useState(() => duel(castFrom(data)));
  const [aim, setAim] = useState<Zone>();
  const [shot, setShot] = useState<{ result: PenaltyResult; keeper: Zone; aim: Zone; mine: boolean }>();
  const [mine, setMine] = useState<PenaltyResult[]>([]);
  const [theirs, setTheirs] = useState<PenaltyResult[]>([]);
  const [, offerBest] = useBest('penaltis');
  const { award } = useRewards();
  const art = useArt();
  const { kicker, keeper, own, striker } = players;

  if (!kicker || !keeper || !own || !striker) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores con foto.')}</p>;

  const scored = (list: PenaltyResult[]) => list.filter((r) => r === 'gol').length;
  const saves = theirs.filter((r) => r === 'parada').length;
  const champion = winner(mine, theirs);
  const over = !!champion && !shot;
  /** Se alterna: primero lanzas tú y después paras */
  const kicking = shot ? shot.mine : mine.length === theirs.length;
  const shooter = kicking ? kicker : striker;
  const goalie = kicking ? keeper : own;

  const kick = (power: number) => {
    if (!aim) return;
    const outcome = penalty(aim, power);
    // Un tiro flojo lo atrapa aunque se haya movido: que se le vea llegar
    setShot({ ...outcome, keeper: outcome.result === 'parada' ? aim : outcome.keeper, aim, mine: true });
    const next = [...mine, outcome.result];
    setMine(next);
    // El récord sigue siendo de cinco: la muerte súbita no suma
    offerBest(scored(next.slice(0, ROUNDS)));
    play('rumble');
    // El ruido de la grada llega cuando el balón entra
    setTimeout(() => {
      if (outcome.result === 'gol') {
        celebrate('goal', true);
      } else play('wrong');
    }, RUN * 1000 + 380);
    if (outcome.result === 'gol') award(20);
    if (winner(next, theirs) === 'tu') confetti();
  };
  const dive = (zone: Zone) => {
    const outcome = rivalShot(zone);
    setShot({ result: outcome.result, aim: outcome.aim, keeper: zone, mine: false });
    const next = [...theirs, outcome.result];
    setTheirs(next);
    if (outcome.result === 'gol') play('wrong');
    else {
      if (outcome.result === 'parada') award(10);
      celebrate('correct');
    }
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

  // El balón acaba en la zona elegida, en las manos del portero o por encima
  const ball = !shot
    ? { ...BALL, scale: 1 }
    : shot.result === 'fuera'
      ? { x: spot(shot.aim).x * 1.1, y: -47, scale: 0.5 }
      : shot.result === 'parada'
        ? { x: spot(shot.keeper).x * 0.92, y: spot(shot.keeper).y - 1, scale: 0.62 }
        : { x: spot(shot.aim).x, y: spot(shot.aim).y, scale: 0.58 };
  // El portero vuela hacia la zona que ha elegido
  const dived = shot?.keeper;
  const pose: Pose = !dived ? 'ready' : dived.col === 0 ? 'left' : dived.col === 2 ? 'right' : dived.row ? 'up' : 'ready';
  const jump = !dived
    ? { x: 0, y: 1, rotate: 0 }
    : { x: [-24, 0, 24][dived.col], y: dived.col === 1 ? (dived.row ? -9 : 1) : dived.row ? -9 : 3, rotate: dived.col === 1 ? 0 : [-1, 0, 1][dived.col] * (dived.row ? 42 : 72) };
  const good = !!shot && (shot.result === 'gol') === shot.mine;
  const taken = Math.max(mine.length, theirs.length + (kicking ? 1 : 0));
  const number = shot ? Math.max(mine.length, theirs.length) : Math.max(1, taken || 1);

  const dots = (list: PenaltyResult[], right: boolean) => {
    // En muerte súbita se ven los cinco últimos
    const from = Math.max(0, list.length - ROUNDS);
    return (
      <span className={`flex gap-1 ${right ? 'justify-end' : ''}`}>
        {Array.from({ length: ROUNDS }, (_, i) => {
          const r = list[from + i];
          return (
            <motion.span
              key={`${i}-${r ?? ''}`}
              initial={r ? { scale: 2.4 } : false}
              animate={{ scale: 1 }}
              transition={{ ...spring, delay: r ? RUN + 0.5 : 0 }}
              className={`grid size-[18px] place-items-center rounded-full border text-[10px] font-black ${r === 'gol' ? 'border-volt bg-volt text-night shadow-[0_0_10px_rgb(0_245_140/0.8)]' : r ? 'border-crimson bg-crimson text-white' : 'border-white/30 bg-black/30'}`}
            >
              {r === 'gol' ? '✓' : r ? '✕' : ''}
            </motion.span>
          );
        })}
      </span>
    );
  };
  const side = (label: string, team: string, list: PenaltyResult[], right: boolean) => (
    <div className={`min-w-0 ${right ? 'text-right' : ''}`}>
      <p className={`flex items-center gap-1.5 ${right ? 'flex-row-reverse' : ''}`}>
        <TeamCrest team={team} size={30} />
        <span className="display truncate text-lg uppercase italic">{label}</span>
      </p>
      <div className="mt-1.5">{dots(list, right)}</div>
    </div>
  );

  return (
    <div className="space-y-3">
      {/* El marcador, como en la tele */}
      <div className="card grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 !p-3" style={{ backgroundImage: `linear-gradient(100deg, ${teamById(kicker.team).colors[0]}66, #0b0f19 38%, #0b0f19 62%, ${teamById(keeper.team).colors[0]}66)` }}>
        {side(t('Tú'), kicker.team, mine, false)}
        <div className="text-center">
          <p className="display whitespace-nowrap rounded-xl bg-black/60 px-3 py-1 text-4xl italic tabular-nums">{scored(mine)}<span className="text-faint"> - </span>{scored(theirs)}</p>
          <p className="mt-1 text-[9px] font-extrabold uppercase tracking-widest text-gold">{number > ROUNDS ? t('Muerte súbita') : t('Penalti {n}', { n: number })}</p>
        </div>
        {side(t('Rival'), keeper.team, theirs, true)}
      </div>

      <motion.div animate={shot?.result === 'gol' ? { x: [0, -9, 8, -5, 3, 0] } : { x: 0 }} transition={{ delay: RUN + 0.38, duration: 0.45 }}>
        <Stadium colors={[teamById(kicker.team).colors[0], teamById(keeper.team).colors[0]]} zoom={shot ? spot(shot.result === 'parada' ? shot.keeper : shot.aim) : undefined}
          overlay={shot && (
            <motion.div role="status" initial={{ scale: 3.4, opacity: 0, rotate: -10 }} animate={{ scale: 1, opacity: 1, rotate: -4 }} transition={{ type: 'spring', stiffness: 320, damping: 17, delay: RUN + 0.5 }} className="pointer-events-none absolute inset-x-0 bottom-[6%] z-40 flex justify-center">
              <span className={`display rounded-2xl border-[3px] px-7 py-1.5 text-6xl uppercase italic shadow-2xl ${good ? 'border-volt bg-night/90 text-volt shadow-[0_0_44px_rgb(0_245_140/0.75)]' : 'border-crimson bg-night/90 text-crimson shadow-[0_0_44px_rgb(255_46_76/0.7)]'}`}>
                {t(TEXT[shot.result])}
              </span>
            </motion.div>
          )}
        >
          {/* El portero */}
          <motion.div className="pointer-events-none absolute" initial={false} animate={place(jump.x, jump.y, 19)} transition={{ type: 'spring', stiffness: 130, damping: 17, delay: shot ? RUN : 0 }}>
            <motion.span
              className="block"
              animate={shot ? { rotate: jump.rotate, scaleY: [1, 0.88, 1.06, 1] } : { rotate: 0, x: ['-9%', '9%', '-9%'], y: [0, -3, 0] }}
              transition={shot ? { delay: RUN - 0.1, duration: 0.45 } : { x: { duration: 1.8, repeat: Infinity }, y: { duration: 0.45, repeat: Infinity } }}
            >
              <Figure team={goalie.team} player={goalie} pose={pose} keeper />
            </motion.span>
          </motion.div>
          {/* Quien lanza respira, toma carrerilla y golpea */}
          <motion.div className="pointer-events-none absolute z-10" initial={false} animate={shot ? place(-8, 33, 20) : place(-24, 43, 23)} transition={{ duration: RUN, ease: 'easeIn' }}>
            <motion.span className="block" animate={shot ? { rotate: [0, -6, 12, 4] } : { y: [0, -4, 0] }} transition={shot ? { duration: RUN + 0.25 } : { duration: 1.3, repeat: Infinity }}>
              <Figure team={shooter.team} player={shooter} pose={shot ? 'run' : 'ready'} />
            </motion.span>
          </motion.div>
          <svg viewBox={VIEWBOX} aria-hidden className="pointer-events-none absolute inset-0 z-20 size-full overflow-visible">
            <motion.ellipse rx="4.4" ry="1.3" fill="#000" initial={false} animate={{ cx: ball.x, cy: shot ? 2 : BALL.y + 5, opacity: shot ? 0.22 : 0.5 }} transition={{ delay: shot ? RUN : 0, duration: 0.4 }} />
            {/* La estela del balón */}
            {shot && [3, 2, 1].map((ghost) => (
              <motion.g key={ghost} initial={{ x: BALL.x, y: BALL.y, scale: 1, opacity: 0 }} animate={{ x: ball.x, y: ball.y, scale: ball.scale, opacity: [0, 0.34 - ghost * 0.08, 0] }} transition={{ delay: RUN + ghost * 0.045, duration: 0.42, ease: 'easeOut' }}>
                <circle r="5.2" fill="#fff" />
              </motion.g>
            ))}
            <motion.g initial={false} animate={{ x: ball.x, y: ball.y, scale: ball.scale, rotate: shot ? 720 : 0 }} transition={shot ? { delay: RUN, duration: 0.42, ease: 'easeOut' } : { duration: 0 }}>
              <BallArt r={5.2} />
            </motion.g>
            {/* El golpeo levanta césped */}
            {shot && [-1, 0, 1, 2].map((i) => (
              <motion.circle key={`c${i}`} r="0.7" fill="#7ddb8c" initial={{ cx: BALL.x, cy: BALL.y + 4, opacity: 0 }} animate={{ cx: BALL.x - 8 + i * 5, cy: BALL.y - 3 + Math.abs(i) * 3, opacity: [0, 1, 0] }} transition={{ delay: RUN, duration: 0.45 }} />
            ))}
            {/* La red se estremece donde entra */}
            {shot?.result === 'gol' && [0, 1, 2].map((i) => (
              <motion.circle key={i} cx={ball.x} cy={ball.y} fill="none" stroke="#fff" strokeWidth="0.55" initial={{ r: 2, opacity: 0 }} animate={{ r: 17, opacity: [0, 0.95, 0] }} transition={{ delay: RUN + 0.4 + i * 0.13, duration: 0.65 }} />
            ))}
            {/* Y los guantes sacan chispas en la parada */}
            {shot?.result === 'parada' && Array.from({ length: 8 }, (_, i) => (
              <motion.path key={i} d="M0 -3v-3.5" stroke="#ffe08a" strokeWidth="0.9" strokeLinecap="round" initial={{ x: ball.x, y: ball.y, rotate: i * 45, opacity: 0, scale: 0.4 }} animate={{ opacity: [0, 1, 0], scale: 1.9 }} transition={{ delay: RUN + 0.4, duration: 0.5 }} />
            ))}
          </svg>
          {shot?.result === 'gol' && <motion.span aria-hidden className="pointer-events-none absolute inset-0 z-30 bg-white" initial={{ opacity: 0 }} animate={{ opacity: [0, 0.55, 0] }} transition={{ delay: RUN + 0.38, duration: 0.4 }} />}
          {!shot && !over && (
            <div className="absolute z-30 grid grid-cols-3 grid-rows-2 gap-1" role="group" aria-label={kicking ? t('Dónde chutas') : t('Dónde te tiras')} style={{ left: `${pctX(-49)}%`, right: `${100 - pctX(49)}%`, top: `${pctY(-39)}%`, bottom: `${100 - pctY(-0.5)}%` }}>
              {ZONES.map((z) => {
                const on = kicking && aim?.col === z.col && aim.row === z.row;
                return (
                  <button
                    key={`${z.col}${z.row}`}
                    type="button"
                    onClick={() => {
                      if (!kicking) return dive(z);
                      if (!aim) play('whistle');
                      setAim(z);
                    }}
                    aria-label={t((kicking ? NAMES : DIVES)[z.row][z.col])}
                    aria-pressed={on}
                    className={`relative grid !min-h-0 !min-w-0 place-items-center rounded-xl border-2 ${on ? 'border-volt bg-volt/25 shadow-[0_0_22px_rgb(0_245_140/0.7)]' : kicking ? 'border-white/10' : 'border-gold/40 bg-gold/[0.07]'}`}
                  >
                    {/* Una mira donde has puesto el ojo */}
                    <motion.span aria-hidden className={`relative grid size-8 place-items-center rounded-full border-2 ${on ? 'border-volt' : kicking ? 'border-white/50' : 'border-gold/80'}`} animate={on ? { scale: [1, 1.35, 1], rotate: 90 } : { scale: 1, rotate: 0 }} transition={{ duration: 0.9, repeat: on ? Infinity : 0 }}>
                      <span className={`absolute h-px w-11 ${on ? 'bg-volt' : 'bg-white/30'}`} />
                      <span className={`absolute h-11 w-px ${on ? 'bg-volt' : 'bg-white/30'}`} />
                      <span className={`size-2 rounded-full ${on ? 'bg-volt' : kicking ? 'bg-white/70' : 'bg-gold'}`} />
                    </motion.span>
                  </button>
                );
              })}
            </div>
          )}
        </Stadium>
      </motion.div>

      {!over && (
        <div className="flex items-center justify-between gap-2">
          {[{ p: shooter, label: kicking ? t('Lanzas tú') : t('Lanza el rival') }, { p: goalie, label: kicking ? t('Portero rival') : t('Tu portero') }].map(({ p, label }) => (
            <span key={p.id} className="flex min-w-0 flex-1 items-center gap-2">
              <PlayerPortrait player={art(p)} size={42} />
              <span className="min-w-0">
                <span className="display block truncate text-base">{p.name}</span>
                <span className="block text-[10px] font-bold text-muted">{label}</span>
              </span>
            </span>
          ))}
        </div>
      )}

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
        <Button className="w-full" onClick={resume}>{champion ? t('Ver el resultado') : shot.mine ? t('Ahora paras tú') : t('Siguiente penalti')}</Button>
      ) : !kicking ? (
        <p className="text-center text-sm font-bold text-gold">{t('Toca adónde te tiras.')}</p>
      ) : aim ? (
        <>
          <PowerMeter onStop={kick} />
          <p className="text-center text-[11px] text-muted">{t('Para la barra en la zona marcada: floja la para, pasada se va alta.')}</p>
        </>
      ) : (
        <p className="text-center text-sm text-muted">{t('Toca dónde quieres colocarla.')}</p>
      )}
    </div>
  );
}
