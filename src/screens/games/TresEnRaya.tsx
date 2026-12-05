/*
 * TikTakToe: cada casilla pide un jugador de ese país en ese club. Se juega solo (a rellenarlo
 * entero), contra un amigo en el mismo aparato, en una sala privada con código o contra la máquina.
 */
import { motion } from 'framer-motion';
import { ArrowLeft, Bot, Heart, KeyRound, User, Users } from 'lucide-react';
import { useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { Hud, ResultCard } from '../../components/gamekit';
import { TicTacRoom } from '../../components/TicTacRoom';
import { AskCell, DuelView, TicTacBoard } from '../../components/tictactoe';
import { Button, ICON } from '../../components/ui';
import { fame, type GamePlayer } from '../../data/pools';
import { m, t } from '../../i18n';
import { useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { spring } from '../../lib/core';
import { celebrate, fail } from '../../lib/fx';
import { fits, makeGrid, type Grid } from '../../logic/arcade';
import { cpuCell, winnerOf, type Board } from '../../logic/modes';
import { claim, nationOf, newDuel, pass, teamOf } from '../../logic/tictactoe';

export function TresEnRaya({ go }: ScreenProps) {
  return (
    <GameShell title="TikTakToe" kicker={t('Club y selección')} go={go}>
      {(data) => <Menu data={data} />}
    </GameShell>
  );
}

type Data = ReturnType<typeof useGamePlayers>;
type Kind = 'solo' | 'local' | 'room' | 'cpu';

const KINDS: { id: Kind; name: string; detail: string; icon: typeof User; tint: string }[] = [
  { id: 'solo', name: m('Solo'), detail: m('Adivina las nueve casillas con cinco fallos.'), icon: User, tint: '#00f58c' },
  { id: 'local', name: m('Contra un amigo'), detail: m('Os turnáis en este mismo aparato.'), icon: Users, tint: '#38bdf8' },
  { id: 'room', name: m('Sala privada'), detail: m('Cada uno en su móvil, con un código de 4 cifras.'), icon: KeyRound, tint: '#f5b73b' },
  { id: 'cpu', name: m('Contra la máquina'), detail: m('Haz tres en raya antes que ella.'), icon: Bot, tint: '#ff5c74' },
];

function Menu({ data }: { data: Data }) {
  const [kind, setKind] = useState<Kind>();
  if (!kind) {
    return (
      <ul className="grid gap-2.5 pc:grid-cols-2">
        {KINDS.map((k, i) => (
          <motion.li key={k.id} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ ...spring, delay: i * 0.05 }}>
            <motion.button type="button" onClick={() => setKind(k.id)} whileTap={{ scale: 0.97 }} className="relative flex h-full w-full items-center gap-3 overflow-hidden rounded-3xl border border-white/[0.1] p-4 text-left" style={{ background: `linear-gradient(120deg, ${k.tint}40, ${k.tint}12 45%, #0b0f19)` }}>
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl text-night" style={{ background: k.tint }}><k.icon size={28} strokeWidth={2.2} aria-hidden /></span>
              <span className="min-w-0">
                <span className="display block text-2xl uppercase italic leading-none">{t(k.name)}</span>
                <span className="mt-1 block text-xs text-muted">{t(k.detail)}</span>
              </span>
            </motion.button>
          </motion.li>
        ))}
      </ul>
    );
  }
  return (
    <div className="space-y-3">
      <button type="button" onClick={() => setKind(undefined)} className="flex min-h-10 items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-volt">
        <ArrowLeft {...ICON} size={16} />{t('Cambiar de modo')}
      </button>
      {kind === 'solo' ? <Solo data={data} /> : kind === 'local' ? <Local data={data} /> : kind === 'room' ? <TicTacRoom data={data} /> : <Machine data={data} />}
    </div>
  );
}

function NoGrid() {
  return <p className="card p-5 text-center text-sm text-muted">{t('No se pudo montar un tablero con las plantillas actuales.')}</p>;
}

