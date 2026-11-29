/* Tanda de cinco penaltis: eliges esquina y fuerza contra un portero real. */
import { motion } from 'framer-motion';
import { useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PowerMeter } from '../../components/arcade';
import { AuthenticKit, PlayerPortrait, TeamCrest, TeamShirt } from '../../components/club';
import { famous, type GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { Ball, Button } from '../../components/ui';
import { castFrom, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { play } from '../../lib/audio';
import { celebrate, confetti } from '../../lib/fx';
import { spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { penalty, type PenaltyResult, type Zone } from '../../logic/arcade';
import { m, t } from '../../i18n';

const SHOTS = 5;

export function Penaltis({ go }: ScreenProps) {
  return (
    <GameShell title={t('Penaltis')} kicker={t('Tanda de cinco')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const any = (list: GamePlayer[]) => list[Math.floor(Math.random() * list.length)];

function duel(cast: GamePlayer[]) {
  const kicker = any(famous(cast.filter((p) => p.position === 'DEL' || p.position === 'MED'), 42));
  const keeper = any(famous(cast.filter((p) => p.position === 'POR' && p.team !== kicker?.team), 21));
  return { kicker, keeper };
}

/** Centro de cada zona de la portería, en % del dibujo. */
const spot = (z: Zone) => ({ left: [22, 50, 78][z.col], top: z.row === 1 ? 24 : 49 });
const ZONES: Zone[] = [1, 0].flatMap((row) => [0, 1, 2].map((col) => ({ col, row }) as Zone));
/** Fila de abajo y de arriba, de izquierda a derecha. */
const NAMES = [
  [m('Chutar abajo a la izquierda'), m('Chutar abajo al centro'), m('Chutar abajo a la derecha')],
  [m('Chutar arriba a la izquierda'), m('Chutar arriba al centro'), m('Chutar arriba a la derecha')],
];
const TEXT: Record<PenaltyResult, string> = { gol: m('¡Gol!'), parada: m('¡Paradón!'), fuera: m('Por encima') };

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [players, setPlayers] = useState(() => duel(castFrom(data)));
  const [aim, setAim] = useState<Zone>();
  const [shot, setShot] = useState<{ result: PenaltyResult; keeper: Zone; aim: Zone }>();
  const [results, setResults] = useState<PenaltyResult[]>([]);
  const [, offerBest] = useBest('penaltis');
  const { award } = useRewards();
  const art = useArt();
  const { kicker, keeper } = players;

  if (!kicker || !keeper) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores con foto.')}</p>;

  const goals = results.filter((r) => r === 'gol').length;
  const over = results.length === SHOTS && !shot;

  const kick = (power: number) => {
    if (!aim) return;
    const outcome = penalty(aim, power);
    setShot({ ...outcome, aim });
    const next = [...results, outcome.result];
    setResults(next);
    if (outcome.result === 'gol') {
      award(20);
      celebrate('goal');
    } else play('wrong');
    if (next.length === SHOTS) {
      offerBest(next.filter((r) => r === 'gol').length);
      if (next.filter((r) => r === 'gol').length >= 3) confetti();
    }
  };
  const resume = () => {
    setShot(undefined);
    setAim(undefined);
  };
  const again = () => {
    setPlayers(duel(castFrom(data)));
    setResults([]);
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
  const dive = shot
    ? { left: `${spot(shot.keeper).left}%`, top: `${shot.keeper.row ? 36 : 52}%`, rotate: [-55, 0, 55][shot.keeper.col] }
    : { left: '50%', top: '46%', rotate: 0 };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2">
          <PlayerPortrait player={art(kicker)} size={48} />
          <span className="min-w-0">
            <span className="display block truncate text-lg">{kicker.name}</span>
            <span className="block text-[10px] font-bold text-muted">{t('Lanzas tú')}</span>
          </span>
        </span>
        <ul className="flex gap-1.5" aria-label={t('Goles: {n} de {total}', { n: goals, total: results.length })}>
          {Array.from({ length: SHOTS }, (_, i) => (
            <li key={i} className={`size-4 rounded-full border ${results[i] === 'gol' ? 'border-volt bg-volt' : results[i] ? 'border-crimson bg-crimson' : 'border-white/30'}`} />
          ))}
        </ul>
      </div>

      <div className="card relative aspect-[4/3] w-full" style={{ background: 'linear-gradient(#0b1524 0 62%, #0d2417 62%)' }}>
        {/* portería y red */}
        <div
          aria-hidden
          className="absolute left-[7%] right-[7%] top-[11%] h-[54%] rounded-t-md border-x-[5px] border-t-[5px] border-white shadow-[0_0_30px_rgb(255_255_255/0.2)]"
          style={{ backgroundImage: 'repeating-linear-gradient(45deg, rgb(255 255 255 / 0.1) 0 1px, transparent 1px 12px), repeating-linear-gradient(-45deg, rgb(255 255 255 / 0.1) 0 1px, transparent 1px 12px)' }}
        />
        {!shot && !over && (
          <div className="absolute left-[8%] right-[8%] top-[12%] grid h-[52%] grid-cols-3 grid-rows-2 gap-1" role="group" aria-label={t('Dónde chutas')}>
            {ZONES.map((z) => {
              const on = aim?.col === z.col && aim.row === z.row;
              return (
                <button
                  key={`${z.col}${z.row}`}
                  type="button"
                  onClick={() => {
                    if (!aim) play('whistle');
                    setAim(z);
                  }}
                  aria-label={t(NAMES[z.row][z.col])}
                  aria-pressed={on}
                  className={`z-10 rounded-lg border border-dashed ${on ? 'border-volt bg-volt/25' : 'border-white/20'}`}
                />
              );
            })}
          </div>
        )}
        <motion.div className="pointer-events-none absolute flex w-[22%] flex-col items-center" style={{ x: '-50%', y: '-50%' }} initial={false} animate={dive} transition={{ ...spring, stiffness: 220 }}>
          <PlayerPortrait player={art(keeper)} size={58} bare />
          <span className="-mt-3">
            {keeper.legend
              ? <AuthenticKit kit={{ left: teamById(keeper.team).colors[0], body: teamById(keeper.team).colors[0], right: teamById(keeper.team).colors[0] }} size={46} />
              : <TeamShirt team={keeper.team} number={keeper.number ?? undefined} size={46} />}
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
            className={`display absolute inset-x-0 bottom-[12%] z-30 text-center text-5xl uppercase [text-shadow:0_4px_16px_#000] ${shot.result === 'gol' ? 'text-volt' : 'text-crimson'}`}
          >
            {t(TEXT[shot.result])}
          </motion.p>
        )}
      </div>

      <p className="flex items-center justify-center gap-2 text-xs text-muted">
        {t('En la portería')}: <b className="text-ink">{keeper.name}</b> <TeamCrest team={keeper.team} size={18} />
      </p>

      {over ? (
        <div className="card p-4 text-center">
          <p className="display text-4xl">{t('{n} de {total}', { n: goals, total: SHOTS })}</p>
          <p className="text-sm text-muted">+{goals * 20} {t('monedas')}</p>
          <Button className="mt-3 w-full" onClick={again}>{t('Otra tanda')}</Button>
        </div>
      ) : shot ? (
        <Button className="w-full" onClick={resume}>{results.length === SHOTS ? t('Ver el resultado') : t('Siguiente penalti')}</Button>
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
