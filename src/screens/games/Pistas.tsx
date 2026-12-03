/* Pista a pista: adivina al jugador secreto por los rasgos que coinciden con cada intento. */
import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp, Star } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PlayerSearch } from '../../components/arcade';
import { Flag, PlayerPortrait, TeamCrest } from '../../components/club';
import { Hud, ResultCard } from '../../components/gamekit';
import { LeagueLogo } from '../../components/LeagueCarousel';
import { Button } from '../../components/ui';
import { competitionByCode } from '../../data/competitions';
import { countryEs } from '../../data/countries';
import { groupOf, legendGoals, type GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { countryName } from '../../i18n/countries';
import { t } from '../../i18n';
import { castFrom, fresh, markSeen, useBest, useRarity, useRewards, type useGamePlayers } from '../../lib/arcade';
import { spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { celebrate, fail } from '../../lib/fx';
import { hints, solved, type Hint, type Traits } from '../../logic/modes';
import { specialOf } from '../../logic/special';

export function Pistas({ go }: ScreenProps) {
  return (
    <GameShell title={t('Pista a pista')} kicker={t('Adivina por sus rasgos')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const TRIES = 8;

const traitsOf = (p: GamePlayer): Traits => ({
  league: groupOf(p),
  team: p.team,
  nation: p.nation,
  position: p.position,
  number: p.legend ? null : p.number,
  goals: p.legend ? legendGoals(p.legend) : p.goals,
});

const COLUMNS: (keyof Traits)[] = ['league', 'team', 'nation', 'position', 'number', 'goals'];
const NAMES: Record<keyof Traits, () => string> = {
  league: () => t('Liga'), team: () => t('Club'), nation: () => t('País'), position: () => t('Puesto'), number: () => t('Dorsal'), goals: () => t('Goles'),
};

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const pool = castFrom(data).filter((p) => p.nation);
  const rarity = useRarity(data.all);
  const draw = () => {
    const known = pool.filter((p) => (rarity.get(p.id) ?? 1) < 0.4);
    const p = fresh(known.length >= 20 ? known : pool, 20)[0];
    if (p) markSeen([p.id]);
    return p;
  };
  const [target, setTarget] = useState(draw);
  const [guesses, setGuesses] = useState<GamePlayer[]>([]);
  const [best, offerBest] = useBest('pistas');
  const { award } = useRewards();
  const art = useArt();

  if (!target) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const goal = traitsOf(target);
  const rows = guesses.map((g) => ({ g, marks: hints(traitsOf(g), goal) }));
  const won = rows.some((r) => solved(r.marks) || r.g.id === target.id);
  const over = won || guesses.length >= TRIES;

  const guess = (p: GamePlayer) => {
    if (over || guesses.some((g) => g.id === p.id)) return;
    const next = [...guesses, p];
    setGuesses(next);
    if (p.id === target.id) {
      award(Math.max(20, 130 - (next.length - 1) * 15));
      offerBest(TRIES + 1 - next.length);
      celebrate('goal', true);
    } else fail();
  };
  const again = () => {
    setTarget(draw());
    setGuesses([]);
  };

  const cell = (g: GamePlayer, key: keyof Traits, mark: Hint): ReactNode => {
    const tr = traitsOf(g);
    const arrow = mark === 'up' ? <ArrowUp size={14} strokeWidth={3} /> : mark === 'down' ? <ArrowDown size={14} strokeWidth={3} /> : null;
    const value =
      key === 'league' ? (tr.league === 'leyendas' ? <Star size={18} className="fill-current text-gold" /> : <LeagueLogo competition={competitionByCode(tr.league)} size={22} />)
      : key === 'team' ? (specialOf(g) ? <b className="line-clamp-2 px-0.5 text-[9px] leading-tight">{teamById(tr.team).name}</b> : <TeamCrest team={tr.team} size={26} />)
      : key === 'nation' ? (tr.nation ? <Flag nation={countryEs(tr.nation)} size={26} /> : '–')
      : key === 'position' ? <b className="text-xs">{t(tr.position)}</b>
      : <b className="display text-lg">{tr[key] ?? '–'}</b>;
    return (
      <motion.span
        key={key}
        initial={{ rotateX: 90, opacity: 0 }}
        animate={{ rotateX: 0, opacity: 1 }}
        transition={{ ...spring, delay: COLUMNS.indexOf(key) * 0.12 }}
        className={`flex h-12 flex-col items-center justify-center rounded-xl border text-center ${mark === 'hit' ? 'border-volt bg-volt/25' : arrow ? 'border-gold/70 bg-gold/15' : 'border-white/[0.08] bg-white/[0.04]'}`}
      >
        {value}
        {arrow && <span className="-mt-0.5 text-gold">{arrow}</span>}
      </motion.span>
    );
  };

  return (
    <div className="space-y-3">
      <Hud items={[{ label: t('Intento'), value: Math.min(guesses.length + (over ? 0 : 1), TRIES), of: TRIES, tone: 'muted' }, { label: t('Mejor'), value: best ? `${TRIES + 1 - best}` : '–' }]} />
      <div className="grid grid-cols-6 gap-1.5 px-1">
        {COLUMNS.map((c) => <span key={c} className="truncate text-center text-[10px] font-extrabold uppercase tracking-wide text-muted">{NAMES[c]()}</span>)}
      </div>
      <ul className="space-y-2">
        {rows.map(({ g, marks }) => (
          <li key={g.id} className="space-y-1">
            <p className="flex items-center gap-2 px-1 text-xs font-bold text-muted">
              <PlayerPortrait player={art(g)} size={26} bare />
              <span className="truncate">{g.name}</span>
            </p>
            <div className="grid grid-cols-6 gap-1.5">{COLUMNS.map((c) => cell(g, c, marks[c]))}</div>
          </li>
        ))}
        {!over && Array.from({ length: Math.min(3, TRIES - guesses.length) }, (_, i) => (
          <li key={`empty-${i}`} className={`grid grid-cols-6 gap-1.5 ${i ? 'opacity-45' : ''}`}>
            {COLUMNS.map((c) => <span key={c} className="slot h-12 rounded-xl" />)}
          </li>
        ))}
      </ul>

      {over ? (
        <ResultCard
          title={won ? t('¡Es {name}!', { name: target.name }) : t('Era {name}', { name: target.name })}
          good={won}
          stars={won ? (guesses.length <= 3 ? 3 : guesses.length <= 5 ? 2 : 1) : 0}
          coins={won ? Math.max(20, 130 - (guesses.length - 1) * 15) : 0}
          share={`${t('Pista a pista')}: ${won ? guesses.length : 'X'}/${TRIES}\n${rows.map((r) => COLUMNS.map((c) => (r.marks[c] === 'hit' ? '🟩' : r.marks[c] === 'miss' ? '⬛' : '🟨')).join('')).join('\n')}`}
          again={again}
        >
          <span className="mx-auto mt-2 block w-fit"><PlayerPortrait player={art(target)} size={92} /></span>
          <p className="mt-1 text-xs text-muted">{teamById(target.team).name}{target.nation ? ` · ${countryName(countryEs(target.nation))}` : ''}</p>
        </ResultCard>
      ) : (
        <PlayerSearch players={pool} onPick={guess} />
      )}
      {!over && <Button variant="ghost" className="w-full" onClick={again}>{t('Otro jugador')}</Button>}
    </div>
  );
}
