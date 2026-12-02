/* Tres en raya: cada casilla pide un jugador de ese país en ese club; el rival juega contra ti. */
import { motion } from 'framer-motion';
import { Circle, Plus, X } from 'lucide-react';
import { Fragment, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PlayerSearch } from '../../components/arcade';
import { Flag, PlayerPortrait, TeamCrest } from '../../components/club';
import { Hud, ResultCard } from '../../components/gamekit';
import { Button, ICON } from '../../components/ui';
import { countryEs } from '../../data/countries';
import { fame, type GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { countryName } from '../../i18n/countries';
import { rich, t } from '../../i18n';
import { useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { celebrate, fail } from '../../lib/fx';
import { fits, makeGrid } from '../../logic/arcade';
import { cpuCell, winnerOf, type Board } from '../../logic/modes';

export function TresEnRaya({ go }: ScreenProps) {
  return (
    <GameShell title={t('Tres en raya')} kicker={t('Club y selección')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const EMPTY: Board = Array(9).fill(null);

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [grid, setGrid] = useState(() => makeGrid(data.all));
  const [board, setBoard] = useState<Board>(EMPTY);
  const [owner, setOwner] = useState<Record<number, GamePlayer>>({});
  const [cell, setCell] = useState<number>();
  const [message, setMessage] = useState('');
  const [thinking, setThinking] = useState(false);
  const [wins, setWins] = useState(0);
  const [, offerBest] = useBest('tres-en-raya');
  const { award } = useRewards();
  const art = useArt();

  if (!grid) return <p className="card p-5 text-center text-sm text-muted">{t('No se pudo montar un tablero con las plantillas actuales.')}</p>;

  const won = winnerOf(board);
  const over = !!won || board.every(Boolean);
  const nation = (i: number) => grid.nations[Math.floor(i / 3)];
  const club = (i: number) => grid.teams[i % 3];
  const candidates = (i: number, used: Set<string>) => data.all.filter((p) => fits(p, nation(i), club(i)) && !used.has(p.id)).sort((a, b) => fame(b) - fame(a));

  /** Juega el rival: gana si puede, tapa si no y elige a un jugador conocido de esa casilla. */
  const rival = (b: Board, o: Record<number, GamePlayer>) => {
    if (winnerOf(b) || b.every(Boolean)) return;
    setThinking(true);
    setTimeout(() => {
      const used = new Set(Object.values(o).map((p) => p.id));
      const options = b.flatMap((m, i) => (m === null && candidates(i, used).length ? [i] : []));
      const choice = cpuCell(b, options);
      if (choice !== undefined) {
        const pool = candidates(choice, used);
        const next = [...b];
        next[choice] = 'O';
        setBoard(next);
        setOwner({ ...o, [choice]: pool[Math.floor(Math.random() * Math.min(4, pool.length))] });
        finish(next);
      }
      setThinking(false);
    }, 800);
  };

  const finish = (b: Board) => {
    const line = winnerOf(b);
    if (!line) {
      if (b.every(Boolean)) award(30);
      return;
    }
    if (line.mark === 'X') {
      setWins((n) => n + 1);
      offerBest(wins + 1);
      award(80);
      celebrate('goal', true);
    } else fail();
  };

  const pick = (p: GamePlayer) => {
    if (cell === undefined || over || thinking) return;
    if (Object.values(owner).some((x) => x.id === p.id)) return setMessage(t('{name} ya está en el tablero.', { name: p.name }));
    setCell(undefined);
    if (!fits(p, nation(cell), club(cell))) {
      fail();
      setMessage(t('{name} no vale: pierdes el turno.', { name: p.name }));
      return rival(board, owner);
    }
    setMessage('');
    const next = [...board];
    next[cell] = 'X';
    const claimed = { ...owner, [cell]: p };
    setBoard(next);
    setOwner(claimed);
    celebrate('correct');
    if (winnerOf(next) || next.every(Boolean)) return finish(next);
    rival(next, claimed);
  };
  const again = () => {
    setGrid(makeGrid(data.all));
    setBoard(EMPTY);
    setOwner({});
    setCell(undefined);
    setMessage('');
  };

  const title = won?.mark === 'X' ? t('¡Has ganado!') : won ? t('Gana el rival') : t('Tablas');
  return (
    <div className="space-y-3">
      <Hud items={[{ label: t('Tú'), value: board.filter((m) => m === 'X').length, tone: 'volt' }, { label: t('Victorias'), value: wins, tone: 'gold' }, { label: t('Rival'), value: board.filter((m) => m === 'O').length, tone: 'crimson' }]} />

      <div className="grid grid-cols-[56px_repeat(3,minmax(0,1fr))] gap-1.5">
        <span />
        {grid.teams.map((c) => (
          <div key={c} className="flex flex-col items-center justify-end gap-1 py-1">
            <TeamCrest team={c} size={36} />
            <span className="max-w-full truncate text-[10px] font-bold text-muted">{teamById(c).name}</span>
          </div>
        ))}
        {grid.nations.map((n, row) => (
          <Fragment key={n}>
            <div className="flex flex-col items-center justify-center gap-1">
              <Flag nation={countryEs(n)} size={34} />
              <span className="max-w-full truncate text-[10px] font-bold text-muted">{countryName(countryEs(n))}</span>
            </div>
            {grid.teams.map((c, col) => {
              const i = row * 3 + col;
              const mark = board[i];
              const player = owner[i];
              const line = won?.line.includes(i);
              return (
                <motion.button
                  key={c}
                  type="button"
                  disabled={over || !!mark || thinking}
                  onClick={() => { setCell(i); setMessage(''); }}
                  aria-label={player ? player.name : `${countryName(countryEs(n))} · ${teamById(c).name}`}
                  aria-pressed={cell === i}
                  whileTap={{ scale: 0.94 }}
                  className={`card relative grid aspect-[4/5] place-items-center !rounded-2xl p-1 disabled:!cursor-default ${cell === i ? '!border-volt bg-volt/10' : ''} ${mark === 'X' ? '!border-volt/60' : mark === 'O' ? '!border-crimson/60' : ''} ${line ? 'ring-2 ring-gold' : ''}`}
                >
                  {player ? (
                    <motion.span initial={{ scale: 0.5, opacity: 0, rotate: -12 }} animate={{ scale: 1, opacity: 1, rotate: 0 }} transition={spring} className="flex w-full min-w-0 flex-col items-center">
                      <PlayerPortrait player={art(player)} size={54} bare />
                      <span className="display w-full truncate text-center text-[11px] uppercase">{player.name.split(' ').slice(-1)[0]}</span>
                    </motion.span>
                  ) : (
                    <Plus {...ICON} className="text-faint" />
                  )}
                  {mark && (
                    <span className={`absolute right-1 top-1 grid size-5 place-items-center rounded-full ${mark === 'X' ? 'bg-volt text-night' : 'bg-crimson text-white'}`}>
                      {mark === 'X' ? <X size={13} strokeWidth={3} /> : <Circle size={11} strokeWidth={3.5} />}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </Fragment>
        ))}
      </div>

      {thinking && <p role="status" className="animate-pulse text-center text-sm font-bold text-crimson motion-reduce:animate-none">{t('El rival está pensando…')}</p>}
      {message && <p role="status" className="text-sm font-bold text-crimson">{message}</p>}
      {!over && cell !== undefined && !thinking && (
        <>
          <p className="text-sm">{rich('Jugador de {country} que juegue en {team}:', { country: <b>{countryName(countryEs(nation(cell)))}</b>, team: <b>{teamById(club(cell)).name}</b> })}</p>
          <PlayerSearch players={data.all} onPick={pick} />
        </>
      )}
      {!over && cell === undefined && !thinking && <p className="text-center text-sm text-muted">{t('Toca una casilla.')}</p>}

      {over ? (
        <ResultCard
          title={title}
          good={won?.mark === 'X'}
          stars={won?.mark === 'X' ? 3 : won ? 0 : 1}
          coins={won?.mark === 'X' ? 80 : won ? 0 : 30}
          share={`${t('Tres en raya')}: ${title}\n${[0, 1, 2].map((r) => board.slice(r * 3, r * 3 + 3).map((m) => (m === 'X' ? '🟩' : m === 'O' ? '🟥' : '⬛')).join('')).join('\n')}`}
          again={again}
          againLabel={t('Tablero nuevo')}
        />
      ) : (
        <Button variant="ghost" className="w-full" disabled={thinking} onClick={again}>{t('Tablero nuevo')}</Button>
      )}
    </div>
  );
}
