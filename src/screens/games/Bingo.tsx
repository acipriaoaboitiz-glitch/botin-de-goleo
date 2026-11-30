/* Bingo: salen jugadores de uno en uno; colócalos en una casilla que cumplan. */
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { Flag, PlayerPortrait, TeamCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { Button } from '../../components/ui';
import { countryEs } from '../../data/countries';
import { famous, type GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { shuffle, spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { celebrate, fail } from '../../lib/fx';
import { makeBingo, inCategory, type Category } from '../../logic/quiz';
import { countryName } from '../../i18n/countries';
import { t } from '../../i18n';

export function Bingo({ go }: ScreenProps) {
  return (
    <GameShell title={t('Bingo')} kicker={t('Completa las 16 casillas')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const deal = (data: ReturnType<typeof useGamePlayers>) => {
  // Solo conocidos y con cara; si no diera para un tablero, cualquiera
  const pool = famous(data.faces, 700);
  const board = makeBingo(fresh(pool, 280)) ?? makeBingo(pool) ?? makeBingo(famous(data.all, 480));
  return board && { cells: board.categories, queue: shuffle(board.players) };
};

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [board, setBoard] = useState(() => deal(data));
  const [turn, setTurn] = useState(0);
  const [filled, setFilled] = useState<Record<number, GamePlayer>>({});
  const [miss, setMiss] = useState<number>();
  const [, offerBest] = useBest('bingo');
  const { award } = useRewards();
  const art = useArt();

  const count = Object.keys(filled).length;
  const player = board?.queue[turn];
  const over = count === 16 || !player;
  useEffect(() => markSeen([player?.id]), [player?.id]);
  if (!board) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;
  const label = (c: Category) => (c.kind === 'club' ? teamById(c.value).name : countryName(countryEs(c.value)));

  const place = (i: number) => {
    if (over || !player || filled[i]) return;
    if (inCategory(player, board.cells[i])) {
      setFilled({ ...filled, [i]: player });
      setTurn(turn + 1);
      setMiss(undefined);
      offerBest(count + 1);
      award(5);
      celebrate(count === 15 ? 'goal' : 'correct', count === 15);
    } else {
      // Fallar cuesta dos jugadores
      fail();
      setMiss(i);
      setTurn(turn + 2);
    }
  };
  const again = () => {
    setBoard(deal(data));
    setTurn(0);
    setFilled({});
    setMiss(undefined);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="text-volt">{t('{n} de {total}', { n: count, total: 16 })}</span>
        <span className="text-muted">{t('Quedan {n} jugadores', { n: Math.max(0, board.queue.length - turn) })}</span>
      </div>
      {!over && (
        <motion.div key={player.id} initial={{ y: -10, opacity: 0, scale: 0.95 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={spring} className="card flex items-center gap-3 p-3">
          <PlayerPortrait player={art(player)} size={104} bare faceOnly />
          <span className="min-w-0 flex-1">
            <span className="display block text-3xl uppercase [overflow-wrap:anywhere]">{player.name}</span>
            <span className="block text-[11px] font-extrabold uppercase tracking-widest text-muted">{t(player.position)}</span>
          </span>
        </motion.div>
      )}
      <div className="grid grid-cols-4 gap-1.5">
        {board.cells.map((c, i) => (
          <button
            key={`${c.kind}-${c.value}`}
            type="button"
            disabled={over || !!filled[i]}
            onClick={() => place(i)}
            aria-label={label(c)}
            className={`flex aspect-[4/5] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border p-1 ${filled[i] ? 'border-volt bg-volt/20' : miss === i ? 'border-crimson bg-crimson/15' : 'border-white/10 bg-white/[0.05]'}`}
          >
            {c.kind === 'club' ? <TeamCrest team={c.value} size={34} /> : <Flag nation={countryEs(c.value)} size={34} />}
            <span className="w-full text-center text-[10px] font-bold leading-tight [overflow-wrap:anywhere]">{filled[i] ? filled[i].name : label(c)}</span>
            {filled[i] && <Check size={14} className="text-volt" />}
          </button>
        ))}
      </div>
      {over ? (
        <ResultCard
          title={count === 16 ? t('¡BINGO!') : t('Has hecho {n} de {total}', { n: count, total: 16 })}
          good={count >= 8}
          stars={count === 16 ? 3 : count >= 11 ? 2 : count >= 6 ? 1 : 0}
          coins={count * 5}
          share={`${t('Bingo')}: ${count}/16\n${board.cells.map((_, i) => (filled[i] ? '🟩' : '⬛') + (i % 4 === 3 ? '\n' : '')).join('')}`}
          again={again}
          againLabel={t('Tablero nuevo')}
        />
      ) : (
        <Button variant="ghost" className="w-full" onClick={() => { setTurn(turn + 1); setMiss(undefined); }}>{t('No encaja: pasar')}</Button>
      )}
      <p className="text-center text-[11px] text-faint">{t('Toca la casilla del club o país del jugador. Si fallas, pierdes dos turnos.')}</p>
    </div>
  );
}
