/*
 * Crucigrama de futbolistas: nueve nombres que se cruzan y, como pistas, su bandera, su club y
 * su puesto. En Normal y Difícil las pistas se van abriendo a medida que aciertas.
 */
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ChevronLeft, ChevronRight, Eye, Lock, Play as PlayIcon, Star, Timer } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { Flag, PlayerPortrait, TeamCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { TypeInput } from '../../components/TypeInput';
import { Button, ICON, Segmented } from '../../components/ui';
import { countryEs } from '../../data/countries';
import { famous, type GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { m, t } from '../../i18n';
import { play } from '../../lib/audio';
import { castFrom, today, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { seeded, shuffle, spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { celebrate, fail } from '../../lib/fx';
import { useStored } from '../../lib/storage';
import { answerOf, buildCrossword, cellKey, cellsOf, crosswordPoints, isSolved, type Entry, type Puzzle, type Word } from '../../logic/crossword';
import { specialOf } from '../../logic/special';

export function Crucigrama({ go }: ScreenProps) {
  return (
    <GameShell title={t('Crucigrama')} kicker={t('Banderas, escudos y puestos')} go={go}>
      {(data) => <Setup data={data} />}
    </GameShell>
  );
}

type Level = 'facil' | 'normal' | 'dificil';
type Kind = 'diario' | 'libre';

/** Cuántos jugadores entran, cuánto puntúa y cuántos salen con todas las pistas */
const LEVELS: Record<Level, { pool: number; factor: number; open: number; name: string; color: string; text: string }> = {
  facil: { pool: 160, factor: 1, open: 9, name: m('Fácil'), color: '#00f58c', text: m('Todas las pistas a la vista y jugadores muy conocidos.') },
  normal: { pool: 220, factor: 2, open: 2, name: m('Normal'), color: '#f5b73b', text: m('Cada respuesta que aciertas desbloquea una pista nueva.') },
  dificil: { pool: 700, factor: 3, open: 1, name: m('Difícil'), color: '#ff2e4c', text: m('Muchos más jugadores y casi todos solo con su bandera.') },
};
const LEVEL_IDS = Object.keys(LEVELS) as Level[];
const HINTS = 3;
/** Bandera, club y puesto */
const CLUES = 3;

interface Saved extends Puzzle {
  day: string;
  letters: Record<string, string>;
  /** Pistas abiertas de cada jugador, de 1 a 3 */
  open: Record<string, number>;
  hints: number;
  seconds: number;
  /** Segundos de partida; 0, sin reloj */
  limit: number;
  state: 'playing' | 'won' | 'lost';
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

function Setup({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [level, setLevel] = useStored<Level>('cruci-nivel', 'facil');
  const [limit, setLimit] = useStored<number>('cruci-reloj', 0);
  const [kind, setKind] = useState<Kind>('diario');
  const [saved, setSaved] = useStored<Saved | null>(`cruci-${kind}-${level}-${data.mode}`, null);
  const [playing, setPlaying] = useState(false);
  /** El nivel en el que con estos jugadores no ha salido ninguna cuadrícula */
  const [stuck, setStuck] = useState<Level>();
  const [best, offerBest] = useBest('crucigrama');
  const [wins, setWins] = useStored<number>('cruci-resueltos', 0);
  const { award } = useRewards();

  const byId = useMemo(() => new Map(data.all.map((p) => [p.id, p])), [data.all]);
  const words = useMemo(() => {
    const seen = new Set<string>();
    return famous(castFrom(data), LEVELS[level].pool)
      .filter((p) => !!p.nation)
      .sort((a, b) => a.id.localeCompare(b.id))
      .flatMap((p): Word[] => {
        const answer = answerOf(p.name);
        if (!answer || seen.has(answer)) return [];
        seen.add(answer);
        return [{ id: p.id, answer }];
      });
  }, [data.all, data.faces, level]);

  /** La partida guardada que todavía vale: la de hoy, o la libre sin acabar (o recién acabada, mientras se mira) */
  const kept = saved && saved.entries.every((e) => byId.has(e.id)) && (kind === 'diario' ? saved.day === today() : saved.state === 'playing' || playing) ? saved : undefined;

  const deal = (): Saved | undefined => {
    const rng = kind === 'diario' ? seeded(`${today()}-crucigrama-${level}-${data.mode}`) : Math.random;
    const puzzle = buildCrossword(words, rng);
    if (!puzzle) return undefined;
    const full = new Set(shuffle(puzzle.entries, rng).slice(0, LEVELS[level].open).map((e) => e.id));
    return {
      ...puzzle, day: today(), letters: {}, hints: 0, seconds: 0, limit, state: 'playing',
      open: Object.fromEntries(puzzle.entries.map((e) => [e.id, full.has(e.id) ? CLUES : 1])),
    };
  };

  const start = (anew = false) => {
    if (!kept || anew) {
      const next = deal();
      if (!next) return setStuck(level);
      setSaved(next);
    }
    setPlaying(true);
    play('whistle');
  };

  if (words.length < 40) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  return (
    <div className="space-y-3">
      <Cover best={best} wins={wins} />
      {/* Tres niveles, cada uno con su color y sus estrellas */}
      <div role="group" aria-label={t('Dificultad')} className="grid grid-cols-3 gap-2">
        {LEVEL_IDS.map((id) => {
          const { color, factor, name } = LEVELS[id];
          const on = id === level;
          return (
            <motion.button
              key={id}
              type="button"
              aria-pressed={on}
              onClick={() => setLevel(id)}
              animate={{ y: on ? -4 : 0, scale: on ? 1.03 : 1 }}
              transition={spring}
              className="flex min-w-0 flex-col items-center gap-1 rounded-2xl border-2 px-1 py-3"
              style={{
                borderColor: on ? color : 'rgb(255 255 255 / 0.1)',
                background: `linear-gradient(180deg, ${color}${on ? '40' : '14'}, #0b0f19 85%)`,
                boxShadow: on ? `0 14px 30px -14px ${color}` : 'none',
              }}
            >
              <span aria-hidden className="flex gap-0.5">
                {[0, 1, 2].map((i) => <Star key={i} size={15} style={{ color: i < factor ? color : '#334155' }} className="fill-current" />)}
              </span>
              <b className="display text-2xl uppercase italic" style={{ color: on ? color : undefined }}>{t(name)}</b>
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted">×{factor}</span>
            </motion.button>
          );
        })}
      </div>
      <p className="min-h-8 text-center text-xs text-muted">{t(LEVELS[level].text)}</p>
      <Segmented<Kind> label={t('Partida')} value={kind} onChange={setKind} options={[{ id: 'diario', label: t('Reto del día') }, { id: 'libre', label: t('Libre') }]} />
      <Segmented<string> label={t('Reloj')} value={String(limit)} onChange={(v) => setLimit(Number(v))} options={[{ id: '0', label: t('Sin reloj') }, { id: '120', label: '2 min' }, { id: '300', label: '5 min' }]} />
      {stuck === level && <p role="alert" className="card p-3 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>}
      <Button className="!min-h-14 w-full !text-lg" onClick={() => start()}>
        <PlayIcon size={18} className="fill-current" /> {!kept ? t('Empezar') : kept.state === 'playing' ? t('Continuar') : t('Ver el de hoy')}
      </Button>
      {kept && kind === 'libre' && <Button variant="ghost" className="w-full" onClick={() => start(true)}>{t('Nueva cuadrícula')}</Button>}

      {playing && kept && (
        <Board
          // Cada cuadrícula nueva empieza de cero
          key={kept.entries.map((e) => e.id).join()}
          game={kept}
          level={level}
          players={byId}
          onChange={setSaved}
          onWin={(points) => {
            setWins((n) => n + 1);
            offerBest(points);
            award(20 * LEVELS[level].factor);
          }}
          onAgain={kind === 'libre' ? () => start(true) : undefined}
          onExit={() => setPlaying(false)}
        />
      )}
    </div>
  );
}

/** La portada: una cuadrícula que se va rellenando sola, banderas alrededor y tus marcas. */
function Cover({ best, wins }: { best: number; wins: number }) {
  const rows = ['··M····', 'PEDRI··', '··S··G·', '··SALAH', '··I··V·', '·····I·'];
  const flags = [['Spain', 'left-3 top-4'], ['Argentina', 'right-3 top-8'], ['Egypt', 'right-5 bottom-20'], ['France', 'left-4 bottom-24'], ['Brazil', 'left-8 top-12']];
  let n = 0;
  return (
    <div className="card relative mx-auto grid w-full place-items-center overflow-hidden p-3">
      <span aria-hidden className="absolute -top-16 left-1/2 size-56 -translate-x-1/2 rounded-full bg-[#00e5ff]/25 blur-3xl" />
      {flags.map(([nation, place], i) => (
        <motion.span key={nation} aria-hidden className={`absolute ${place} opacity-80`} animate={{ y: [0, -9, 0], rotate: [-8, 8, -8] }} transition={{ duration: 3.5 + i * 0.6, repeat: Infinity, ease: 'easeInOut' }}>
          <Flag nation={countryEs(nation)} size={34} />
        </motion.span>
      ))}
      <span aria-hidden className="relative grid gap-1" style={{ gridTemplateColumns: 'repeat(7, 1.45rem)' }}>
        {rows.flatMap((row, r) => [...row].map((letter, c) => (letter === '·' ? <span key={`${r}${c}`} /> : (
          <motion.span
            key={`${r}${c}`}
            initial={{ rotateY: 90, opacity: 0 }}
            animate={{ rotateY: 0, opacity: 1 }}
            transition={{ ...spring, delay: 0.1 + n++ * 0.05 }}
            className={`display grid aspect-square place-items-center rounded-md text-base text-night shadow-[0_3px_0_rgb(0_0_0/0.35)] ${r === 1 ? CELL.done : r === 3 ? CELL.cursor : CELL.empty}`}
          >
            {letter}
          </motion.span>
        ))))}
      </span>
      <dl className="relative mt-2.5 grid w-full grid-cols-2 gap-2 text-center">
        {[[t('Récord'), best, 'text-gold'], [t('Resueltos'), wins, 'text-volt']].map(([label, value, tone]) => (
          <div key={label} className="rounded-2xl border border-white/10 bg-black/30 py-1.5">
            <dt className="text-[9px] font-extrabold uppercase tracking-widest text-muted">{label}</dt>
            <dd className={`display text-2xl italic ${tone}`}>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Las casillas, con volumen: vacía, de la palabra elegida, la que se escribe, acertada y fallada */
const CELL = {
  empty: 'bg-[linear-gradient(180deg,#ffffff,#d3dcee)]',
  word: 'bg-[linear-gradient(180deg,#d5f3ff,#7fd6ff)]',
  cursor: 'bg-[linear-gradient(180deg,#ffe9a8,#f5b73b)]',
  done: 'bg-[linear-gradient(180deg,#8dffcb,#00d97c)]',
  missed: 'bg-[linear-gradient(180deg,#ffd3da,#ff8fa0)]',
};

function Board({ game, level, players, onChange, onWin, onAgain, onExit }: {
  game: Saved;
  level: Level;
  players: Map<string, GamePlayer>;
  onChange: (next: Saved | ((old: Saved | null) => Saved | null)) => void;
  onWin: (points: number) => void;
  onAgain?: () => void;
  onExit: () => void;
}) {
  const { entries, letters, state } = game;
  const [at, setAt] = useState(() => ({ entry: Math.max(0, entries.findIndex((e) => !isSolved(e, letters))), pos: 0 }));
  /** La respuesta recién acertada, para enseñar quién es */
  const [found, setFound] = useState<Entry>();
  const [wrong, setWrong] = useState(0);
  const field = useRef<HTMLInputElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const view = useAboveKeyboard();
  const entry = entries[at.entry] ?? entries[0];
  const cursor = cellsOf(entry)[at.pos];
  const active = new Set(cellsOf(entry));
  const solved = entries.filter((e) => isSolved(e, letters));
  const locked = new Set(solved.flatMap(cellsOf));
  /** El orden en que giran las letras de una palabra acertada */
  const wave = new Map(solved.flatMap((e) => cellsOf(e).map((k, i) => [k, i] as const)));
  const over = state !== 'playing';

  // El reloj corre mientras la cuadrícula está a la vista
  useEffect(() => {
    if (over) return;
    const timer = setInterval(() => onChange((old) => {
      if (!old || old.state !== 'playing') return old;
      const seconds = old.seconds + 1;
      return { ...old, seconds, state: old.limit && seconds >= old.limit ? 'lost' : 'playing' };
    }), 1000);
    return () => clearInterval(timer);
  }, [over]);

  useEffect(() => {
    if (!found) return;
    const timer = setTimeout(() => setFound(undefined), 2200);
    return () => clearTimeout(timer);
  }, [found]);

  /** El primer hueco sin escribir de una respuesta */
  const gap = (e: Entry, written: Record<string, string>) => Math.max(0, cellsOf(e).findIndex((k) => !written[k]));
  const go = (index: number) => setAt({ entry: index, pos: gap(entries[index], letters) });
  const step = (by: number) => {
    for (let i = 1; i <= entries.length; i++) {
      const next = (((at.entry + by * i) % entries.length) + entries.length) % entries.length;
      if (over || !isSolved(entries[next], letters)) return go(next);
    }
  };

  // Con el teclado del móvil abierto la cuadrícula se desplaza sola hasta la casilla
  useEffect(() => {
    const box = board.current;
    const here = box?.querySelector('[data-here]');
    if (!view || !box || !here) return;
    // Solo se mueve la cuadrícula: con scrollIntoView se descuadraba toda la pantalla
    const cell = here.getBoundingClientRect();
    box.scrollBy({ top: cell.top + cell.height / 2 - box.getBoundingClientRect().top - box.clientHeight / 2, behavior: 'smooth' });
  }, [cursor, view?.height]);

  const tapCell = (key: string) => {
    // Tocar una casilla abre el teclado del dispositivo
    if (!over) field.current?.focus({ preventScroll: true });
    const here = entries.flatMap((e, i) => (cellsOf(e).includes(key) ? [i] : []));
    if (!here.length) return;
    // Tocar otra vez la misma casilla cambia entre horizontal y vertical
    const index = key === cursor && here.length > 1 ? here.find((i) => i !== at.entry)! : here.includes(at.entry) ? at.entry : here.find((i) => entries[i].dir === entry.dir) ?? here[0];
    setAt({ entry: index, pos: cellsOf(entries[index]).indexOf(key) });
  };

  /** Guarda las letras y mira si con ellas cae alguna respuesta. */
  const write = (next: Record<string, string>, hints = game.hints) => {
    const fresh = entries.filter((e) => !isSolved(e, letters) && isSolved(e, next));
    const open = { ...game.open };
    // Cada acierto abre una pista a otro, mejor si se cruza con él
    for (const done of fresh) {
      const cells = new Set(cellsOf(done));
      const closed = shuffle(entries.filter((e) => !isSolved(e, next) && open[e.id] < CLUES));
      const lucky = closed.find((e) => cellsOf(e).some((k) => cells.has(k))) ?? closed[0];
      if (lucky) open[lucky.id]++;
    }
    const all = entries.every((e) => isSolved(e, next));
    onChange({ ...game, letters: next, open, hints, state: all ? 'won' : 'playing' });
    if (all) {
      onWin(crosswordPoints(entries.length, entries.length, hints, game.seconds, LEVELS[level].factor));
      celebrate('goal', true);
    } else if (fresh.length) {
      setFound(fresh[0]);
      celebrate('correct');
      const nextEntry = entries.findIndex((e) => !isSolved(e, next) && cellsOf(e).some((k) => cellsOf(fresh[0]).includes(k)));
      const target = nextEntry >= 0 ? nextEntry : entries.findIndex((e) => !isSolved(e, next));
      setAt({ entry: target, pos: gap(entries[target], next) });
    }
    return fresh.length > 0 || all;
  };

  const press = (key: string) => {
    if (key === 'ArrowRight' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowUp') {
      const [r, c] = cursor.split(',').map(Number);
      const target = cellKey(r + (key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0), c + (key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0));
      return tapCell(target);
    }
    if (key === 'Enter' || key === 'Tab') return step(1);
    if (key === ' ') return tapCell(cursor);
    if (over) return;
    const cells = cellsOf(entry);
    if (key === 'Backspace') {
      const here = letters[cursor] && !locked.has(cursor) ? at.pos : Math.max(0, at.pos - 1);
      if (!locked.has(cells[here])) {
        const next = { ...letters };
        delete next[cells[here]];
        onChange({ ...game, letters: next });
      }
      return setAt({ ...at, pos: here });
    }
    if (!/^[a-zñ]$/i.test(key)) return;
    const letter = key.toUpperCase().replace('Ñ', 'N');
    const next = locked.has(cursor) ? letters : { ...letters, [cursor]: letter };
    const forward = cells.findIndex((k, i) => i > at.pos && !locked.has(k));
    setAt({ ...at, pos: forward < 0 ? at.pos : forward });
    play('card');
    if (locked.has(cursor)) return;
    const hit = write(next);
    if (!hit && cells.every((k) => next[k])) {
      setWrong((n) => n + 1);
      fail();
    }
  };

  const reveal = () => {
    if (over || game.hints >= HINTS) return;
    const cells = cellsOf(entry);
    const pos = !locked.has(cursor) && letters[cursor] !== entry.answer[at.pos] ? at.pos : cells.findIndex((k, i) => letters[k] !== entry.answer[i]);
    if (pos < 0) return;
    if (!write({ ...letters, [cells[pos]]: entry.answer[pos] }, game.hints + 1)) setAt({ ...at, pos });
  };
  const giveUp = () => onChange({ ...game, state: 'lost' });

  // El teclado del ordenador también vale
  const handler = useRef(press);
  handler.current = press;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // Las letras y el borrado escritos en el campo ya llegan por él
      if (e.target instanceof HTMLInputElement && (e.key === 'Backspace' || (e.key.length === 1 && e.key !== ' '))) return;
      if (e.key === 'Escape') return onExit();
      if (e.key === 'Enter' || e.key === 'Tab' || e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault();
      handler.current(e.key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const numbers = new Map(entries.map((e) => [cellKey(e.row, e.col), e.number]));
  const solution = new Map(entries.flatMap((e) => cellsOf(e).map((k, i) => [k, e.answer[i]] as const)));
  const points = crosswordPoints(solved.length, entries.length, game.hints, game.seconds, LEVELS[level].factor);
  const left = game.limit ? Math.max(0, game.limit - game.seconds) : game.seconds;

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={t('Crucigrama')}
      className="fixed inset-0 z-[70] flex flex-col overflow-hidden bg-[#050811]"
      style={view ? { top: view.top, height: view.height, bottom: 'auto' } : undefined}
      // Tocar un botón no debe cerrar el teclado
      onMouseDown={(e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); }}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {!over && <TypeInput ref={field} label={t('Escribe la respuesta')} onKey={(key) => handler.current(key)} className="pointer-events-none absolute left-1/2 top-24 h-8 w-8" />}
      {/* El estadio de fondo: césped en penumbra y focos del color del nivel */}
      <span aria-hidden className="pointer-events-none absolute inset-0 opacity-60" style={{ backgroundImage: 'repeating-linear-gradient(180deg, #0a2417 0 3.5rem, #08190f 3.5rem 7rem)', maskImage: 'radial-gradient(90% 60% at 50% 40%, #000, transparent)' }} />
      <span aria-hidden className="pointer-events-none absolute -top-32 left-1/2 size-[32rem] -translate-x-1/2 rounded-full opacity-25 blur-3xl" style={{ background: LEVELS[level].color }} />
      <motion.span aria-hidden className="pointer-events-none absolute -top-10 left-[6%] h-[75%] w-24 origin-top bg-gradient-to-b from-[#9fd8ff]/25 to-transparent blur-2xl" animate={{ rotate: [-18, -6] }} transition={{ duration: 6, repeat: Infinity, repeatType: 'mirror' }} />
      <motion.span aria-hidden className="pointer-events-none absolute -top-10 right-[6%] h-[75%] w-24 origin-top bg-gradient-to-b from-[#9fd8ff]/25 to-transparent blur-2xl" animate={{ rotate: [18, 6] }} transition={{ duration: 7, repeat: Infinity, repeatType: 'mirror' }} />

      <header className="relative flex items-center gap-2 px-3 pt-[calc(env(safe-area-inset-top)+0.6rem)]">
        <button type="button" onClick={onExit} aria-label={t('Volver')} className="grid size-11 place-items-center rounded-full border border-white/15 bg-white/[0.06]">
          <ArrowLeft {...ICON} size={20} />
        </button>
        <h2 className="display min-w-0 flex-1 truncate text-2xl uppercase italic">{t('Crucigrama')}</h2>
        <span className="display rounded-full border border-volt/40 bg-volt/10 px-3 py-1 text-lg text-volt">{solved.length}/{entries.length}</span>
        <span className={`display flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-lg tabular-nums ${game.limit && left <= 30 ? 'text-crimson' : ''}`}>
          <Timer size={15} /> {clock(left)}
        </span>
      </header>

      {/* Los nueve: cada acierto destapa su cara */}
      <ol aria-label={t('{n} de {total}', { n: solved.length, total: entries.length })} className={`relative mt-2 justify-center gap-1 px-2 ${view ? 'hidden' : 'flex'}`}>
        {entries.map((e, i) => {
          const done = isSolved(e, letters);
          return (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-label={`${e.number} ${e.dir === 'across' ? t('Horizontal') : t('Vertical')}`}
                className={`relative grid size-9 !min-h-0 !min-w-0 place-items-end justify-center overflow-hidden rounded-full border-2 ${done ? 'border-volt bg-volt/20 shadow-[0_0_14px_rgb(0_245_140/0.7)]' : i === at.entry && !over ? 'border-gold bg-gold/15' : 'border-white/15 bg-black/40'}`}
              >
                {done ? (
                  <motion.span initial={{ y: 30 }} animate={{ y: 0 }} transition={spring} className="block"><Face player={players.get(e.id)!} /></motion.span>
                ) : (
                  <span className="display absolute inset-0 grid place-items-center text-base">{e.number}</span>
                )}
              </button>
            </li>
          );
        })}
      </ol>

      <div className="relative flex min-h-0 flex-1 flex-col pc:flex-row pc:justify-center pc:gap-8 pc:px-8">
        <div className="flex min-h-0 flex-1 flex-col pc:max-w-xl">
          {/* La cuadrícula ocupa lo que quede, sin salirse nunca */}
          <div ref={board} className={`relative min-h-0 flex-1 px-2 py-2 [container-type:size] ${view ? 'no-scrollbar overflow-auto' : 'grid place-items-center'}`}>
            <motion.div
              key={wrong}
              animate={wrong ? { x: [0, -8, 8, -5, 5, 0] } : undefined}
              transition={{ duration: 0.35 }}
              className="mx-auto grid gap-[3px]"
              style={{ gridTemplateColumns: `repeat(${game.cols}, minmax(0, 1fr))`, width: view ? `min(100cqw, ${game.cols * 2.1}rem)` : `min(100cqw, calc(100cqh * ${game.cols / game.rows}), ${game.cols * 3.25}rem)` }}
            >
              {Array.from({ length: game.rows * game.cols }, (_, i) => {
                const key = cellKey(Math.floor(i / game.cols), i % game.cols);
                const answer = solution.get(key);
                if (!answer) return <span key={key} />;
                const done = locked.has(key);
                const missed = state === 'lost' && !done;
                const here = key === cursor && !over;
                const tone = here ? `${CELL.cursor} z-10 shadow-[0_0_18px_rgb(245_183_59/0.95)]` : `shadow-[0_3px_0_rgb(0_0_0/0.4)] ${done ? CELL.done : missed ? CELL.missed : active.has(key) && !over ? CELL.word : CELL.empty}`;
                const letter = missed ? answer : letters[key] ?? '';
                return (
                  <motion.button
                    key={key}
                    type="button"
                    data-here={here || undefined}
                    onClick={() => tapCell(key)}
                    aria-label={`${Math.floor(i / game.cols) + 1}-${(i % game.cols) + 1} ${letter}`}
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: 1, scale: here ? 1.12 : 1, rotateX: done ? [90, 0] : 0 }}
                    transition={{ ...spring, rotateX: { duration: 0.35, delay: (wave.get(key) ?? 0) * 0.07 }, opacity: { delay: (i % 17) * 0.025 } }}
                    className={`relative grid aspect-square min-h-0 min-w-0 place-items-center rounded-[6px] text-night [container-type:inline-size] ${tone}`}
                  >
                    {numbers.has(key) && <span className="absolute left-[6%] top-[2%] text-[26cqw] font-extrabold leading-none opacity-60">{numbers.get(key)}</span>}
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span key={letter} initial={{ scale: 2.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="display text-[70cqw] leading-none">{letter}</motion.span>
                    </AnimatePresence>
                  </motion.button>
                );
              })}
            </motion.div>

            {/* Quién era, al acertar */}
            <AnimatePresence>
              {found && <Found key={found.id} player={players.get(found.id)!} />}
            </AnimatePresence>
          </div>

          {over ? (
            <div className="px-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
              <ResultCard
                title={state === 'won' ? t('Crucigrama resuelto') : game.limit && game.seconds >= game.limit ? t('Se acabó el tiempo') : t('Te has rendido')}
                good={state === 'won'}
                stars={state === 'won' ? (game.hints === 0 ? 3 : game.hints < HINTS ? 2 : 1) : 0}
                coins={state === 'won' ? 20 * LEVELS[level].factor : undefined}
                share={`${t('Crucigrama')}: ${solved.length}/${entries.length} · ${clock(game.seconds)}\n${Array.from({ length: game.rows }, (_, r) => Array.from({ length: game.cols }, (_, c) => (!solution.has(cellKey(r, c)) ? '⬛' : locked.has(cellKey(r, c)) ? '🟩' : '⬜')).join('')).join('\n')}`}
                again={onAgain}
                againLabel={t('Nueva cuadrícula')}
              >
                <p className="mt-1 text-sm font-bold text-muted">{t('{n} puntos', { n: points })} · {clock(game.seconds)}</p>
              </ResultCard>
            </div>
          ) : (
            <>
              <div className="flex items-stretch gap-1.5 px-2">
                <button type="button" onClick={() => step(-1)} aria-label={t('Pista anterior')} className="grid w-11 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/[0.06]">
                  <ChevronLeft {...ICON} size={22} />
                </button>
                <Clue entry={entry} player={players.get(entry.id)!} open={game.open[entry.id]} solved={isSolved(entry, letters)} />
                <button type="button" onClick={() => step(1)} aria-label={t('Pista siguiente')} className="grid w-11 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/[0.06]">
                  <ChevronRight {...ICON} size={22} />
                </button>
              </div>
              <div className="flex justify-between gap-2 px-2 pt-1.5">
                <button type="button" onClick={reveal} disabled={game.hints >= HINTS} className="flex min-h-10 items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3 text-xs font-bold text-gold disabled:opacity-40">
                  <Eye size={15} /> {t('Revelar letra')} ({HINTS - game.hints})
                </button>
                <button type="button" onClick={giveUp} className="min-h-10 rounded-full px-3 text-xs font-bold text-muted">{t('Rendirme')}</button>
              </div>
              <p className="px-3 pb-[calc(env(safe-area-inset-bottom)+0.7rem)] pt-1 text-center text-[11px] text-faint pc:pb-4">
                {t('Toca una casilla y escribe con tu teclado.')}
              </p>
            </>
          )}
        </div>

        {/* En el ordenador, todas las pistas a la vista */}
        <ul className="hidden w-96 shrink-0 space-y-1.5 overflow-y-auto py-3 pc:block">
          {entries.map((e, i) => (
            <li key={e.id}>
              <button type="button" onClick={() => go(i)} className={`block w-full rounded-2xl text-left ${i === at.entry ? 'ring-2 ring-gold' : ''}`}>
                <Clue entry={e} player={players.get(e.id)!} open={over ? CLUES : game.open[e.id]} solved={over || isSolved(e, letters)} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </motion.div>,
    document.getElementById('app-frame') ?? document.body,
  );
}

/** El hueco que queda libre cuando el teclado del móvil tapa parte de la pantalla; sin teclado, nada. */
function useAboveKeyboard() {
  const [view, setView] = useState<{ top: number; height: number }>();
  useEffect(() => {
    const seen = window.visualViewport;
    if (!seen) return;
    const update = () => setView(seen.height < window.innerHeight - 120 ? { top: seen.offsetTop, height: seen.height } : undefined);
    seen.addEventListener('resize', update);
    seen.addEventListener('scroll', update);
    return () => {
      seen.removeEventListener('resize', update);
      seen.removeEventListener('scroll', update);
    };
  }, []);
  return view;
}

/** La pista de una respuesta: bandera, club y puesto; lo que aún no toca, con candado. */
function Clue({ entry, player, open, solved }: { entry: Entry; player: GamePlayer; open: number; solved: boolean }) {
  const art = useArt();
  const shut = <span aria-label={t('Pista bloqueada')} className="grid size-9 place-items-center rounded-lg border border-dashed border-white/20 text-faint"><Lock size={14} /></span>;
  return (
    <motion.span
      key={entry.id}
      initial={{ opacity: 0.4, x: 18 }}
      animate={{ opacity: 1, x: 0 }}
      transition={spring}
      className={`flex min-h-[4.25rem] min-w-0 flex-1 items-center gap-2.5 rounded-2xl border px-3 py-2 ${solved ? 'border-volt/60' : 'border-white/20'}`}
      style={{ background: solved ? 'linear-gradient(110deg, rgb(0 245 140 / 0.3), #0b0f19 75%)' : `linear-gradient(110deg, ${open >= 2 ? teamById(player.team).colors[0] : '#00e5ff'}55, #0b0f19 75%)` }}
    >
      <span className="w-12 shrink-0 text-center">
        <b className="display block text-2xl leading-none">{entry.number}</b>
        <span className="text-[8px] font-extrabold uppercase tracking-wide text-muted">{entry.dir === 'across' ? t('Horizontal') : t('Vertical')}</span>
      </span>
      {solved ? (
        <>
          <PlayerPortrait player={art(player)} size={44} bare />
          <span className="display min-w-0 flex-1 truncate text-xl uppercase text-volt">{player.name}</span>
        </>
      ) : (
        <>
          <Flag nation={countryEs(player.nation!)} size={42} />
          {open >= 2 ? <motion.span initial={{ scale: 0, rotate: -120 }} animate={{ scale: 1, rotate: 0 }} transition={spring} className="block">{specialOf(player) ? <b className="display grid h-11 min-w-11 place-items-center rounded-lg bg-white/20 px-1.5 text-base uppercase">{teamById(player.team).code}</b> : <TeamCrest team={player.team} size={44} />}</motion.span> : shut}
          {open >= 3 ? <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring} className="display grid h-9 min-w-11 place-items-center rounded-lg bg-white/20 px-1.5 text-lg">{t(player.position)}</motion.span> : shut}
          <span className="min-w-0 flex-1 text-right">
            {open >= 2 && <span className="hidden truncate text-[11px] font-bold pc:block">{teamById(player.team).name}</span>}
            <span className="block whitespace-nowrap text-[9px] font-extrabold uppercase tracking-wide text-muted">{t('{n} letras', { n: entry.answer.length })}</span>
          </span>
        </>
      )}
    </motion.span>
  );
}

/** La cara en pequeño, para la barra de progreso. */
function Face({ player }: { player: GamePlayer }) {
  const art = useArt();
  return <PlayerPortrait player={art(player)} size={34} bare />;
}

/** El jugador acertado asoma un momento sobre la cuadrícula. */
function Found({ player }: { player: GamePlayer }) {
  const art = useArt();
  return (
    <motion.div
      role="status"
      initial={{ opacity: 0, y: 30, scale: 0.7 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20 }}
      transition={spring}
      className="pointer-events-none absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-volt bg-night/95 py-1 pl-1 pr-4 shadow-[0_0_30px_rgb(0_245_140/0.55)]"
    >
      <PlayerPortrait player={art(player)} size={48} bare />
      <span className="display text-xl uppercase text-volt">{player.name}</span>
    </motion.div>
  );
}
