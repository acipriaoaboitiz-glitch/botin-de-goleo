/* Tanda de penaltis contra otro equipo: lanzas los tuyos y paras los suyos. */
import { motion } from 'framer-motion';
import { useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PowerMeter } from '../../components/arcade';
import { PlayerPortrait, TeamCrest, TeamShirt } from '../../components/club';
import { Crowd, ResultCard } from '../../components/gamekit';
import { famous, type GamePlayer } from '../../data/pools';
import { Ball, Button } from '../../components/ui';
import { castFrom, fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { play } from '../../lib/audio';
import { celebrate, confetti } from '../../lib/fx';
import { spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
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

/** Centro de cada zona de la portería, en % del dibujo. */
const spot = (z: Zone) => ({ left: [22, 50, 78][z.col], top: z.row === 1 ? 24 : 49 });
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
    setShot({ ...outcome, aim, mine: true });
    const next = [...mine, outcome.result];
    setMine(next);
    // El récord sigue siendo de cinco: la muerte súbita no suma
    offerBest(scored(next.slice(0, ROUNDS)));
    if (outcome.result === 'gol') {
      award(20);
      celebrate('goal');
    } else play('wrong');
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
    ? { left: '50%', top: '90%', scale: 1 }
    : shot.result === 'fuera'
      ? { left: `${spot(shot.aim).left}%`, top: '1%', scale: 0.55 }
      : shot.result === 'parada'
        ? { left: `${spot(shot.keeper).left}%`, top: `${spot(shot.keeper).top}%`, scale: 0.7 }
        : { left: `${spot(shot.aim).left}%`, top: `${spot(shot.aim).top}%`, scale: 0.65 };
  const jump = shot
    ? { left: `${spot(shot.keeper).left}%`, top: `${shot.keeper.row ? 36 : 52}%`, rotate: [-55, 0, 55][shot.keeper.col] }
    : { left: '50%', top: '46%', rotate: 0 };

  const row = (label: string, team: string, list: PenaltyResult[]) => {
    // En muerte súbita se ven los cinco últimos
    const from = Math.max(0, list.length - ROUNDS);
    return (
      <li className="flex items-center gap-2">
        <TeamCrest team={team} size={24} />
        <span className="min-w-0 flex-1 truncate text-xs font-bold">{label}</span>
        <span className="flex gap-1">
          {Array.from({ length: ROUNDS }, (_, i) => {
            const r = list[from + i];
            return <span key={i} className={`size-3.5 rounded-full border ${r === 'gol' ? 'border-volt bg-volt' : r ? 'border-crimson bg-crimson' : 'border-white/30'}`} />;
          })}
        </span>
        <b className="display w-6 text-right text-2xl">{scored(list)}</b>
      </li>
    );
  };

  return (
    <div className="space-y-3">
      <ul className="card space-y-1.5 p-3">
        {row(t('Tú'), kicker.team, mine)}
        {row(t('Rival'), keeper.team, theirs)}
      </ul>

      <div className="card relative aspect-[4/3] w-full overflow-hidden" style={{ background: '#0d2417' }}>
        <svg aria-hidden viewBox="0 0 100 47" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-[63%] w-full">
          <Crowd x={0} y={0} width={100} height={47} />
        </svg>
        {/* portería y red */}
        <div
          aria-hidden
          className="absolute left-[7%] right-[7%] top-[11%] h-[54%] rounded-t-md border-x-[5px] border-t-[5px] border-white shadow-[0_0_30px_rgb(255_255_255/0.2)]"
          style={{ backgroundImage: 'repeating-linear-gradient(45deg, rgb(255 255 255 / 0.1) 0 1px, transparent 1px 12px), repeating-linear-gradient(-45deg, rgb(255 255 255 / 0.1) 0 1px, transparent 1px 12px)' }}
        />
        {!shot && !over && (
          <div className="absolute left-[8%] right-[8%] top-[12%] grid h-[52%] grid-cols-3 grid-rows-2 gap-1" role="group" aria-label={kicking ? t('Dónde chutas') : t('Dónde te tiras')}>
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
                  className={`z-10 rounded-lg border border-dashed ${on ? 'border-volt bg-volt/25' : kicking ? 'border-white/25' : 'border-gold/60'}`}
                />
              );
            })}
          </div>
        )}
        <motion.div className="pointer-events-none absolute flex w-[22%] flex-col items-center" style={{ x: '-50%', y: '-50%' }} initial={false} animate={jump} transition={{ ...spring, stiffness: 220 }}>
          <PlayerPortrait player={art(goalie)} size={58} bare />
          <span className="-mt-3">
            {goalie.legend
              ? <TeamCrest team={goalie.team} size={36} />
              : <TeamShirt team={goalie.team} number={goalie.number ?? undefined} size={46} />}
          </span>
        </motion.div>
        <motion.span className="pointer-events-none absolute z-20" style={{ x: '-50%', y: '-50%' }} initial={false} animate={ball} transition={{ type: 'spring', stiffness: 190, damping: 24 }}>
          <Ball className="size-8 drop-shadow-[0_6px_6px_rgb(0_0_0/0.6)]" />
        </motion.span>
        {shot && (
          <motion.p
            role="status"
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ ...spring, delay: 0.35 }}
            className={`display absolute inset-x-0 bottom-[12%] z-30 text-center text-5xl uppercase [text-shadow:0_4px_16px_#000] ${(shot.result === 'gol') === shot.mine ? 'text-volt' : 'text-crimson'}`}
          >
            {t(shot.result === 'fuera' ? TEXT.fuera : TEXT[shot.result])}
          </motion.p>
        )}
      </div>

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
