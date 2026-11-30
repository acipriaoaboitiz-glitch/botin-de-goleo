/* Apellido: adivina el apellido del futbolista letra a letra. */
import { motion } from 'framer-motion';
import { Delete } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { PlayerPortrait, TeamCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { ICON, Segmented } from '../../components/ui';
import { famous } from '../../data/pools';
import { teamById } from '../../data/teams';
import { castFrom, fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { celebrate, fail } from '../../lib/fx';
import { shuffle, type Rng } from '../../lib/core';
import { useRound } from '../../lib/round';
import { useArt } from '../../lib/fantasy';
import { markGuess, SURNAME_TRIES, surnameCoins, surnameOf, type Mark } from '../../logic/quiz';
import { t } from '../../i18n';

export function Apellido({ go }: ScreenProps) {
  return (
    <GameShell title={t('Apellido')} kicker={t('Letra a letra')} go={go}>
      {(data) => <Pick data={data} />}
    </GameShell>
  );
}

const KEYS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
const TONE: Record<Mark, string> = {
  hit: 'bg-volt text-night border-transparent',
  near: 'bg-gold text-night border-transparent',
  miss: 'bg-white/[0.04] text-faint border-white/[0.06]',
};

function Pick({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [kind, setKind] = useState<'diario' | 'libre'>('diario');
  return (
    <div className="space-y-2">
      <Segmented<'diario' | 'libre'> label={t('Partida')} value={kind} onChange={setKind} options={[{ id: 'diario', label: t('Reto del día') }, { id: 'libre', label: t('Libre') }]} />
      <Play key={kind} data={data} daily={kind === 'diario'} />
    </div>
  );
}

function Play({ data, daily }: { data: ReturnType<typeof useGamePlayers>; daily: boolean }) {
  const draw = (rng: Rng, not: string[]) => {
    const pool = famous(castFrom(data), 420).filter((p) => surnameOf(p.name));
    const ids = (daily ? pool : fresh(pool)).map((p) => p.id).sort();
    return shuffle(ids, rng).find((id) => !not.includes(id)) ?? '';
  };
  const round = useRound(`apellido-${data.mode}`, daily, draw, (id) => data.all.some((p) => p.id === id));
  const player = data.all.find((p) => p.id === round.target);
  const { guesses } = round;
  useEffect(() => {
    if (!daily) markSeen([round.target]);
  }, [round.target, daily]);
  const [typed, setTyped] = useState('');
  const [streak, setStreak] = useState(0);
  const [, offerBest] = useBest('apellido');
  const { award } = useRewards();
  const art = useArt();

  const answer = (player && surnameOf(player.name)) ?? '';
  const won = guesses.at(-1) === answer && !!answer;
  const over = won || guesses.length === SURNAME_TRIES;

  const press = (key: string) => {
    if (over || !answer) return;
    if (key === 'Backspace') return setTyped((x) => x.slice(0, -1));
    if (key === 'Enter') {
      if (typed.length !== answer.length) return;
      const next = [...guesses, typed];
      round.guess(typed);
      setTyped('');
      if (typed === answer) {
        setStreak(streak + 1);
        offerBest(streak + 1);
        award(surnameCoins(next.length));
        celebrate('goal', true);
      } else if (next.length === SURNAME_TRIES) {
        setStreak(0);
        fail();
      }
      return;
    }
    if (/^[a-z]$/i.test(key)) setTyped((x) => (x.length < answer.length ? x + key.toUpperCase() : x));
  };

  // El teclado del ordenador también vale
  const handler = useRef(press);
  handler.current = press;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input, select, textarea')) return;
      // Con un botón enfocado, Intro lo pulsaría además de enviar
      if (e.key === 'Enter') e.preventDefault();
      handler.current(e.key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!player || !answer) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const again = () => {
    round.next();
    setTyped('');
  };

  /** Lo mejor que se sabe de cada letra. */
  const known: Record<string, Mark> = {};
  for (const guess of guesses) {
    markGuess(guess, answer).forEach((mark, i) => {
      const letter = guess[i];
      if (mark === 'hit' || (mark === 'near' && known[letter] !== 'hit') || !known[letter]) known[letter] = mark;
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="text-muted">{t('{n} letras', { n: answer.length })}</span>
        <span className="text-gold">{t('Racha')}: {streak}</span>
      </div>
      {guesses.length >= 3 && !over && (
        <p className="flex items-center justify-center gap-2 text-sm text-muted">
          {t('Pista: su club')} <TeamCrest team={player.team} size={30} />
        </p>
      )}
      <div className="space-y-1">
        {Array.from({ length: SURNAME_TRIES }, (_, row) => {
          const guess = guesses[row];
          const text = guess ?? (row === guesses.length && !over ? typed : '');
          const marks = guess ? markGuess(guess, answer) : undefined;
          return (
            <div key={row} className="flex justify-center gap-1">
              {Array.from({ length: answer.length }, (_, i) => (
                <motion.span
                  key={`${i}-${marks ? 'done' : 'open'}`}
                  initial={marks ? { rotateX: 90 } : false}
                  animate={{ rotateX: 0 }}
                  transition={{ delay: i * 0.07 }}
                  className={`display grid aspect-square w-full max-w-9 place-items-center rounded-lg border text-xl ${marks ? TONE[marks[i]] : text[i] ? 'border-white/40' : 'border-white/10'}`}
                >
                  {text[i] ?? ''}
                </motion.span>
              ))}
            </div>
          );
        })}
      </div>

      {over ? (
        <ResultCard
          title={player.name}
          good={won}
          stars={won ? (guesses.length <= 2 ? 3 : guesses.length <= 4 ? 2 : 1) : 0}
          share={`${t('Apellido')} ${daily ? new Date().toLocaleDateString() : ''}: ${won ? guesses.length : 'X'}/${SURNAME_TRIES}\n${guesses.map((g) => markGuess(g, answer).map((k) => (k === 'hit' ? '🟩' : k === 'near' ? '🟨' : '⬛')).join('')).join('\n')}`}
          again={daily ? undefined : again}
        >
          <span className="mx-auto block w-fit"><PlayerPortrait player={art(player)} size={110} /></span>
          <p className="text-sm text-muted">{teamById(player.team).name}</p>
        </ResultCard>
      ) : (
        <div className="space-y-1">
          {KEYS.map((row, i) => (
            <div key={row} className="flex justify-center gap-1">
              {i === 2 && (
                <button type="button" onClick={() => press('Enter')} disabled={typed.length !== answer.length} className="h-11 rounded-lg bg-volt px-3 text-xs font-extrabold text-night disabled:opacity-40">
                  {t('Enviar')}
                </button>
              )}
              {[...row].map((letter) => (
                <button key={letter} type="button" onClick={() => press(letter)} className={`h-11 min-w-0 flex-1 rounded-lg border text-sm font-extrabold ${known[letter] ? TONE[known[letter]] : 'border-white/10 bg-white/[0.08]'}`}>
                  {letter}
                </button>
              ))}
              {i === 2 && (
                <button type="button" onClick={() => press('Backspace')} aria-label={t('Borrar')} className="grid h-11 place-items-center rounded-lg border border-white/10 bg-white/[0.08] px-3">
                  <Delete {...ICON} size={18} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
      <p className="text-center text-[11px] text-faint">{t('Verde: en su sitio. Amarillo: está en otro sitio. A partir del tercer intento sale su club.')}</p>
    </div>
  );
}
