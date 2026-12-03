/* Pirámide: salen diez jugadores de uno en uno y los colocas del primero al décimo. */
import { motion } from 'framer-motion';
import { useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { PlayerPortrait } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { Button } from '../../components/ui';
import { groupOf, legendTitles, type GamePlayer } from '../../data/pools';
import { fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { play } from '../../lib/audio';
import { spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { celebrate } from '../../lib/fx';
import { PYRAMID, pyramidMarks, pyramidPick } from '../../logic/arena';
import { t } from '../../i18n';

export function Piramide({ go }: ScreenProps) {
  return (
    <GameShell title={t('Pirámide')} kicker={t('Ordena a los diez')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

interface Board {
  scope: string;
  metric: 'goals' | 'career' | 'titles';
  players: GamePlayer[];
}

const valueOf = (metric: Board['metric']) => (p: GamePlayer) => (metric === 'titles' ? legendTitles(p.legend!) : p.goals);

function deal(data: ReturnType<typeof useGamePlayers>): Board | undefined {
  const legends = data.mode === 'leyendas';
  // Los goles se juntan de todas las ligas: en una sola hay demasiados empates
  const scopes = legends ? ['leyendas'] : ['todas'];
  for (let attempt = 0; attempt < 8; attempt++) {
    const scope = scopes[Math.floor(Math.random() * scopes.length)];
    const metric: Board['metric'] = legends ? (Math.random() < 0.5 ? 'career' : 'titles') : 'goals';
    const group = legends ? data.all : data.all.filter((p) => groupOf(p) !== 'leyendas');
    const known = legends ? group : [...group].sort((a, b) => b.goals - a.goals).slice(0, 90).filter((p) => p.goals > 0);
    const players = pyramidPick(fresh(known, 20), valueOf(metric), Math.random) ?? pyramidPick(known, valueOf(metric), Math.random);
    if (players) {
      markSeen(players.map((p) => p.id));
      return { scope, metric, players };
    }
  }
  return undefined;
}

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [board, setBoard] = useState(() => deal(data));
  const [slots, setSlots] = useState<(GamePlayer | undefined)[]>(() => Array(10).fill(undefined));
  const [turn, setTurn] = useState(0);
  const [swap, setSwap] = useState<number>();
  const [checked, setChecked] = useState(false);
  const [, offerBest] = useBest('piramide');
  const { award } = useRewards();
  const art = useArt();

  if (!board) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const player = board.players[turn];
  const value = valueOf(board.metric);
  const marks = checked ? pyramidMarks(slots as GamePlayer[], value) : undefined;
  const hits = marks?.filter(Boolean).length ?? 0;
  const where = board.scope === 'leyendas' ? t('Leyendas') : t('Las siete ligas');
  const what = board.metric === 'goals' ? t('Goles esta temporada') : board.metric === 'career' ? t('Goles en toda su carrera') : t('Grandes títulos');

  const tap = (i: number) => {
    if (checked) return;
    if (player && !slots[i]) {
      setSlots(slots.map((s, j) => (j === i ? player : s)));
      setTurn(turn + 1);
      play('card');
      return;
    }
    // Tocar dos huecos los intercambia
    if (swap === undefined) {
      if (slots[i]) setSwap(i);
      return;
    }
    const next = [...slots];
    [next[swap], next[i]] = [next[i], next[swap]];
    setSlots(next);
    setSwap(undefined);
    play('card');
  };
  const check = () => {
    const n = pyramidMarks(slots as GamePlayer[], value).filter(Boolean).length;
    setChecked(true);
    setSwap(undefined);
    offerBest(n);
    award(n * 10);
    celebrate(n >= 7 ? 'goal' : n >= 3 ? 'correct' : 'wrong', n >= 7);
  };
  const again = () => {
    setBoard(deal(data));
    setSlots(Array(10).fill(undefined));
    setTurn(0);
    setChecked(false);
    setSwap(undefined);
  };

  let index = 0;
  return (
    <div className="space-y-3">
      <p className="text-center">
        <span className="display block text-2xl uppercase text-volt">{what}</span>
        <span className="text-xs font-bold text-muted">{where} · {t('El que más tiene, arriba')}</span>
      </p>
      {player && (
        <motion.div key={player.id} initial={{ y: -14, opacity: 0, scale: 0.9 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={spring} className="card flex items-center gap-3 p-2.5">
          <PlayerPortrait player={art(player)} size={72} bare faceOnly />
          <span className="display min-w-0 flex-1 text-2xl uppercase [overflow-wrap:anywhere]">{player.name}</span>
          <span className="text-xs font-bold text-muted">{turn + 1}/10</span>
        </motion.div>
      )}
      <div className="space-y-1.5">
        {PYRAMID.map((size) => (
          <div key={size} className="flex justify-center gap-1.5">
            {Array.from({ length: size }, () => {
              const i = index++;
              const placed = slots[i];
              const tone = marks ? (marks[i] ? 'border-volt bg-volt/20' : 'border-crimson bg-crimson/15') : swap === i ? 'border-gold bg-gold/20' : placed ? 'border-white/30 bg-white/[0.09]' : 'slot';
              return (
                <motion.button key={i} type="button" onClick={() => tap(i)} initial={false} animate={marks ? { rotateX: [90, 0] } : { rotateX: 0 }} transition={{ delay: marks ? i * 0.12 : 0 }} className={`flex min-h-[4.6rem] w-1/4 min-w-0 flex-col items-center justify-center rounded-xl border p-1 text-center ${tone}`}>
                  <b className={`display ${placed ? 'text-xs' : 'text-2xl'} ${i === 0 ? 'text-gold' : 'text-muted'}`}>{i + 1}º</b>
                  {placed && <motion.span initial={{ scale: 0, y: -20 }} animate={{ scale: 1, y: 0 }} transition={spring} className="block"><PlayerPortrait player={art(placed)} size={38} bare faceOnly /></motion.span>}
                  {placed && <span className="w-full text-[11px] font-extrabold leading-tight [overflow-wrap:anywhere]">{placed.name}</span>}
                  {marks && placed && <b className="display text-lg text-gold">{value(placed)}</b>}
                </motion.button>
              );
            })}
          </div>
        ))}
      </div>
      {checked ? (
        <ResultCard
          title={t('{n} de {total}', { n: hits, total: 10 })}
          good={hits >= 5}
          stars={hits >= 8 ? 3 : hits >= 5 ? 2 : hits >= 2 ? 1 : 0}
          coins={hits * 10}
          share={`${t('Pirámide')} · ${what}: ${hits}/10\n${marks!.map((m) => (m ? '🟩' : '🟥')).join('')}`}
          again={again}
        />
      ) : player ? (
        <p className="text-center text-sm text-muted">{t('Toca el hueco donde crees que va.')}</p>
      ) : (
        <>
          <p className="text-center text-xs text-muted">{t('Toca dos huecos para intercambiarlos.')}</p>
          <Button className="w-full" onClick={check}>{t('Comprobar')}</Button>
        </>
      )}
    </div>
  );
}