const EMPTY: Board = Array(9).fill(null);
/** Los que valen en una casilla y no están puestos, de más a menos conocidos */
const candidates = (data: Data, grid: Grid, cell: number, used: Set<string>) =>
  data.all.filter((p) => fits(p, nationOf(grid, cell), teamOf(grid, cell)) && !used.has(p.id)).sort((a, b) => fame(b) - fame(a));
const shareBoard = (board: Board) => [0, 1, 2].map((r) => board.slice(r * 3, r * 3 + 3).map((mark) => (mark === 'X' ? '🟩' : mark === 'O' ? '🟥' : '⬛')).join('')).join('\n');

const LIVES = 5;
/** Monedas por casilla acertada y por completarlo entero */
const PER_CELL = 5;
const FULL = 40;

/** Solo: rellenar el tablero entero antes de quedarse sin fallos. */
function Solo({ data }: { data: Data }) {
  const [grid, setGrid] = useState(() => makeGrid(data.all));
  const [owner, setOwner] = useState<Record<number, GamePlayer>>({});
  const [lives, setLives] = useState(LIVES);
  const [gaveUp, setGaveUp] = useState(false);
  const [cell, setCell] = useState<number>();
  const [message, setMessage] = useState('');
  const { award } = useRewards();
  if (!grid) return <NoGrid />;

  const done = Object.keys(owner).length;
  const over = done === 9 || lives === 0 || gaveUp;
  const board: Board = EMPTY.map((_, i) => (owner[i] ? 'X' : null));
  const coins = done * PER_CELL + (done === 9 ? FULL : 0);
  // Al acabar se enseña quién valía en lo que faltó
  const reveal: Record<number, GamePlayer> = {};
  if (over) {
    const used = new Set(Object.values(owner).map((p) => p.id));
    board.forEach((mark, i) => {
      const found = mark ? undefined : candidates(data, grid, i, used)[0];
      if (found) {
        reveal[i] = found;
        used.add(found.id);
      }
    });
  }

  const pick = (p: GamePlayer) => {
    if (cell === undefined || over) return;
    if (Object.values(owner).some((x) => x.id === p.id)) return setMessage(t('{name} ya está en el tablero.', { name: p.name }));
    setCell(undefined);
    if (!fits(p, nationOf(grid, cell), teamOf(grid, cell))) {
      fail();
      setMessage(t('{name} no vale: pierdes un fallo.', { name: p.name }));
      setLives(lives - 1);
      if (lives === 1) award(done * PER_CELL);
      return;
    }
    setMessage('');
    setOwner({ ...owner, [cell]: p });
    celebrate(done === 8 ? 'goal' : 'correct', done === 8);
    if (done === 8) award(9 * PER_CELL + FULL);
  };
  const giveUp = () => {
    setGaveUp(true);
    setCell(undefined);
    award(done * PER_CELL);
  };
  const again = () => {
    setGrid(makeGrid(data.all));
    setOwner({});
    setLives(LIVES);
    setGaveUp(false);
    setCell(undefined);
    setMessage('');
  };
  const title = done === 9 ? t('¡Tablero completo!') : t('{n} de 9 casillas', { n: done });

  return (
    <div className="space-y-3">
      <Hud items={[{ label: t('Casillas'), value: done, of: 9, tone: 'volt' }, { label: t('Fallos que quedan'), value: lives, tone: 'crimson' }]} />
      <p aria-hidden className="flex justify-center gap-1.5">
        {Array.from({ length: LIVES }, (_, i) => <Heart key={i} size={20} className={i < lives ? 'fill-current text-crimson' : 'text-faint'} />)}
      </p>
      <TicTacBoard solo grid={grid} board={board} owner={owner} reveal={reveal} selected={cell} locked={over} onCell={(i) => { setCell(i); setMessage(''); }} />
      {message && <p role="status" className="text-center text-sm font-bold text-crimson">{message}</p>}
      {!over && cell !== undefined && <AskCell grid={grid} cell={cell} players={data.all} onPick={pick} />}
      {!over && cell === undefined && <p className="text-center text-sm text-muted">{t('Toca una casilla.')}</p>}
      {over ? (
        <ResultCard title={title} good={done === 9} stars={done === 9 ? 3 : done >= 6 ? 2 : done >= 3 ? 1 : 0} coins={coins} share={`TikTakToe: ${title}\n${shareBoard(board)}`} again={again} againLabel={t('Tablero nuevo')} />
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="ghost" onClick={giveUp}>{t('Rendirse')}</Button>
          <Button variant="ghost" onClick={again}>{t('Tablero nuevo')}</Button>
        </div>
      )}
    </div>
  );
}

