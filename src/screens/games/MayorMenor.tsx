/* Mayor o menor: dos cartas cara a cara, por valor de mercado o por goles. */
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { FutCard } from '../../components/FutCard';
import { Button, CountUp, ICON, Segmented } from '../../components/ui';
import { useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { spring } from '../../lib/core';
import { money, useArt, type FPlayer } from '../../lib/fantasy';

type Metric = 'value' | 'goals';

export function MayorMenor({ go }: ScreenProps) {
  const [metric, setMetric] = useState<Metric>('value');
  return (
    <GameShell title="Mayor o menor" kicker="Cara a cara" go={go}>
      {(data) => (
        <>
          <Segmented<Metric> label="Qué se compara" value={metric} onChange={setMetric} options={[{ id: 'value', label: 'Valor de mercado' }, { id: 'goals', label: 'Goles' }]} />
          <Play key={metric} data={data} metric={metric} />
        </>
      )}
    </GameShell>
  );
}

function draw(pool: FPlayer[], used: Set<string>): FPlayer {
  const free = pool.filter((p) => !used.has(p.id));
  const from = free.length ? free : pool;
  return from[Math.floor(Math.random() * from.length)];
}

function Play({ data, metric }: { data: ReturnType<typeof useGamePlayers>; metric: Metric }) {
  const played = data.faces.filter((p) => p.played > 0);
  // Con goles, que no sean casi todos cero
  const pool = metric === 'goals'
    ? [...played].sort((a, b) => b.goals - a.goals || b.value - a.value).slice(0, 90)
    : [...played].sort((a, b) => b.value - a.value).slice(0, 220);
  const [pair, setPair] = useState(() => {
    const first = draw(pool, new Set());
    return [first, draw(pool, new Set([first?.id]))];
  });
  const [used, setUsed] = useState(() => new Set(pair.map((p) => p?.id)));
  const [streak, setStreak] = useState(0);
  const [state, setState] = useState<'ask' | 'right' | 'wrong'>('ask');
  const [, offerBest] = useBest('mayor');
  const { award } = useRewards();
  const art = useArt();
  const [left, right] = pair;

  useEffect(() => {
    if (state !== 'right') return;
    const timer = setTimeout(() => {
      const next = draw(pool, used);
      setPair([right, next]);
      setUsed(new Set([...used, next.id]));
      setState('ask');
    }, 1300);
    return () => clearTimeout(timer);
  }, [state]);

  if (!left || !right) return <p className="card mt-3 p-5 text-center text-sm text-muted">Todavía no hay suficientes jugadores con foto.</p>;

  const show = (p: FPlayer) => (metric === 'value' ? money(p.value) : String(p.goals));
  const answer = (higher: boolean) => {
    const diff = right[metric] - left[metric];
    // Un empate vale para cualquiera de las dos
    if (diff === 0 || diff > 0 === higher) {
      setState('right');
      setStreak(streak + 1);
      offerBest(streak + 1);
      award(10);
    } else setState('wrong');
  };
  const restart = () => {
    const first = draw(pool, new Set());
    const second = draw(pool, new Set([first.id]));
    setPair([first, second]);
    setUsed(new Set([first.id, second.id]));
    setStreak(0);
    setState('ask');
  };
  const tone = state === 'right' ? 'text-volt' : state === 'wrong' ? 'text-crimson' : 'text-faint';

  return (
    <div className="mt-4 space-y-4">
      <p className="text-center text-sm font-bold text-muted">Racha: <span className="display text-2xl text-gold"><CountUp value={streak} /></span></p>
      <div className="flex items-start justify-center gap-3">
        {pair.map((p, i) => {
          const hidden = i === 1 && state === 'ask';
          return (
            <motion.div key={p.id} layout initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={spring} className="flex flex-col items-center gap-2">
              <FutCard player={art(p)} width={150} nation={p.nation} highlight={i === 0} />
              <p className={`display text-4xl ${i === 1 ? tone : 'text-gold'}`}>{hidden ? '?' : show(p)}</p>
            </motion.div>
          );
        })}
      </div>
      {state === 'wrong' ? (
        <div className="card p-4 text-center">
          <p className="display text-3xl uppercase text-crimson">Fallo</p>
          <p className="text-sm text-muted">Encadenaste {streak}.</p>
          <Button className="mt-3 w-full" onClick={restart}>Jugar otra vez</Button>
        </div>
      ) : (
        <>
          <p className="text-center text-sm">¿<b>{right.name}</b> tiene {metric === 'value' ? 'más o menos valor' : 'más o menos goles'} que <b>{left.name}</b>?</p>
          <div className="grid grid-cols-2 gap-3">
            <Button disabled={state !== 'ask'} onClick={() => answer(true)}><ArrowUp {...ICON} size={18} /> Más</Button>
            <Button variant="ghost" disabled={state !== 'ask'} onClick={() => answer(false)}><ArrowDown {...ICON} size={18} /> Menos</Button>
          </div>
        </>
      )}
      <p className="text-center text-[11px] text-faint">
        {metric === 'value' ? 'Valor dentro del juego, calculado por la app con su rendimiento: no es una tasación real.' : 'Goles de esta temporada en La Liga.'}
      </p>
    </div>
  );
}
