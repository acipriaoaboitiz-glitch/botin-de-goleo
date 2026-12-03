/* Buscaminas: toca a los que cumplen lo que se pide; el resto son minas. Cobra a tiempo. */
import { motion } from 'framer-motion';
import { Bomb, Check } from 'lucide-react';
import { useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { Flag, PlayerCrest, PlayerPortrait, TeamCrest } from '../../components/club';
import { Hud, ResultCard } from '../../components/gamekit';
import { Button } from '../../components/ui';
import { countryEs } from '../../data/countries';
import type { GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { countryName } from '../../i18n/countries';
import { rich, t } from '../../i18n';
import { shuffle, spring } from '../../lib/core';
import { castFrom, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { useArt } from '../../lib/fantasy';
import { celebrate, fail } from '../../lib/fx';
import { mineBoard, minePoints } from '../../logic/modes';

export function Buscaminas({ go }: ScreenProps) {
  return (
    <GameShell title={t('Buscaminas')} kicker={t('Cobra antes de pisar una mina')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const SIZE = 16;
const SAFE = 6;

type Rule = { kind: 'club'; team: string } | { kind: 'nation'; nation: string };
const matches = (p: GamePlayer, rule: Rule) => (rule.kind === 'club' ? p.team === rule.team : p.nation === rule.nation);

/** Un club o un país con al menos seis jugadores con cara, y diez más que no lo sean. */
function deal(pool: GamePlayer[]) {
  const rules: Rule[] = [];
  for (const key of ['team', 'nation'] as const) {
    const count = new Map<string, number>();
    for (const p of pool) if (p[key]) count.set(p[key]!, (count.get(p[key]!) ?? 0) + 1);
    for (const [id, n] of count) if (n >= SAFE + 2) rules.push(key === 'team' ? { kind: 'club', team: id } : { kind: 'nation', nation: id });
  }
  for (const rule of shuffle(rules).slice(0, 12)) {
    const tiles = mineBoard(pool.filter((p) => matches(p, rule)), pool.filter((p) => !matches(p, rule)), SAFE, SIZE);
    if (tiles) return { rule, tiles };
  }
  return undefined;
}

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const pool = castFrom(data);
  const [round, setRound] = useState(() => deal(pool));
  const [shown, setShown] = useState<number[]>([]);
  const [state, setState] = useState<'play' | 'boom' | 'cash'>('play');
  const [, offerBest] = useBest('buscaminas');
  const { award } = useRewards();
  const art = useArt();

  if (!round) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const found = shown.filter((i) => round.tiles[i].safe).length;
  const cleared = found === SAFE;
  const over = state !== 'play' || cleared;
  const points = state === 'boom' ? 0 : minePoints(found) + (cleared ? 50 : 0);

  const tap = (i: number) => {
    if (over || shown.includes(i)) return;
    setShown([...shown, i]);
    if (!round.tiles[i].safe) {
      setState('boom');
      return fail();
    }
    if (found + 1 === SAFE) {
      award(Math.round((minePoints(SAFE) + 50) / 2));
      offerBest(minePoints(SAFE) + 50);
      celebrate('goal', true);
    } else celebrate('correct');
  };
  const cash = () => {
    setState('cash');
    award(Math.round(points / 2));
    offerBest(points);
  };
  const again = () => {
    setRound(deal(pool));
    setShown([]);
    setState('play');
  };

  const rule = round.rule;
  return (
    <div className="space-y-3">
      <Hud items={[{ label: t('Aciertos'), value: found, of: SAFE, tone: 'volt' }, { label: t('Puntos'), value: points, tone: 'gold' }, { label: t('Siguiente'), value: over ? '—' : `+${10 * (found + 1)}`, tone: 'muted' }]} />
      <p className="card p-3 text-center text-sm">
        {rule.kind === 'club'
          ? rich('Toca a los que juegan en {team}:', { team: <b className="inline-flex items-center gap-1.5"><TeamCrest team={rule.team} size={26} />{teamById(rule.team).name}</b> })
          : rich('Toca a los que son de {country}:', { country: <b className="inline-flex items-center gap-1.5"><Flag nation={countryEs(rule.nation)} size={26} />{countryName(countryEs(rule.nation))}</b> })}
      </p>

      <div className="grid grid-cols-4 gap-1.5">
        {round.tiles.map(({ item, safe }, i) => {
          const open = shown.includes(i);
          const reveal = open || over;
          return (
            <motion.button
              key={item.id}
              type="button"
              disabled={over || open}
              onClick={() => tap(i)}
              whileTap={{ scale: 0.92 }}
              aria-label={item.name}
              animate={open && !safe ? { x: [0, -6, 6, -4, 4, 0] } : { x: 0 }}
              className={`card relative flex aspect-[3/4] min-w-0 flex-col items-center justify-between !rounded-2xl p-1 disabled:!cursor-default ${open ? (safe ? '!border-volt bg-volt/15' : '!border-crimson bg-crimson/20') : ''} ${reveal && !open ? 'opacity-55' : ''}`}
            >
              <PlayerPortrait player={art(item)} size={56} bare faceOnly={!reveal} />
              <span className="display w-full truncate text-center text-[11px] uppercase leading-tight">{item.name.split(' ').slice(-1)[0]}</span>
              {reveal && (
                <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring} className={`absolute right-0.5 top-0.5 grid size-5 place-items-center rounded-full ${safe ? 'bg-volt text-night' : 'bg-crimson text-white'}`}>
                  {safe ? <Check size={13} strokeWidth={3.5} /> : <Bomb size={12} />}
                </motion.span>
              )}
              {reveal && <span className="absolute left-0.5 top-0.5"><PlayerCrest player={item} size={16} /></span>}
            </motion.button>
          );
        })}
      </div>

      {over ? (
        <ResultCard
          title={cleared ? t('¡Tablero limpio!') : state === 'boom' ? t('¡Mina!') : t('Has cobrado')}
          good={state !== 'boom'}
          stars={cleared ? 3 : state === 'cash' && found >= 4 ? 2 : state === 'cash' ? 1 : 0}
          coins={Math.round(points / 2)}
          share={`${t('Buscaminas')}: ${state === 'boom' ? '💥' : `${found}/${SAFE}`} ${'🟩'.repeat(found)}${state === 'boom' ? '🟥' : ''}`}
          again={again}
          againLabel={t('Tablero nuevo')}
        />
      ) : (
        <Button className="w-full" disabled={!found} onClick={cash}>{found ? t('Cobrar {n} puntos', { n: points }) : t('Toca un jugador para empezar')}</Button>
      )}
    </div>
  );
}
