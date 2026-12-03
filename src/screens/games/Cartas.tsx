/* Cartas: elige el dato en el que tu jugador gana al del rival. */
import { motion } from 'framer-motion';
import { useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { PlayerCrest, PlayerPortrait } from '../../components/club';
import { Hud, ResultCard } from '../../components/gamekit';
import { Button } from '../../components/ui';
import { legendGoals, type GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { t } from '../../i18n';
import { castFrom, useBest, useRarity, useRewards, type useGamePlayers } from '../../lib/arcade';
import { shuffle, spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { celebrate, fail } from '../../lib/fx';
import { cpuStat, versus, type Stat } from '../../logic/modes';

export function Cartas({ go }: ScreenProps) {
  return (
    <GameShell title={t('Cartas')} kicker={t('Gana en el dato que elijas')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const ROUNDS = 8;
const STATS: Stat[] = ['goals', 'played', 'fame'];
const LABEL: Record<Stat, () => string> = { goals: () => t('Goles'), played: () => t('Partidos'), fame: () => t('Fama') };

interface Card {
  p: GamePlayer;
  stats: Record<Stat, number>;
}

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const rarity = useRarity(data.all);
  const deck = () => {
    const pool = castFrom(data).filter((p) => p.played > 0 || p.legend);
    return shuffle(pool).slice(0, ROUNDS * 2).map((p): Card => ({
      p,
      stats: { goals: p.legend ? legendGoals(p.legend) : p.goals, played: p.played, fame: Math.round((1 - (rarity.get(p.id) ?? 0.5)) * 99) },
    }));
  };
  const [cards, setCards] = useState(deck);
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<Stat>();
  const [score, setScore] = useState({ me: 0, cpu: 0 });
  const [, offerBest] = useBest('cartas');
  const { award } = useRewards();
  const art = useArt();

  if (cards.length < ROUNDS * 2) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const mine = cards[at];
  const rival = cards[ROUNDS + at];
  const average = Object.fromEntries(STATS.map((s) => [s, cards.reduce((a, c) => a + c.stats[s], 0) / cards.length])) as Record<Stat, number>;
  // Tú eliges en las rondas pares; el rival, en las impares
  const mineToPick = at % 2 === 0;
  const stat = picked;
  const shown = picked !== undefined;
  const result = shown && stat ? versus(mine.stats[stat], rival.stats[stat]) : undefined;
  const done = at === ROUNDS - 1 && shown;
  const over = done;
  const finalWon = score.me > score.cpu;

  const reveal = (choice: Stat) => {
    if (picked) return;
    setPicked(choice);
    const r = versus(mine.stats[choice], rival.stats[choice]);
    setScore((s) => ({ me: s.me + (r > 0 ? 1 : 0), cpu: s.cpu + (r < 0 ? 1 : 0) }));
    if (r > 0) celebrate('correct');
    else if (r < 0) fail();
    if (at === ROUNDS - 1) finish(score.me + (r > 0 ? 1 : 0), score.cpu + (r < 0 ? 1 : 0));
  };
  // Cuando elige el rival, su dato se ve al pulsar «Ver»
  const showRival = () => reveal(cpuStat(rival.stats, average));
  const finish = (me: number, cpu: number) => {
    offerBest(me);
    if (me > cpu) {
      award(70);
      celebrate('goal', true);
    } else award(me * 5);
  };
  const next = () => {
    setAt(at + 1);
    setPicked(undefined);
  };
  const again = () => {
    setCards(deck());
    setAt(0);
    setPicked(undefined);
    setScore({ me: 0, cpu: 0 });
  };

  const face = (card: Card, hidden: boolean, side: 'me' | 'cpu') => (
    <motion.div
      key={`${side}-${at}`}
      initial={{ rotateY: 90, opacity: 0 }}
      animate={{ rotateY: 0, opacity: 1 }}
      transition={spring}
      className={`card flex min-w-0 flex-col items-center gap-1 p-3 ${side === 'me' ? '!border-volt/50' : '!border-crimson/40'}`}
      style={{ backgroundImage: `linear-gradient(165deg, ${teamById(card.p.team).colors[0]}55, transparent 70%)` }}
    >
      <PlayerPortrait player={art(card.p)} size={88} bare />
      <span className="display w-full truncate text-center text-lg uppercase">{card.p.name}</span>
      <PlayerCrest player={card.p} size={22} />
      <ul className="mt-1 w-full space-y-1">
        {STATS.map((s) => {
          const win = result !== undefined && stat === s;
          const mineSide = side === 'me';
          const good = win && (mineSide ? result > 0 : result < 0);
          return (
            <li key={s}>
              <button
                type="button"
                disabled={!mineSide || !mineToPick || !!picked}
                onClick={() => reveal(s)}
                className={`flex w-full items-center justify-between rounded-xl border px-2.5 py-1.5 text-xs font-bold ${win ? (good ? 'border-volt bg-volt/20' : result === 0 ? 'border-gold bg-gold/15' : 'border-crimson/60 bg-crimson/15') : 'border-white/[0.1] bg-white/[0.04]'} ${mineSide && mineToPick && !picked ? 'enabled:hover:border-volt' : ''}`}
              >
                <span className="text-muted">{LABEL[s]()}</span>
                <b className="display text-xl">{hidden ? '?' : card.stats[s]}</b>
              </button>
            </li>
          );
        })}
      </ul>
    </motion.div>
  );

  return (
    <div className="space-y-3">
      <Hud items={[{ label: t('Tú'), value: score.me, tone: 'volt' }, { label: t('Ronda'), value: at + 1, of: ROUNDS, tone: 'muted' }, { label: t('Rival'), value: score.cpu, tone: 'crimson' }]} />
      <div className="grid grid-cols-2 gap-2">
        {face(mine, false, 'me')}
        {face(rival, !shown, 'cpu')}
      </div>
      <p role="status" className="text-center text-sm font-bold">
        {!shown && (mineToPick ? <span className="text-volt">{t('Elige el dato de tu carta.')}</span> : <span className="text-crimson">{t('Elige el rival: toca para verlo.')}</span>)}
        {shown && result === 0 && <span className="text-gold">{t('Empate')}</span>}
        {shown && result !== undefined && result > 0 && <span className="text-volt">{t('¡Ganas la ronda!')}</span>}
        {shown && result !== undefined && result < 0 && <span className="text-crimson">{t('Pierdes la ronda')}</span>}
      </p>
      {!mineToPick && !shown && <Button className="w-full" onClick={showRival}>{t('Ver su elección')}</Button>}
      {shown && !over && <Button className="w-full" onClick={next}>{t('Siguiente carta')}</Button>}
      {over && (
        <ResultCard
          title={finalWon ? t('¡Has ganado!') : score.me === score.cpu ? t('Tablas') : t('Gana el rival')}
          good={finalWon}
          stars={finalWon ? (score.me >= 6 ? 3 : 2) : score.me === score.cpu ? 1 : 0}
          coins={finalWon ? 70 : score.me * 5}
          share={`${t('Cartas')}: ${score.me}-${score.cpu}`}
          again={again}
        />
      )}
    </div>
  );
}
