/* La porra como una retransmisión: el partido que cierra antes y el muro de plenos. */
import { motion } from 'framer-motion';
import { Clock, Lock } from 'lucide-react';
import type { Fixture } from '../data/fixtures';
import { matchKey } from '../data/live/espn';
import { teamById } from '../data/teams';
import { spring } from '../lib/core';
import { closed, closesAt, formatWhen, scoreOf, type PorraRound, type Prediction } from '../lib/porra';
import { pointsFor } from '../logic/game';
import { exactFeed } from '../logic/play';
import { countdown } from '../lib/fantasy';
import { rich, t } from '../i18n';
import { TeamCrest } from './club';
import { ICON } from './ui';

/** El próximo partido que cierra, en grande, con la cuenta atrás. */
export function PorraHero({ matches, mine, now }: { matches: Fixture[]; mine: Prediction[]; now: number }) {
  const next = matches.filter((f) => !closed(f, now)).sort((a, b) => closesAt(a) - closesAt(b))[0];
  if (!next) return null;
  const left = closesAt(next) - now;
  const urgent = left < 3_600_000;
  const pick = mine.find((p) => p.match === matchKey(next));
  const home = teamById(next.home);
  const away = teamById(next.away);
  const jump = () => document.getElementById(`porra-${next.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  return (
    <motion.button
      type="button"
      onClick={jump}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={spring}
      whileTap={{ scale: 0.98 }}
      className="card relative mt-3 block w-full overflow-hidden p-4 text-center"
      style={{ backgroundImage: `linear-gradient(105deg, ${home.colors[0]}66, transparent 42%, transparent 58%, ${away.colors[0]}66)` }}
    >
      <span className={`mx-auto flex w-fit items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-widest ${urgent ? 'bg-gold text-night' : 'bg-black/50 text-muted'}`}>
        <Clock {...ICON} size={13} /> {t('Siguiente cierre')}
      </span>
      <span className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        {[home, null, away].map((team, i) =>
          team ? (
            <span key={team.id} className="flex min-w-0 flex-col items-center gap-1">
              <TeamCrest team={team.id} size={64} />
              <span className="display w-full truncate text-lg uppercase">{team.name}</span>
            </span>
          ) : (
            <span key={i} className="flex flex-col items-center">
              <b className={`display text-3xl tabular-nums pc:text-4xl ${urgent ? 'text-gold' : 'text-ink'}`}>{countdown(left)}</b>
              <span className="text-[10px] font-bold text-muted">{formatWhen(next)}</span>
            </span>
          ),
        )}
      </span>
      <span className="mt-2 block text-xs font-extrabold">
        {pick ? <span className="text-volt">{t('Tu pronóstico')}: <b className="display text-xl">{pick.home}-{pick.away}</b></span> : <span className="text-gold">{t('Sin pronosticar: toca para ponerlo')}</span>}
      </span>
    </motion.button>
  );
}

/** Los plenos de la jornada en tu liga, contados como avisos del sistema. */
export function PlenoWall({ matches, data, names }: { matches: Fixture[]; data: PorraRound; names: Map<string, string> }) {
  const finished = matches.filter((f) => !!f.score);
  const feed = exactFeed(
    finished.map((f) => ({ key: matchKey(f), score: f.score! })),
    data.predictions,
  );
  return (
    <section className="card mt-3 p-3">
      <h3 className="text-[11px] font-extrabold uppercase tracking-widest text-muted">{t('Muro de plenos')}</h3>
      {!feed.length && <p className="mt-1 text-xs text-muted">{t('Cuando alguien clave un resultado, saldrá aquí.')}</p>}
      <ul className="mt-1.5 space-y-1.5">
        {feed.slice(0, 8).map((x) => {
          const match = finished.find((f) => matchKey(f) === x.match)!;
          return (
            <li key={`${x.user}-${x.match}`} className="rounded-xl bg-gold/10 px-3 py-1.5 text-xs">
              🔥{' '}
              {rich('{who} ha clavado el {score} del {match} (+{points} pts)', {
                who: <b className="text-gold">{names.get(x.user) ?? '?'}</b>,
                score: <b className="display text-base">{x.home}-{x.away}</b>,
                match: <b>{teamById(match.home).name} - {teamById(match.away).name}</b>,
                points: <b>{x.points}</b>,
              })}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Con el partido cerrado: lo que puso cada uno, de más puntos a menos. */
export function CompareTable({ fixture, data, rows }: { fixture: Fixture; data: PorraRound | undefined; rows: { id: string; name: string; me?: boolean }[] }) {
  const key = matchKey(fixture);
  const score = fixture.score ?? fixture.live?.score;
  const list = rows
    .map((r) => {
      const pick = data?.predictions.find((p) => p.user === r.id && p.match === key);
      return { ...r, pick, points: pick && score ? pointsFor(scoreOf(pick), score, pick.joker) : 0 };
    })
    .sort((a, b) => b.points - a.points || Number(!!b.pick) - Number(!!a.pick));
  return (
    <table className="w-full text-xs">
      <caption className="sr-only">{t('Pronósticos de la liga')}</caption>
      <tbody>
        {list.map((r) => (
          <tr key={r.id} className={`border-t border-white/[0.06] ${r.me ? 'text-volt' : ''}`}>
            <td className="max-w-0 truncate py-1 font-bold">{r.name}</td>
            <td className="display w-14 text-center text-base">
              {r.pick ? `${r.pick.home}-${r.pick.away}` : <Lock size={11} className="mx-auto text-faint" aria-label={t('No pronosticaste')} />}
              {r.pick?.joker && <span className="ml-0.5 text-gold">★</span>}
            </td>
            <td className="display w-12 text-right text-base">{score ? `+${r.points}` : ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
