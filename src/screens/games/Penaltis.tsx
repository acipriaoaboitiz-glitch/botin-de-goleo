/* Tanda de penaltis contra otro equipo: los tuyos se chutan deslizando el dedo y los suyos se paran tocando. */
import { motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { PlayerCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { Nameplate, Verdict } from '../../components/pitch3d/hud';
import { Pitch3D, type Move } from '../../components/pitch3d/Pitch3D';
import { ScoreBug } from '../../components/SetPiece';
import { famous, type GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { m, t } from '../../i18n';
import { castFrom, fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { play, stadium } from '../../lib/audio';
import { spring } from '../../lib/core';
import { celebrate, confetti, vibrate } from '../../lib/fx';
import { useStored } from '../../lib/storage';
import type { PenaltyResult, Zone } from '../../logic/arcade';
import { habit, takePenalty, zoneOf } from '../../logic/penalty';
import { ratingsFor } from '../../logic/ratings';
import { rivalShot, ROUNDS, winner } from '../../logic/shootout';
import { fromUnits, GOAL, PENALTY_CAM, PENALTY_SPOT, PENALTY_Z, penaltyFlight, swipePower, swipeTarget, toUnits, type Swipe } from '../../logic/shot3d';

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

/** Centro de cada zona de la portería, en las medidas de la lógica del penalti. */
const spot = (z: Zone) => ({ x: [-33, 0, 33][z.col], y: z.row === 1 ? -30 : -10 });
/** Un punto dentro de los palos. */
const inside = (p: { x: number; y: number }) => ({ x: Math.max(-45, Math.min(45, p.x)), y: Math.max(-36, Math.min(-4, p.y)) });
/** Un punto cualquiera de una zona, para que el rival no tire siempre al mismo sitio. */
const somewhere = (z: Zone) => inside({ x: spot(z).x + (Math.random() - 0.5) * 18, y: spot(z).y + (Math.random() - 0.5) * 12 });
const TEXT: Record<PenaltyResult, string> = { gol: m('¡Gol!'), parada: m('¡Paradón!'), fuera: m('Fuera') };
const HABIT = [m('El portero te tiene estudiado: sueles tirar a la izquierda'), m('El portero te tiene estudiado: sueles tirar al centro'), m('El portero te tiene estudiado: sueles tirar a la derecha')];

interface Shot {
  move: Move;
  result: PenaltyResult;
  mine: boolean;
  power?: number;
}

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  useEffect(() => stadium(), []);
  const [players, setPlayers] = useState(() => duel(castFrom(data)));
  const [shot, setShot] = useState<Shot>();
  /** El tiro ya se ha visto: sale el letrero */
  const [landed, setLanded] = useState(false);
  const [mine, setMine] = useState<PenaltyResult[]>([]);
  const [theirs, setTheirs] = useState<PenaltyResult[]>([]);
  const [, offerBest] = useBest('penaltis');
  const { award } = useRewards();
  const { kicker, keeper, own, striker } = players;
  const ratings = useMemo(() => ratingsFor(data.all, (team) => teamById(team).name), [data.all]);
  const ratingFor = (p: GamePlayer) => ratings.get(p.id) ?? 70;
  /** Hacia dónde has tirado últimamente: el portero lo tiene apuntado */
  const [history, setHistory] = useStored<Zone[]>('penaltis-tiros', []);

  const champion = winner(mine, theirs);
  const over = !!champion && landed;
  // Cada tanda arranca con el silbato y se despide con aplausos
  useEffect(() => play('whistle'), [players]);
  useEffect(() => {
    if (!over) return;
    const timer = setTimeout(() => play('applause'), 1100);
    return () => clearTimeout(timer);
  }, [over]);
  // El siguiente llega solo: sin botones de por medio
  useEffect(() => {
    if (!landed || champion) return;
    const timer = setTimeout(() => {
      setShot(undefined);
      setLanded(false);
    }, 1100);
    return () => clearTimeout(timer);
  }, [landed, champion]);

  if (!kicker || !keeper || !own || !striker) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores con foto.')}</p>;

  const scored = (list: PenaltyResult[]) => list.filter((r) => r === 'gol').length;
  const saves = theirs.filter((r) => r === 'parada').length;
  /** Se alterna: primero lanzas tú y después paras */
  const kicking = shot ? shot.mine : mine.length === theirs.length;
  const shooter = kicking ? kicker : striker;
  const goalie = kicking ? keeper : own;

  const kick = (swipe: Swipe, width: number) => {
    if (shot) return;
    const aim = toUnits(swipeTarget(PENALTY_CAM, width, PENALTY_SPOT, swipe, PENALTY_Z));
    const power = swipePower(swipe.speed);
    const outcome = takePenalty({ aim, power, rating: ratingFor(kicker), keeperRating: ratingFor(keeper), history });
    const saved = outcome.result === 'parada';
    let to = fromUnits(outcome.end);
    if (outcome.post) to = Math.abs(outcome.end.x) > 47 ? { x: Math.sign(to.x) * GOAL.half, y: to.y } : { x: to.x, y: GOAL.height };
    const hands = saved ? to : fromUnits(spot(outcome.keeper));
    setHistory([...history, zoneOf(aim)].slice(-20));
    setShot({ result: outcome.result, mine: true, power, move: { flight: penaltyFlight(to, power, swipe.curve, outcome.post ? 'poste' : outcome.result), keeper: { ...hands, wait: 0.07 } } });
    play('kick');
    vibrate(25);
  };

  const dive = (point: { x: number; y: number }) => {
    if (shot) return;
    const where = inside(toUnits(point));
    const zone = zoneOf(where);
    const outcome = rivalShot(zone);
    const aimed = somewhere(outcome.aim);
    const to = outcome.result === 'parada' ? fromUnits(where)
      : outcome.result === 'fuera' ? { x: aimed.x * 0.06, y: GOAL.height + 0.7 }
      : fromUnits(aimed);
    setShot({ result: outcome.result, mine: false, move: { flight: penaltyFlight(to, 72, (Math.random() - 0.5) * 0.6, outcome.result), keeper: { ...fromUnits(where), wait: 0.04 } } });
    play('kick');
  };

  /** El balón ha llegado: se apunta, suena y se premia */
  const land = () => {
    if (!shot || landed) return;
    setLanded(true);
    const { result } = shot;
    const nextMine = shot.mine ? [...mine, result] : mine;
    const nextTheirs = shot.mine ? theirs : [...theirs, result];
    setMine(nextMine);
    setTheirs(nextTheirs);
    if (shot.mine) {
      // El récord sigue siendo de cinco: la muerte súbita no suma
      offerBest(scored(nextMine.slice(0, ROUNDS)));
      if (result === 'gol') {
        award(20);
        celebrate('goal', true);
      } else play(result === 'parada' ? 'denied' : 'miss');
    } else if (result === 'gol') play('miss');
    else {
      if (result === 'parada') award(10);
      celebrate('save');
    }
    if (winner(nextMine, nextTheirs) === 'tu') confetti();
  };

  const again = () => {
    setPlayers(duel(castFrom(data)));
    setMine([]);
    setTheirs([]);
    setShot(undefined);
    setLanded(false);
  };

  const dots = (list: PenaltyResult[]) => {
    // En muerte súbita se ven los cinco últimos
    const from = Math.max(0, list.length - ROUNDS);
    return (
      <span className="flex gap-[3px]">
        {Array.from({ length: ROUNDS }, (_, i) => {
          const r = list[from + i];
          return <motion.span key={`${i}-${r ?? ''}`} initial={r ? { scale: 2.4 } : false} animate={{ scale: 1 }} transition={spring} className={`size-2 rounded-full ${r === 'gol' ? 'bg-volt shadow-[0_0_6px_rgb(0_245_140/0.9)]' : r ? 'bg-crimson' : 'bg-white/25'}`} />;
        })}
      </span>
    );
  };

  const good = !!shot && (shot.result === 'gol') === shot.mine;
  const number = Math.max(1, kicking ? mine.length + (landed ? 0 : 1) : theirs.length + (landed ? 0 : 1));
  const flight = shot?.move.flight;
  const verdict = !flight ? '' : flight.result === 'poste' ? t('¡Al palo!') : shot!.result === 'fuera' && flight.to.y > GOAL.height ? t('Por encima') : t(TEXT[shot!.result]);
  const known = kicking ? habit(history) : undefined;

  return (
    <div className="space-y-2">
      <Pitch3D
        stage={{ cam: PENALTY_CAM, goalZ: PENALTY_Z, ball: PENALTY_SPOT, keeperX: 0 }}
        move={shot?.move}
        taker={{ team: shooter.team, player: shooter }}
        goalie={{ team: goalie.team, player: goalie }}
        onSwipe={kicking && !shot && !champion ? kick : undefined}
        onTap={!kicking && !shot && !champion ? dive : undefined}
        onDone={land}
        label={kicking ? t('Dónde chutas') : t('Dónde te tiras')}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 p-2">
          <ScoreBug
            left={<><PlayerCrest player={kicker} size={18} /><span>{t('Tú')}</span>{dots(mine)}</>}
            middle={<>{scored(mine)}<span className="px-1 opacity-40">-</span>{scored(theirs)}</>}
            right={<>{dots(theirs)}<span>{t('Rival')}</span><PlayerCrest player={keeper} size={18} /></>}
            below={<span className="rounded bg-gold px-1.5 py-px text-[9px] font-black uppercase tracking-widest text-night">{number > ROUNDS ? t('Muerte súbita') : t('Penalti {n}', { n: number })}</span>}
          />
        </div>
        {landed && shot && <Verdict text={verdict} tone={good ? 'good' : 'bad'} />}
        {!shot && !champion && <Nameplate player={kicking ? shooter : goalie} rating={ratingFor(kicking ? shooter : goalie)} tag={kicking ? t('Lanzas tú') : t('Paras tú')} />}
        {shot?.power !== undefined && (
          <span className="display pointer-events-none absolute bottom-2 left-2 rounded-lg bg-[#05070b]/85 px-2 py-1 text-xs uppercase text-muted">
            {t('Potencia')} <b className={shot.power > 88 ? 'text-crimson' : shot.power >= 62 && shot.power <= 82 ? 'text-volt' : 'text-gold'}>{shot.power}</b>
          </span>
        )}
      </Pitch3D>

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
      ) : (
        <p className={`text-center text-sm font-bold ${kicking ? '' : 'text-gold'}`}>
          {kicking ? t('Desliza desde el balón y suelta donde quieras meterla.') : t('Toca adónde te tiras')}
          {kicking && known !== undefined && <span role="status" className="mt-0.5 block text-xs text-gold">{t(HABIT[known])}</span>}
        </p>
      )}
    </div>
  );
}
