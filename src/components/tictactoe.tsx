/* Las piezas del TikTakToe: el tablero de países y clubes, y la partida a dos. */
import { motion } from 'framer-motion';
import { Check, Circle, Plus, X } from 'lucide-react';
import { Fragment, useEffect, useState } from 'react';
import { countryEs } from '../data/countries';
import type { GamePlayer } from '../data/pools';
import { teamById } from '../data/teams';
import { rich, t } from '../i18n';
import { countryName } from '../i18n/countries';
import { useRewards } from '../lib/arcade';
import { spring } from '../lib/core';
import { useArt } from '../lib/fantasy';
import { celebrate, fail } from '../lib/fx';
import type { Grid } from '../logic/arcade';
import { winnerOf, type Board, type Mark } from '../logic/modes';
import { isOver, nationOf, teamOf, type Duel } from '../logic/tictactoe';
import { PlayerSearch } from './arcade';
import { Flag, PlayerPortrait, TeamCrest } from './club';
import { Hud, ResultCard } from './gamekit';
import { Button, ICON } from './ui';

export function TicTacBoard({ grid, board, owner, reveal, selected, locked, solo, onCell }: {
  grid: Grid;
  board: Board;
  owner: Record<number, GamePlayer>;
  /** Al acabar solo: quién valía en las casillas que quedaron vacías */
  reveal?: Record<number, GamePlayer>;
  selected?: number;
  locked?: boolean;
  /** Jugando solo no hay bandos: los aciertos llevan una marca de hecho */
  solo?: boolean;
  onCell: (cell: number) => void;
}) {
  const art = useArt();
  const won = solo ? undefined : winnerOf(board);
  return (
    // En el ordenador, tan grande como quepa entero a lo alto de la ventana
    <div className="mx-auto grid w-full grid-cols-[56px_repeat(3,minmax(0,1fr))] gap-1.5 pc:max-w-[max(22rem,calc(100dvh-25rem))] pc:grid-cols-[84px_repeat(3,minmax(0,1fr))] pc:gap-2.5">
      <span />
      {grid.teams.map((c) => (
        <div key={c} className="flex min-w-0 flex-col items-center justify-end gap-1 py-1">
          <TeamCrest team={c} size={36} />
          <span className="max-w-full truncate text-[10px] font-bold text-muted pc:text-xs">{teamById(c).name}</span>
        </div>
      ))}
      {grid.nations.map((n, row) => (
        <Fragment key={n}>
          <div className="flex min-w-0 flex-col items-center justify-center gap-1">
            <Flag nation={countryEs(n)} size={34} />
            <span className="max-w-full truncate text-[10px] font-bold text-muted pc:text-xs">{countryName(countryEs(n))}</span>
          </div>
          {grid.teams.map((c, col) => {
            const i = row * 3 + col;
            const mark = board[i];
            const player = owner[i] ?? reveal?.[i];
            const missed = !owner[i] && !!reveal?.[i];
            return (
              <motion.button
                key={c}
                type="button"
                disabled={locked || !!mark}
                onClick={() => onCell(i)}
                aria-label={player ? player.name : `${countryName(countryEs(n))} · ${teamById(c).name}`}
                aria-pressed={selected === i}
                whileTap={{ scale: 0.94 }}
                className={`card relative grid aspect-square min-w-0 place-items-center !rounded-2xl p-1 disabled:!cursor-default ${selected === i ? '!border-volt bg-volt/10' : ''} ${mark === 'X' ? '!border-volt/60' : mark === 'O' ? '!border-crimson/60' : ''} ${won?.line.includes(i) ? 'ring-2 ring-gold' : ''}`}
              >
                {player ? (
                  <motion.span initial={{ scale: 0.5, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: missed ? 0.45 : 1, rotate: 0 }} transition={spring} className="flex w-full min-w-0 flex-col items-center">
                    <PlayerPortrait player={art(player)} size={54} bare />
                    <span className="display w-full truncate text-center text-[11px] uppercase pc:text-sm">{player.name.split(' ').slice(-1)[0]}</span>
                  </motion.span>
                ) : (
                  <Plus {...ICON} className="text-faint" />
                )}
                {mark && (
                  <span className={`absolute right-1 top-1 grid size-5 place-items-center rounded-full ${mark === 'X' ? 'bg-volt text-night' : 'bg-crimson text-white'}`}>
                    {solo ? <Check size={13} strokeWidth={3.5} /> : mark === 'X' ? <X size={13} strokeWidth={3} /> : <Circle size={11} strokeWidth={3.5} />}
                  </span>
                )}
              </motion.button>
            );
          })}
        </Fragment>
      ))}
    </div>
  );
}

