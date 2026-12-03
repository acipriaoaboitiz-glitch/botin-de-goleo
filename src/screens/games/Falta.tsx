/* Falta directa: se chuta deslizando el dedo; arqueando el gesto, el balón coge comba y rodea la barrera. */
import { useEffect, useMemo, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { PlayerCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { Verdict } from '../../components/pitch3d/hud';
import { Pitch3D, type Move } from '../../components/pitch3d/Pitch3D';
import { ScoreBug } from '../../components/SetPiece';
import { famous, type GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { m, t } from '../../i18n';
import { castFrom, fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { play, stadium } from '../../lib/audio';
import { shuffle } from '../../lib/core';
import { celebrate, vibrate } from '../../lib/fx';
import { cardName, ratingsFor } from '../../logic/ratings';
import { freeKickCam, KICK_POINTS, newFreeKick, swipePower, swipeTarget, takeFreeKick, wallDuring, type ShotResult, type Swipe, type WallMove } from '../../logic/shot3d';

const SHOTS = 5;

export function Falta({ go }: ScreenProps) {
  return (
    <GameShell title={t('Falta directa')} kicker={t('Cinco disparos')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const any = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const cast = (list: GamePlayer[]) => {
  // Tres lanzadores para elegir
  const takers = shuffle(fresh(famous(list.filter((p) => p.position !== 'POR'), 200))).slice(0, 3);
  const mine = new Set(takers.map((p) => p.team));
  const keeper = any(fresh(famous(list.filter((p) => p.position === 'POR' && !mine.has(p.team)), 100), 12));
  markSeen([...takers.map((p) => p.id), keeper?.id]);
  return { takers, keeper };
};

const MOVES: WallMove[] = ['firme', 'salta', 'adelanta'];
const TELL: Record<WallMove, string> = {
  firme: m('La barrera suele aguantar quieta'),
  salta: m('La barrera suele saltar: un raso puede colarse'),
  adelanta: m('La barrera suele adelantarse: rodéala con comba'),
};
/** Lo que se ve venir y lo que hará de verdad: casi siempre coinciden */
const wallPlan = () => {
  const tell = any(MOVES);
  return { tell, move: Math.random() < 0.75 ? tell : any(MOVES) };
};
const next = () => ({ kick: newFreeKick(), plan: wallPlan() });

const TEXT: Record<ShotResult, string> = {
  diana: m('¡Por la escuadra!'), gol: m('¡Golazo!'), parada: m('La saca el portero'), barrera: m('En la barrera'), poste: m('¡Al palo!'), fuera: m('Fuera'),
};

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  useEffect(() => stadium(), []);
  const [players, setPlayers] = useState(() => cast(castFrom(data)));
  const [who, setWho] = useState(0);
  const [round, setRound] = useState(next);
  const [move, setMove] = useState<Move>();
  const [landed, setLanded] = useState(false);
  const [taken, setTaken] = useState<ShotResult[]>([]);
  const [, offerBest] = useBest('falta');
  const { award } = useRewards();
  const { takers, keeper } = players;
  const taker = takers[who] ?? takers[0];
  const ratings = useMemo(() => ratingsFor(data.all, (team) => teamById(team).name), [data.all]);
  const ratingFor = (p: GamePlayer) => ratings.get(p.id) ?? 70;
  const { kick, plan } = round;
  const cam = useMemo(() => freeKickCam(kick.ball, kick.goalZ), [kick]);

  const over = taken.length === SHOTS && landed;
  // Cada ronda arranca con el silbato y se despide con aplausos
  useEffect(() => play('whistle'), [players]);
  useEffect(() => {
    if (!over) return;
    const timer = setTimeout(() => play('applause'), 1100);
    return () => clearTimeout(timer);
  }, [over]);
  // La siguiente falta llega sola
  useEffect(() => {
    if (!landed || taken.length >= SHOTS) return;
    const timer = setTimeout(() => {
      setMove(undefined);
      setLanded(false);
      setRound(next());
    }, 1200);
    return () => clearTimeout(timer);
  }, [landed]);

  if (!taker || !keeper) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores con foto.')}</p>;

  const points = taken.reduce((a, r) => a + KICK_POINTS[r], 0);
  const result = move?.flight.result;

  const aimOf = (swipe: Swipe, width: number) => swipeTarget(cam, width, kick.ball, swipe, kick.goalZ);

  const shoot = (swipe: Swipe, width: number) => {
    if (move) return;
    const flight = takeFreeKick({
      // Dibujar la línea con calma no la deja en un pase al portero
      kick, target: aimOf(swipe, width), power: Math.max(60, swipePower(swipe.speed)), curve: swipe.curve,
      rating: ratingFor(taker), keeperRating: ratingFor(keeper), move: plan.move,
    });
    setMove({ flight, keeper: flight.keeper, wall: wallDuring(kick, plan.move) });
    play('kick');
    vibrate(25);
  };
  const land = () => {
    if (!result || landed) return;
    const all = [...taken, result];
    setTaken(all);
    setLanded(true);
    const won = KICK_POINTS[result];
    if (won) {
      award(won / 10);
      celebrate('goal', result === 'diana');
    } else play(result === 'parada' ? 'denied' : 'miss');
    if (all.length === SHOTS) offerBest(all.reduce((a, r) => a + KICK_POINTS[r], 0));
  };
  const again = () => {
    setPlayers(cast(castFrom(data)));
    setWho(0);
    setTaken([]);
    setMove(undefined);
    setLanded(false);
    setRound(next());
  };

  return (
    <div className="space-y-2">
      <Pitch3D
        stage={{ cam, goalZ: kick.goalZ, ball: kick.ball, keeperX: kick.keeperX, wall: kick.wall }}
        move={move}
        taker={{ team: taker.team, player: taker }}
        goalie={{ team: keeper.team, player: keeper }}
        wall={{ team: keeper.team }}
        onSwipe={!move && !over ? shoot : undefined}
        aim={(swipe, width) => ({ ...aimOf(swipe, width), z: kick.goalZ })}
        onDone={land}
        label={t('Portería, barrera y balón')}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 p-2">
          <ScoreBug
            left={<><PlayerCrest player={taker} size={18} /><span className="max-w-[6.5rem] truncate">{cardName(taker.name)}</span></>}
            middle={<>{points}</>}
            right={
              <span className="flex gap-[3px]">
                {Array.from({ length: SHOTS }, (_, i) => {
                  const r = taken[i];
                  return <span key={i} className={`size-2 rounded-full ${r === 'diana' ? 'bg-gold shadow-[0_0_6px_rgb(245_183_59/0.9)]' : r === 'gol' ? 'bg-volt' : r ? 'bg-crimson' : i === taken.length ? 'animate-pulse bg-white/70' : 'bg-white/25'}`} />;
                })}
              </span>
            }
            below={<span className="rounded bg-gold px-1.5 py-px text-[9px] font-black uppercase tracking-widest text-night">{kick.goalZ} m</span>}
          />
        </div>
        {landed && result && <Verdict text={`${t(TEXT[result])}${KICK_POINTS[result] ? ` +${KICK_POINTS[result]}` : ''}`} tone={result === 'diana' ? 'gold' : KICK_POINTS[result] ? 'good' : 'bad'} />}
      </Pitch3D>

      {over ? (
        <ResultCard
          title={t('{n} puntos', { n: points })}
          good={points >= 300}
          stars={points >= 700 ? 3 : points >= 400 ? 2 : points >= 100 ? 1 : 0}
          coins={points / 10}
          share={`${t('Falta directa')}: ${t('{n} puntos', { n: points })}\n${taken.map((k) => (k === 'diana' ? '🎯' : k === 'gol' ? '⚽' : '❌')).join('')}`}
          again={again}
          againLabel={t('Otra ronda')}
        />
      ) : (
        <>
          {/* Quién la tira */}
          <div role="group" aria-label={t('Quién la tira')} className="grid grid-cols-3 gap-1.5">
            {takers.map((p, i) => (
              <button key={p.id} type="button" aria-pressed={p.id === taker.id} disabled={!!move} onClick={() => setWho(i)} className={`flex min-h-11 min-w-0 flex-col items-center justify-center rounded-xl border px-1 py-1 text-center ${p.id === taker.id ? 'border-volt bg-volt/10' : 'border-white/10 bg-surface/70'}`}>
                <span className={`display text-xl leading-none ${p.id === taker.id ? 'text-volt' : 'text-ink'}`}>{ratingFor(p)}</span>
                <span className="block w-full truncate text-[11px] font-extrabold">{cardName(p.name)}</span>
              </button>
            ))}
          </div>
          <p className="text-center text-xs font-bold">
            {t('Suelta el dedo donde quieras meterla. Arquéalo para darle comba.')}
            <span role="status" className={`mt-0.5 block ${plan.tell === 'firme' ? 'text-muted' : 'text-gold'}`}>{t(TELL[plan.tell])}</span>
          </p>
        </>
      )}
    </div>
  );
}
