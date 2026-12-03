/* El menos famoso: cumple lo que se pide con el jugador que menos gente diría. */
import { motion } from 'framer-motion';
import { useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PlayerSearch } from '../../components/arcade';
import { Flag, PlayerPortrait, TeamCrest } from '../../components/club';
import { Hud, ResultCard } from '../../components/gamekit';
import { Button } from '../../components/ui';
import { countryEs } from '../../data/countries';
import type { GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { countryName } from '../../i18n/countries';
import { rich, t } from '../../i18n';
import { useBest, useRarity, useRewards, type useGamePlayers } from '../../lib/arcade';
import { shuffle, spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { celebrate, fail } from '../../lib/fx';
import { rarityPoints } from '../../logic/modes';

export function MenosFamoso({ go }: ScreenProps) {
  return (
    <GameShell title={t('El menos famoso')} kicker={t('Cuanto más raro, más puntos')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const ROUNDS = 5;

type Rule = { kind: 'club'; team: string } | { kind: 'nation'; nation: string; position: string };
// Una leyenda vale para cualquiera de sus clubes
const valid = (p: GamePlayer, rule: Rule) => (rule.kind === 'club' ? (p.clubs ?? [p.team]).includes(rule.team) : p.nation === rule.nation && p.position === rule.position);

/** Peticiones con respuestas de sobra: un club, o un puesto de un país. Con pocos jugadores se piden menos. */
function rules(pool: GamePlayer[]): Rule[] {
  const clubs = new Map<string, number>();
  const nations = new Map<string, number>();
  for (const p of pool) {
    for (const club of p.clubs ?? [p.team]) clubs.set(club, (clubs.get(club) ?? 0) + 1);
    if (p.nation) {
      const key = `${p.nation}|${p.position}`;
      nations.set(key, (nations.get(key) ?? 0) + 1);
    }
  }
  for (const [byClub, byNation] of [[14, 12], [10, 8], [7, 5]]) {
    const found = shuffle([
      ...[...clubs].filter(([, n]) => n >= byClub).map(([team]): Rule => ({ kind: 'club', team })),
      ...[...nations].filter(([, n]) => n >= byNation).map(([key]): Rule => ({ kind: 'nation', nation: key.split('|')[0], position: key.split('|')[1] })),
    ]);
    if (found.length >= ROUNDS) return found.slice(0, ROUNDS);
  }
  return [];
}

const POSITION = { POR: 'Porteros', DEF: 'Defensas', MED: 'Centrocampistas', DEL: 'Delanteros' } as const;

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const rarity = useRarity(data.all);
  const [list, setList] = useState(() => rules(data.all));
  const [at, setAt] = useState(0);
  const [results, setResults] = useState<{ player?: GamePlayer; points: number; best?: GamePlayer }[]>([]);
  const [, offerBest] = useBest('menos-famoso');
  const { award } = useRewards();
  const art = useArt();

  if (list.length < ROUNDS) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const rule = list[at];
  const answered = results.length > at;
  const done = results.length === ROUNDS;
  const total = results.reduce((a, r) => a + r.points, 0);
  const options = data.all.filter((p) => valid(p, rule));
  const rarest = [...options].sort((a, b) => (rarity.get(b.id) ?? 0) - (rarity.get(a.id) ?? 0))[0];

  const pick = (p: GamePlayer) => {
    if (answered) return;
    const ok = valid(p, rule);
    const points = ok ? rarityPoints(rarity.get(p.id) ?? 0) : 0;
    setResults([...results, { player: p, points, best: rarest }]);
    if (!ok || points < 15) fail();
    else celebrate(points >= 60 ? 'goal' : 'correct', points >= 60);
    if (results.length + 1 === ROUNDS) {
      const sum = total + points;
      award(Math.round(sum / 4));
      offerBest(sum);
    }
  };
  const again = () => {
    setList(rules(data.all));
    setAt(0);
    setResults([]);
  };

  const last = results[at];
  const prompt = rule.kind === 'club'
    ? rich('Un jugador del {team}', { team: <b className="inline-flex items-center gap-1.5"><TeamCrest team={rule.team} size={26} />{teamById(rule.team).name}</b> })
    : rich('{position} de {country}', { position: <b>{t(POSITION[rule.position as keyof typeof POSITION])}</b>, country: <b className="inline-flex items-center gap-1.5"><Flag nation={countryEs(rule.nation)} size={26} />{countryName(countryEs(rule.nation))}</b> });

  return (
    <div className="space-y-3">
      <Hud items={[{ label: t('Ronda'), value: Math.min(at + 1, ROUNDS), of: ROUNDS, tone: 'muted' }, { label: t('Puntos'), value: total, of: ROUNDS * 100, tone: 'gold' }]} />
      <motion.div key={at} initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={spring} className="card relative grid justify-items-center gap-3 !p-5 text-center">
        {/* Lo que se pide, a lo grande */}
        <motion.span initial={{ scale: 2.2, rotate: -25, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ ...spring, delay: 0.15 }} className="relative block drop-shadow-[0_0_30px_color-mix(in_srgb,var(--tint)_80%,transparent)]">
          {rule.kind === 'club' ? <TeamCrest team={rule.team} size={112} /> : <Flag nation={countryEs(rule.nation)} size={130} />}
        </motion.span>
        <p className="relative text-lg">{prompt}</p>
      </motion.div>

      {!answered && <PlayerSearch players={data.all} onPick={pick} hideClub placeholder={t('Escribe un jugador…')} />}

      {last && (
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className={`card flex items-center gap-3 p-3 ${last.points ? '!border-volt/50' : '!border-crimson/50'}`}>
          {last.player && <PlayerPortrait player={art(last.player)} size={56} />}
          <span className="min-w-0 flex-1">
            <span className="display block truncate text-xl">{last.player?.name}</span>
            <span className="block text-[11px] text-muted">
              {last.points >= 60 ? t('Muy raro: lo diría poca gente.') : last.points >= 15 ? t('Bastante raro.') : last.points ? t('Lo dice casi todo el mundo.') : t('No cumple lo que se pedía.')}
              {last.best && last.player?.id !== last.best.id && ` ${t('El más raro era {name}.', { name: last.best.name })}`}
            </span>
          </span>
          <b className={`display text-4xl ${last.points >= 60 ? 'text-gold' : last.points ? 'text-volt' : 'text-crimson'}`}>+{last.points}</b>
        </motion.div>
      )}

      {answered && !done && <Button className="w-full" onClick={() => setAt(at + 1)}>{t('Siguiente ronda')}</Button>}
      {done && (
        <ResultCard
          title={t('{n} puntos', { n: total })}
          good={total >= 200}
          stars={total >= 350 ? 3 : total >= 200 ? 2 : total >= 80 ? 1 : 0}
          coins={Math.round(total / 4)}
          share={`${t('El menos famoso')}: ${total}/${ROUNDS * 100}`}
          again={again}
        />
      )}
    </div>
  );
}
