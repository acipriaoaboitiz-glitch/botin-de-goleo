/* Top 10: nombra a los diez máximos goleadores. */
import { motion } from 'framer-motion';
import { Heart } from 'lucide-react';
import { useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PlayerSearch } from '../../components/arcade';
import { TeamCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { Button, ICON } from '../../components/ui';
import { competitionByCode } from '../../data/competitions';
import { groupOf, type GamePlayer } from '../../data/pools';
import { useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { play } from '../../lib/audio';
import { spring } from '../../lib/core';
import { celebrate } from '../../lib/fx';
import { TOP_LIVES, topScorers, topSlot } from '../../logic/quiz';
import { t } from '../../i18n';

export function Top10({ go }: ScreenProps) {
  return (
    <GameShell title={t('Top 10')} kicker={t('Máximos goleadores')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

/** Un grupo al azar con diez goleadores, distinto del anterior. */
function draw(players: GamePlayer[], not?: string): { scope: string } {
  const scopes = [...new Set(players.map(groupOf))].filter((s) => topScorers(players.filter((p) => groupOf(p) === s)));
  const options = scopes.length > 1 ? scopes.filter((s) => s !== not) : scopes;
  return { scope: options[Math.floor(Math.random() * options.length)] ?? '' };
}

const empty = (): (GamePlayer | undefined)[] => Array(10).fill(undefined);

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  // Cada tablero, de una liga o de las leyendas: goles de carrera y de temporada no se mezclan
  const [turn, setTurn] = useState(() => draw(data.all));
  const { scope } = turn;
  const pool = data.all.filter((p) => groupOf(p) === scope);
  const board = topScorers(pool);
  const [found, setFound] = useState(empty);
  const [lives, setLives] = useState(TOP_LIVES);
  const [message, setMessage] = useState('');
  const [givenUp, setGivenUp] = useState(false);
  const [, offerBest] = useBest('top10');
  const { award } = useRewards();

  if (!board) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const count = found.filter(Boolean).length;
  const over = count === 10 || lives === 0 || givenUp;

  const pick = (chosen: { id: string }) => {
    const p = pool.find((x) => x.id === chosen.id);
    if (!p || over) return;
    if (found.some((x) => x?.id === p.id)) return setMessage(t('{name} ya está en la lista.', { name: p.name }));
    const slot = topSlot(board, found, p);
    if (slot < 0) {
      play('wrong');
      setLives(lives - 1);
      return setMessage(t('{name} no está: lleva {n} goles.', { name: p.name, n: p.goals }));
    }
    setFound(found.map((x, i) => (i === slot ? p : x)));
    setMessage('');
    offerBest(count + 1);
    award(10);
    celebrate(count === 9 ? 'goal' : 'correct', count === 9);
  };
  const again = () => {
    setTurn(draw(data.all, scope));
    setFound(empty());
    setLives(TOP_LIVES);
    setMessage('');
    setGivenUp(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="text-volt">{t('{n} de {total}', { n: count, total: 10 })}</span>
        <span className="flex gap-1" aria-label={t('Fallos que te quedan: {n}', { n: lives })}>
          {Array.from({ length: TOP_LIVES }, (_, i) => (
            <Heart key={i} {...ICON} size={18} className={i < lives ? 'fill-current text-crimson' : 'text-faint'} />
          ))}
        </span>
      </div>
      <p className="display text-center text-2xl uppercase text-volt">{scope === 'leyendas' ? t('Leyendas') : competitionByCode(scope).name}</p>
      {!over && <PlayerSearch players={pool} onPick={pick} hideClub />}
      {message && !over && <p role="status" className="text-sm font-bold text-crimson">{message}</p>}
      <ol className="space-y-1">
        {board.map((p, i) => {
          const shown = found[i] ?? (over ? p : undefined);
          return (
            <li key={p.id} className={`flex h-11 items-center gap-3 rounded-xl border px-3 ${found[i] ? 'border-volt/50 bg-volt/10' : 'border-white/[0.08] bg-surface/80'}`}>
              <b className="display w-5 text-lg text-muted">{i + 1}</b>
              {shown ? (
                <motion.span initial={{ x: -12, opacity: 0 }} animate={{ x: 0, opacity: found[i] ? 1 : 0.55 }} transition={spring} className="flex min-w-0 flex-1 items-center gap-2">
                  <TeamCrest team={shown.team} size={22} />
                  <span className="display min-w-0 truncate text-lg uppercase">{shown.name}</span>
                </motion.span>
              ) : (
                <span className="h-2 flex-1 rounded-full bg-white/[0.07]" />
              )}
              <span className="text-xs font-extrabold text-gold">{t('{n} goles', { n: p.goals })}</span>
            </li>
          );
        })}
      </ol>
      {over ? (
        <ResultCard
          title={count === 10 ? t('¡Los diez!') : t('Has hecho {n} de {total}', { n: count, total: 10 })}
          good={count >= 5}
          stars={count === 10 ? 3 : count >= 6 ? 2 : count >= 3 ? 1 : 0}
          coins={count * 10}
          share={`${t('Top 10')}: ${count}/10\n${found.map((p) => (p ? '🟩' : '⬛')).join('')}`}
          again={again}
        />
      ) : (
        <Button variant="ghost" className="w-full" onClick={() => setGivenUp(true)}>{t('Rendirme')}</Button>
      )}
      <p className="text-center text-[11px] text-faint">
        {scope === 'leyendas'
          ? t('Goles en liga y con su selección en toda su carrera, según la Wikipedia.')
          : t('Goles de liga de esta temporada. Fuera de LaLiga, a fecha del último repaso de plantillas.')}
      </p>
    </div>
  );
}
