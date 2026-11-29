import { motion } from 'framer-motion';
import { Check, Trophy } from 'lucide-react';
import { useState } from 'react';
import type { Route } from '../../App';
import { Flag, TeamCrest } from '../../components/club';
import { Button, ICON, Item, PageHeader, Segmented, Stagger } from '../../components/ui';
import { TEAMS } from '../../data/teams';
import { SQUADS } from '../../data/worldcups';
import { shuffle, spring } from '../../lib/core';
import { useStored } from '../../lib/storage';

interface Contender {
  id: string;
  name: string;
  /** País, si es una selección; los clubes usan su escudo */
  nation?: string;
}

type Source = 'clubes' | 'leyendas';

const ROUNDS = ['Octavos', 'Cuartos', 'Semifinales', 'Final'];

const draw = (source: Source): Contender[] =>
  shuffle<Contender>(
    source === 'clubes'
      ? TEAMS.map((t) => ({ id: t.id, name: t.name }))
      : SQUADS.map((s) => ({ id: s.id, name: `${s.nation} ${s.year}`, nation: s.nation })),
  ).slice(0, 16);

const Badge = ({ team, size }: { team: Contender; size: number }) =>
  team.nation ? <Flag nation={team.nation} size={size * 1.25} /> : <TeamCrest team={team.id} size={size} />;

export function Copa({ go }: { go: (r: Route) => void }) {
  const [source, setSource] = useState<Source>('clubes');
  /** rounds[0] son los 16; cada ronda siguiente, los ganadores elegidos */
  const [rounds, setRounds] = useState<(Contender | undefined)[][]>(() => [draw('clubes')]);
  const [, setLastChampion] = useStored<string>('last-champion', '');

  const level = rounds.length - 1;
  const field = rounds[level] as Contender[];
  const champion = field.length === 1 ? field[0] : undefined;
  const [winners, setWinners] = useState<(Contender | undefined)[]>([]);
  const pairs = champion ? [] : Array.from({ length: field.length / 2 }, (_, i) => [field[i * 2], field[i * 2 + 1]]);
  const decided = winners.filter(Boolean).length;

  const choose = (pair: number, team: Contender) =>
    setWinners((w) => {
      const next = [...w];
      next[pair] = team;
      return next;
    });

  const advance = () => {
    const next = pairs.map((_, i) => winners[i]!);
    setRounds((r) => [...r, next]);
    setWinners([]);
    if (next.length === 1) setLastChampion(next[0].name);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const restart = (next: Source) => {
    setSource(next);
    setRounds([draw(next)]);
    setWinners([]);
  };

  return (
    <>
      <PageHeader title="Camino a la Copa" kicker={champion ? 'Campeón' : ROUNDS[level]} onBack={() => go('juegos')} />

      {level === 0 && decided === 0 && (
        <div className="mb-4">
          <Segmented<Source>
            label="Participantes"
            value={source}
            onChange={restart}
            options={[{ id: 'clubes', label: 'Clubes de La Liga' }, { id: 'leyendas', label: 'Selecciones históricas' }]}
          />
        </div>
      )}

      {champion ? (
        <div className="mx-auto max-w-md space-y-3 text-center">
          <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="card flex flex-col items-center p-8">
            <Trophy {...ICON} size={64} className="text-gold" />
            <div className="mt-4"><Badge team={champion} size={80} /></div>
            <p className="display mt-3 text-5xl uppercase text-gold">{champion.name}</p>
            <p className="text-sm text-muted">Tu campeón</p>
          </motion.div>
          <ol className="card space-y-1 p-4 text-left text-sm">
            {rounds.slice(0, -1).map((teams, i) => {
              const at = teams.findIndex((t) => t?.id === champion.id);
              return (
                <li key={ROUNDS[i]} className="flex justify-between gap-3">
                  <span className="text-muted">{ROUNDS[i]}</span>
                  <span className="font-bold">venció a {teams[at ^ 1]?.name}</span>
                </li>
              );
            })}
          </ol>
          <Button className="w-full" onClick={() => restart(source)}>Nuevo sorteo</Button>
        </div>
      ) : (
        <>
          <Stagger key={level} className="grid gap-3 md:grid-cols-2">
            {pairs.map((pair, i) => (
              <Item key={`${pair[0].id}-${pair[1].id}`} className="card grid grid-cols-2 gap-2 p-2">
                {pair.map((team) => {
                  const on = winners[i]?.id === team.id;
                  return (
                    <motion.button
                      key={team.id}
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      transition={spring}
                      aria-pressed={on}
                      onClick={() => choose(i, team)}
                      className={`shine relative flex flex-col items-center gap-2 rounded-2xl border p-3 ${
                        on ? 'border-volt bg-volt/10' : winners[i] ? 'border-transparent opacity-40' : 'border-white/[0.08] bg-white/[0.03]'
                      }`}
                    >
                      {on && <Check {...ICON} size={18} className="absolute right-2 top-2 text-volt" />}
                      <Badge team={team} size={44} />
                      <span className="w-full truncate text-xs font-bold">{team.name}</span>
                    </motion.button>
                  );
                })}
              </Item>
            ))}
          </Stagger>
          <Button className="mt-4 w-full" disabled={decided < pairs.length} onClick={advance}>
            {decided < pairs.length ? `Te faltan ${pairs.length - decided} cruces` : field.length === 2 ? 'Coronar campeón' : 'Siguiente ronda'}
          </Button>
        </>
      )}
    </>
  );
}
