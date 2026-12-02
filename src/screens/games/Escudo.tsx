/* Escudo borroso: el escudo se va aclarando con cada fallo; adivina el club. */
import { motion } from 'framer-motion';
import { useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { Flag, TeamCrest } from '../../components/club';
import { inputClass } from '../../components/Account';
import { Hud, ResultCard } from '../../components/gamekit';
import { LeagueLogo } from '../../components/LeagueCarousel';
import { Button } from '../../components/ui';
import { competitionByCode } from '../../data/competitions';
import { countryEs } from '../../data/countries';
import { groupOf, type GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { countryName } from '../../i18n/countries';
import { t } from '../../i18n';
import { fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { normalize, spring } from '../../lib/core';
import { celebrate, fail } from '../../lib/fx';

export function Escudo({ go }: ScreenProps) {
  return (
    <GameShell title={t('Escudo borroso')} kicker={t('Se aclara con cada fallo')} go={go} only="actual">
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const TRIES = 5;
/** De una mancha gris al escudo limpio */
const BLUR = ['grayscale(1) brightness(0.55) blur(12px)', 'blur(12px) saturate(0.45)', 'blur(7px) saturate(0.75)', 'blur(3px)', 'none'];

/** Clubes con plantilla de verdad y, de cada uno, de qué país es su gente más habitual. */
function clubs(players: GamePlayer[]) {
  const squads = new Map<string, GamePlayer[]>();
  for (const p of players) squads.set(p.team, [...(squads.get(p.team) ?? []), p]);
  return [...squads].filter(([, squad]) => squad.length >= 12).map(([id, squad]) => ({ id, league: groupOf(squad[0]) }));
}

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const options = clubs(data.all);
  const draw = () => {
    const picked = fresh(options.map((c) => ({ id: `club:${c.id}` })), 14);
    const id = picked[Math.floor(Math.random() * picked.length)]?.id.slice(5) ?? '';
    markSeen([`club:${id}`]);
    return id;
  };
  const [target, setTarget] = useState(draw);
  const [wrong, setWrong] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [streak, setStreak] = useState(0);
  const [won, setWon] = useState(false);
  const [, offerBest] = useBest('escudo');
  const { award } = useRewards();

  if (!target) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const info = options.find((c) => c.id === target);
  const squad = data.all.filter((p) => p.team === target);
  const over = won || wrong.length >= TRIES;
  const step = over ? BLUR.length - 1 : wrong.length;
  const found = query.length >= 2 ? options.filter((c) => normalize(teamById(c.id).name).includes(normalize(query)) && !wrong.includes(c.id)).slice(0, 5) : [];
  const nation = [...squad.reduce((m, p) => (p.nation ? m.set(p.nation, (m.get(p.nation) ?? 0) + 1) : m), new Map<string, number>())].sort((a, b) => b[1] - a[1])[0]?.[0];

  const guess = (id: string) => {
    setQuery('');
    if (over) return;
    if (id === target) {
      setWon(true);
      setStreak(streak + 1);
      offerBest(streak + 1);
      award(100 - wrong.length * 20);
      return celebrate('goal', true);
    }
    fail();
    const next = [...wrong, id];
    setWrong(next);
    if (next.length >= TRIES) setStreak(0);
  };
  const again = () => {
    setTarget(draw());
    setWrong([]);
    setWon(false);
  };

  return (
    <div className="space-y-3">
      <Hud items={[{ label: t('Intento'), value: Math.min(wrong.length + 1, TRIES), of: TRIES, tone: 'muted' }, { label: t('Racha'), value: streak, tone: 'gold' }]} />
      <div className="card relative grid place-items-center overflow-hidden py-8" style={{ backgroundImage: 'radial-gradient(60% 70% at 50% 40%, rgb(96 165 250 / 0.2), transparent)' }}>
        <motion.div key={step} initial={{ scale: 0.9, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} transition={spring} style={{ filter: BLUR[step], transition: 'filter 0.6s ease' }}>
          <TeamCrest team={target} size={190} />
        </motion.div>
        <div className="mt-4 flex min-h-8 items-center gap-2 text-xs font-bold">
          {step >= 2 && info && <span className="flex items-center gap-1 rounded-full bg-white/[0.08] px-2.5 py-1">{info.league !== 'leyendas' && <LeagueLogo competition={competitionByCode(info.league)} size={16} />}{info.league === 'leyendas' ? '' : competitionByCode(info.league).name}</span>}
          {step >= 3 && nation && <span className="flex items-center gap-1 rounded-full bg-white/[0.08] px-2.5 py-1"><Flag nation={countryEs(nation)} size={16} />{countryName(countryEs(nation))}</span>}
          {step >= 4 && !over && <span className="rounded-full bg-gold/20 px-2.5 py-1 text-gold">{t('Empieza por «{letter}»', { letter: teamById(target).name.charAt(0) })}</span>}
        </div>
      </div>
      {wrong.some(Boolean) && <p className="text-center text-xs text-crimson">{wrong.filter(Boolean).map((id) => teamById(id).name).join(' · ')}</p>}

      {over ? (
        <ResultCard
          title={teamById(target).name}
          good={won}
          stars={won ? Math.min(3, Math.max(1, TRIES - wrong.length - 1)) : 0}
          coins={won ? 100 - wrong.length * 20 : 0}
          share={`${t('Escudo borroso')}: ${won ? `${wrong.length + 1}/${TRIES}` : `X/${TRIES}`}`}
          again={again}
        />
      ) : (
        <>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Escribe un club…')} aria-label={t('Escribe un club…')} autoComplete="off" className={`${inputClass} w-full`} />
          <ul className="space-y-1">
            {found.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => guess(c.id)} className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.08] bg-surface p-2 text-left">
                  <TeamCrest team={c.id} size={34} />
                  <span className="display text-lg">{teamById(c.id).name}</span>
                </button>
              </li>
            ))}
          </ul>
          <Button variant="ghost" className="w-full" onClick={() => guess('')}>{t('Saltar y aclarar')}</Button>
        </>
      )}
    </div>
  );
}