/** La casilla elegida: qué jugador pide y el buscador */
export function AskCell({ grid, cell, players, onPick }: { grid: Grid; cell: number; players: GamePlayer[]; onPick: (p: GamePlayer) => void }) {
  return (
    <>
      <p className="text-sm">{rich('Jugador de {country} que juegue en {team}:', { country: <b>{countryName(countryEs(nationOf(grid, cell)))}</b>, team: <b>{teamById(teamOf(grid, cell)).name}</b> })}</p>
      <PlayerSearch players={players} onPick={(p) => onPick(p as GamePlayer)} />
    </>
  );
}

/** Las victorias ya cobradas: volver a entrar en la sala no las paga dos veces */
const paid = new Set<string>();
export const ROOM_COINS = 30;

export function DuelView({ players, duel, me, names, locked, onClaim, onPass, onAgain }: {
  players: GamePlayer[];
  duel: Duel<GamePlayer>;
  /** En una sala, tu marca; en el mismo aparato juega quien tenga el turno */
  me?: Mark;
  names: Record<Mark, string>;
  /** Mientras no esté el rival */
  locked?: boolean;
  onClaim: (cell: number, player: GamePlayer) => void;
  onPass: () => void;
  onAgain: () => void;
}) {
  const [cell, setCell] = useState<number>();
  const { award } = useRewards();
  const won = winnerOf(duel.board);
  const over = isOver(duel);
  const mine = !over && !locked && (!me || duel.turn === me);
  const last = duel.last;
  const grid = duel.grid.nations.join() + duel.grid.teams.join();

  // Cada turno empieza sin casilla elegida
  useEffect(() => setCell(undefined), [duel.turn, grid]);
  useEffect(() => {
    if (last?.result === 'ok') celebrate(won ? 'goal' : 'correct', !!won);
    else if (last?.result === 'wrong') fail();
  }, [last?.result, last?.name, last?.mark]);
  useEffect(() => {
    if (!me || won?.mark !== me) return;
    const key = `${grid}:${duel.score.X}-${duel.score.O}`;
    if (paid.has(key)) return;
    paid.add(key);
    award(ROOM_COINS, 'online');
  }, [won?.mark, me]);

  const who = (mark: Mark) => names[mark];
  /** En la sala, lo tuyo se cuenta en segunda persona */
  const self = !!me && last?.mark === me;
  const told = !last ? ''
    : self && last.result === 'wrong' ? t('{name} no vale: pierdes el turno.', { name: last.name })
    : self && last.result === 'pass' ? t('Pasas el turno.')
    : self && last.result === 'ok' ? t('Marcas con {name}.', { name: last.name })
    : last.result === 'used' ? t('{name} ya está en el tablero.', { name: last.name })
    : last.result === 'wrong' ? t('{name} no vale: {who} pierde el turno.', { name: last.name, who: who(last.mark) })
    : last.result === 'pass' ? t('{who} pasa el turno.', { who: who(last.mark) })
    : t('{who} marca con {name}.', { who: who(last.mark), name: last.name });
  const good = !!won && (!me || won.mark === me);
  const title = !won ? t('Tablas') : !me ? t('Gana {who}', { who: who(won.mark) }) : won.mark === me ? t('¡Has ganado!') : t('Gana el rival');

  return (
    <div className="space-y-3">
      <Hud items={[{ label: `✕ ${names.X}`, value: duel.score.X, tone: 'volt' }, { label: `◯ ${names.O}`, value: duel.score.O, tone: 'crimson' }]} />
      {!over && (
        <p role="status" className={`display rounded-full py-1.5 text-center text-xl uppercase italic ${duel.turn === 'X' ? 'bg-volt text-night' : 'bg-crimson text-white'}`}>
          {me ? (duel.turn === me ? t('Te toca') : t('Turno del rival')) : t('Turno de {who}', { who: who(duel.turn) })}
        </p>
      )}
      <TicTacBoard grid={duel.grid} board={duel.board} owner={duel.owner} selected={cell} locked={!mine} onCell={setCell} />
      {told && <p role="status" className={`text-center text-sm font-bold ${last?.result === 'ok' ? 'text-volt' : 'text-gold'}`}>{told}</p>}
      {mine && cell !== undefined && <AskCell grid={duel.grid} cell={cell} players={players} onPick={(p) => onClaim(cell, p)} />}
      {mine && cell === undefined && <p className="text-center text-sm text-muted">{t('Toca una casilla.')}</p>}
      {over ? (
        <ResultCard
          title={title}
          good={good}
          stars={good ? 3 : won ? 0 : 1}
          coins={me && won?.mark === me ? ROOM_COINS : 0}
          share={`TikTakToe: ${title}\n${[0, 1, 2].map((r) => duel.board.slice(r * 3, r * 3 + 3).map((m) => (m === 'X' ? '🟩' : m === 'O' ? '🟥' : '⬛')).join('')).join('\n')}`}
          again={onAgain}
          againLabel={t('Tablero nuevo')}
        />
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="ghost" disabled={!mine} onClick={onPass}>{t('Pasar turno')}</Button>
          <Button variant="ghost" onClick={onAgain} disabled={!!me}>{t('Tablero nuevo')}</Button>
        </div>
      )}
    </div>
  );
}
