/* Mayor o menor: dos cartas cara a cara, por valor, goles o títulos. */
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { FutCard } from '../../components/FutCard';
import { ResultCard } from '../../components/gamekit';
import { Button, CountUp, ICON, Segmented } from '../../components/ui';
import { famous, groupOf, legendTitles, type GamePlayer } from '../../data/pools';
import { castFrom, fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { celebrate, fail } from '../../lib/fx';
import { spring } from '../../lib/core';
import { money, useArt } from '../../lib/fantasy';
import { m, rich, t } from '../../i18n';

type Metric = 'value' | 'goals' | 'career' | 'titles';

/** Qué se puede comparar en cada modo: solo cosas que significan lo mismo para los dos. */
const metricsOf = (mode: string): Metric[] =>
  mode === 'leyendas' ? ['career', 'titles'] : mode === 'esp.1' || mode === 'actual' ? ['value', 'goals'] : mode === 'todo' ? ['value', 'goals', 'career', 'titles'] : ['goals'];

const NAMES: Record<Metric, string> = { value: m('Valor'), goals: m('Goles'), career: m('Carrera'), titles: m('Títulos') };

const QUESTION: Record<Metric, string> = {
  value: m('¿{a} tiene más o menos valor que {b}?'),
  goals: m('¿{a} tiene más o menos goles que {b}?'),
  career: m('¿{a} marcó más o menos goles en su carrera que {b}?'),
  titles: m('¿{a} ganó más o menos grandes títulos que {b}?'),
};

const NOTE: Record<Metric, string> = {
  value: m('Valor dentro del juego, calculado por la app con su rendimiento: no es una tasación real.'),
  goals: m('Goles de liga de esta temporada. Fuera de LaLiga, a fecha del último repaso de plantillas.'),
  career: m('Goles en liga y con su selección en toda su carrera, según la Wikipedia.'),
  titles: m('Mundiales, Champions y Balones de Oro ganados como jugador, según la Wikipedia.'),
};

export function MayorMenor({ go }: ScreenProps) {
  return (
    <GameShell title={t('Mayor o menor')} kicker={t('Cara a cara')} go={go}>
      {(data) => <Pick data={data} />}
    </GameShell>
  );
}

function Pick({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  // Solo lo que tiene con quién comparar; se empieza por una al azar
  const metrics = metricsOf(data.mode).filter((id) => poolFor(data, id).length >= 2);
  const [chosen, setMetric] = useState<Metric | undefined>(() => metrics[Math.floor(Math.random() * metrics.length)]);
  const metric = chosen && metrics.includes(chosen) ? chosen : metrics[0] ?? 'goals';
  return (
    <>
      {metrics.length > 1 && (
        <Segmented<Metric> label={t('Qué se compara')} value={metric} onChange={setMetric} options={metrics.map((id) => ({ id, label: t(NAMES[id]) }))} />
      )}
      <Play key={metric} data={data} metric={metric} />
    </>
  );
}

const amount = (p: GamePlayer, metric: Metric) =>
  metric === 'value' ? p.value : metric === 'titles' ? legendTitles(p.legend!) : p.goals;

/** Las cartas que entran en juego para cada cosa que se compara. */
function poolFor(data: ReturnType<typeof useGamePlayers>, metric: Metric): GamePlayer[] {
  if (metric === 'career' || metric === 'titles') return data.all.filter((p) => p.legend);
  const played = castFrom(data).filter((p) => !p.legend && p.played > 0 && (metric !== 'value' || groupOf(p) === 'esp.1'));
  if (metric === 'value') return famous(played, 500);
  // Con goles, que no sean casi todos cero
  return [...played].sort((a, b) => b.goals - a.goals || b.value - a.value).slice(0, 260);
}

function draw(pool: GamePlayer[], used: Set<string>): GamePlayer {
  const free = fresh(pool.filter((p) => !used.has(p.id)), 30);
  const from = free.length ? free : pool.filter((p) => p.id !== [...used].at(-1));
  return from[Math.floor(Math.random() * from.length)];
}

function Play({ data, metric }: { data: ReturnType<typeof useGamePlayers>; metric: Metric }) {
  const [pool] = useState(() => poolFor(data, metric));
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
  useEffect(() => markSeen([left?.id, right?.id]), [left?.id, right?.id]);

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

  if (!left || !right) return <p className="card mt-3 p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores con foto.')}</p>;

  const show = (p: GamePlayer) => (metric === 'value' ? money(p.value) : String(amount(p, metric)));
  const answer = (higher: boolean) => {
    const diff = amount(right, metric) - amount(left, metric);
    // Un empate vale para cualquiera de las dos
    if (diff === 0 || diff > 0 === higher) {
      setState('right');
      setStreak(streak + 1);
      offerBest(streak + 1);
      award(10);
      celebrate('correct', (streak + 1) % 5 === 0);
    } else {
      fail();
      setState('wrong');
    }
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
      <p className="text-center text-sm font-bold text-muted">{t('Racha')}: <span className="display text-2xl text-gold"><CountUp value={streak} /></span></p>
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
        <ResultCard
          title={t('Fallo')}
          good={false}
          stars={streak >= 10 ? 3 : streak >= 5 ? 2 : streak ? 1 : 0}
          coins={streak * 10}
          share={`${t('Mayor o menor')}: ${t('racha {n}', { n: streak })}`}
          again={restart}
        >
          <p className="text-sm text-muted">{t('Encadenaste {n}.', { n: streak })}</p>
        </ResultCard>
      ) : (
        <>
          <p className="text-center text-sm">
            {rich(QUESTION[metric], { a: <b>{right.name}</b>, b: <b>{left.name}</b> })}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Button disabled={state !== 'ask'} onClick={() => answer(true)}><ArrowUp {...ICON} size={18} /> {t('Más')}</Button>
            <Button variant="ghost" disabled={state !== 'ask'} onClick={() => answer(false)}><ArrowDown {...ICON} size={18} /> {t('Menos')}</Button>
          </div>
        </>
      )}
      <p className="text-center text-[11px] text-faint">{t(NOTE[metric])}</p>
    </div>
  );
}