/** Dos en el mismo aparato, por turnos. */
function Local({ data }: { data: Data }) {
  const [duel, setDuel] = useState(() => {
    const grid = makeGrid(data.all);
    return grid && newDuel<GamePlayer>(grid);
  });
  if (!duel) return <NoGrid />;
  return (
    <DuelView
      players={data.all}
      duel={duel}
      names={{ X: t('Jugador {n}', { n: 1 }), O: t('Jugador {n}', { n: 2 }) }}
      onClaim={(cell, p) => setDuel(claim(duel, duel.turn, cell, p) ?? duel)}
      onPass={() => setDuel(pass(duel, duel.turn) ?? duel)}
      onAgain={() => {
        const grid = makeGrid(data.all);
        if (grid) setDuel(newDuel(grid, duel));
      }}
    />
  );
}

/** Contra la máquina, que juega la ◯. */
function Machine({ data }: { data: Data }) {
  const [grid, setGrid] = useState(() => makeGrid(data.all));
  const [board, setBoard] = useState<Board>(EMPTY);
  const [owner, setOwner] = useState<Record<number, GamePlayer>>({});
  const [cell, setCell] = useState<number>();
  const [message, setMessage] = useState('');
  const [thinking, setThinking] = useState(false);
  const [wins, setWins] = useState(0);
  const [, offerBest] = useBest('tres-en-raya');
  const { award } = useRewards();
  if (!grid) return <NoGrid />;

  const won = winnerOf(board);
  const over = !!won || board.every(Boolean);

  /** Juega la máquina: gana si puede, tapa si no y elige a un jugador conocido de esa casilla. */
  const rival = (b: Board, o: Record<number, GamePlayer>) => {
    if (winnerOf(b) || b.every(Boolean)) return;
    setThinking(true);
    setTimeout(() => {
      const used = new Set(Object.values(o).map((p) => p.id));
      const options = b.flatMap((mark, i) => (mark === null && candidates(data, grid, i, used).length ? [i] : []));
      const choice = cpuCell(b, options);
      if (choice !== undefined) {
        const pool = candidates(data, grid, choice, used);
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
    if (!fits(p, nationOf(grid, cell), teamOf(grid, cell))) {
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
      <Hud items={[{ label: t('Tú'), value: board.filter((mark) => mark === 'X').length, tone: 'volt' }, { label: t('Victorias'), value: wins, tone: 'gold' }, { label: t('Rival'), value: board.filter((mark) => mark === 'O').length, tone: 'crimson' }]} />
      <TicTacBoard grid={grid} board={board} owner={owner} selected={cell} locked={over || thinking} onCell={(i) => { setCell(i); setMessage(''); }} />
      {thinking && <p role="status" className="animate-pulse text-center text-sm font-bold text-crimson motion-reduce:animate-none">{t('El rival está pensando…')}</p>}
      {message && <p role="status" className="text-sm font-bold text-crimson">{message}</p>}
      {!over && cell !== undefined && !thinking && <AskCell grid={grid} cell={cell} players={data.all} onPick={pick} />}
      {!over && cell === undefined && !thinking && <p className="text-center text-sm text-muted">{t('Toca una casilla.')}</p>}
      {over ? (
        <ResultCard title={title} good={won?.mark === 'X'} stars={won?.mark === 'X' ? 3 : won ? 0 : 1} coins={won?.mark === 'X' ? 80 : won ? 0 : 30} share={`TikTakToe: ${title}\n${shareBoard(board)}`} again={again} againLabel={t('Tablero nuevo')} />
      ) : (
        <Button variant="ghost" className="w-full" disabled={thinking} onClick={again}>{t('Tablero nuevo')}</Button>
      )}
    </div>
  );
}
