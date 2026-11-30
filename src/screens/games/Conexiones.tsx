/* Conexiones: 16 jugadores, 4 grupos que comparten club o país. */
import { motion } from 'framer-motion';
import { useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { Flag, TeamCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { Button } from '../../components/ui';
import { countryEs } from '../../data/countries';
import { famous, type GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { shuffle, spring } from '../../lib/core';
import { celebrate, fail } from '../../lib/fx';
import { inCategory, makeConnections, type Category, type Group } from '../../logic/quiz';
import { countryName } from '../../i18n/countries';
import { t } from '../../i18n';

export function Conexiones({ go }: ScreenProps) {
  return (
    <GameShell title={t('Conexiones')} kicker={t('Cuatro grupos de cuatro')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const LIVES = 4;
const COLORS = ['#f5b73b', '#00f58c', '#38bdf8', '#c084fc'];

function deal(data: ReturnType<typeof useGamePlayers>) {
  const pool = famous(data.all, 480);
  const groups = makeConnections(fresh(pool, 220)) ?? makeConnections(pool);
  markSeen(groups?.flatMap((g) => g.players.map((p) => p.id)) ?? []);
  return groups && { groups, order: shuffle(groups.flatMap((g) => g.players)) };
}

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [board, setBoard] = useState(() => deal(data));
  const [solved, setSolved] = useState<Group<GamePlayer>[]>([]);
  const [chosen, setChosen] = useState<string[]>([]);
  const [lives, setLives] = useState(LIVES);
  const [message, setMessage] = useState('');
  const [, offerBest] = useBest('conexiones');
  const { award } = useRewards();

  if (!board) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const won = solved.length === 4;
  const over = won || lives === 0;
  const left = board.order.filter((p) => !solved.some((g) => g.players.includes(p)));
  const shown = over && !won ? [...solved, ...board.groups.filter((g) => !solved.includes(g))] : solved;

  const toggle = (id: string) => {
    setMessage('');
    setChosen((list) => (list.includes(id) ? list.filter((x) => x !== id) : list.length < 4 ? [...list, id] : list));
  };
  const check = () => {
    const picked = board.order.filter((p) => chosen.includes(p.id));
    const group = board.groups.find((g) => picked.every((p) => inCategory(p, g.category)));
    if (group) {
      setSolved([...solved, group]);
      setChosen([]);
      offerBest(solved.length + 1);
      award(25);
      celebrate(solved.length === 3 ? 'goal' : 'correct', solved.length === 3);
      return;
    }
    fail();
    setLives(lives - 1);
    const best = Math.max(...board.groups.map((g) => picked.filter((p) => inCategory(p, g.category)).length));
    setMessage(best === 3 ? t('¡Casi! Tres de esos cuatro van juntos.') : t('Esos cuatro no forman un grupo.'));
  };
  const again = () => {
    setBoard(deal(data));
    setSolved([]);
    setChosen([]);
    setLives(LIVES);
    setMessage('');
  };
  const label = (c: Category) => (c.kind === 'club' ? teamById(c.value).name : countryName(countryEs(c.value)));

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="text-volt">{t('{n} de {total}', { n: solved.length, total: 4 })}</span>
        <span className={lives <= 1 ? 'text-crimson' : 'text-muted'}>{t('Fallos que te quedan: {n}', { n: lives })}</span>
      </div>
      {shown.map((g, i) => (
        <motion.div key={`${g.category.kind}-${g.category.value}`} initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="flex items-center gap-3 rounded-2xl p-3 text-night" style={{ background: COLORS[i] }}>
          {g.category.kind === 'club' ? <TeamCrest team={g.category.value} size={34} /> : <Flag nation={countryEs(g.category.value)} size={34} />}
          <span className="min-w-0">
            <b className="display block text-xl uppercase">{label(g.category)}</b>
            <span className="block text-[11px] font-bold">{g.players.map((p) => p.name).join(' · ')}</span>
          </span>
        </motion.div>
      ))}
      {!over && (
        <div className="grid grid-cols-4 gap-1.5">
          {left.map((p) => (
            <motion.button
              key={p.id}
              layout
              type="button"
              aria-pressed={chosen.includes(p.id)}
              onClick={() => toggle(p.id)}
              className={`grid aspect-square min-w-0 place-items-center rounded-xl border p-1 text-center text-[11px] font-extrabold leading-tight [overflow-wrap:anywhere] ${chosen.includes(p.id) ? 'border-volt bg-volt text-night' : 'border-white/10 bg-white/[0.06]'}`}
            >
              {p.name}
            </motion.button>
          ))}
        </div>
      )}
      {message && !over && <p role="status" className="text-center text-sm font-bold text-gold">{message}</p>}
      {over ? (
        <ResultCard
          title={won ? t('¡Los cuatro grupos!') : t('Has hecho {n} de {total}', { n: solved.length, total: 4 })}
          good={won}
          stars={won ? (lives >= 3 ? 3 : 2) : solved.length ? 1 : 0}
          coins={solved.length * 25}
          share={`${t('Conexiones')}: ${solved.length}/4 · ${'❤️'.repeat(lives) || '💔'}`}
          again={again}
          againLabel={t('Tablero nuevo')}
        />
      ) : (
        <div className="flex gap-2">
          <Button variant="ghost" className="flex-1" disabled={!chosen.length} onClick={() => setChosen([])}>{t('Borrar')}</Button>
          <Button className="flex-1" disabled={chosen.length !== 4} onClick={check}>{t('Comprobar')}</Button>
        </div>
      )}
      <p className="text-center text-[11px] text-faint">{t('Elige cuatro que compartan club o país.')}</p>
    </div>
  );
}
