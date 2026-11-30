/* Quesito: adivina el club por las nacionalidades de su plantilla. */
import { motion } from 'framer-motion';
import { useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { Flag, TeamCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { Button } from '../../components/ui';
import { inputClass } from '../../components/Account';
import { countryEs } from '../../data/countries';
import type { GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { normalize, spring } from '../../lib/core';
import { celebrate, fail } from '../../lib/fx';
import { slices, visible } from '../../logic/arena';
import { countryName } from '../../i18n/countries';
import { t } from '../../i18n';

export function Quesito({ go }: ScreenProps) {
  return (
    <GameShell title={t('Quesito')} kicker={t('¿Qué plantilla es?')} go={go} only="actual">
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const TRIES = 3;
const COLORS = ['#00f58c', '#f5b73b', '#38bdf8', '#c084fc', '#ff5c74', '#34d399', '#fb923c', '#60a5fa', '#f472b6', '#a3e635', '#94a3b8', '#e2e8f0'];

/** Clubes con plantilla suficiente y mezcla de países; los de las grandes ligas. */
function clubsOf(players: GamePlayer[]): string[] {
  const squads = new Map<string, GamePlayer[]>();
  for (const p of players) if (!p.team.includes(':') || /^(eng|ita|ger|fra)\.1:/.test(p.team)) squads.set(p.team, [...(squads.get(p.team) ?? []), p]);
  return [...squads].filter(([, squad]) => squad.length >= 18 && slices(squad).length >= 5).map(([id]) => id);
}

function point(angle: number, radius: number) {
  const rad = ((angle - 90) * Math.PI) / 180;
  return `${50 + radius * Math.cos(rad)} ${50 + radius * Math.sin(rad)}`;
}

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const clubs = clubsOf(data.all);
  const draw = () => {
    const options = fresh(clubs.map((id) => ({ id: `club:${id}` })), 10);
    const id = options[Math.floor(Math.random() * options.length)]?.id.slice(5) ?? '';
    markSeen([`club:${id}`]);
    return id;
  };
  const [target, setTarget] = useState(draw);
  const [wrong, setWrong] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [won, setWon] = useState(false);
  const [over, setOver] = useState(false);
  const [streak, setStreak] = useState(0);
  const [, offerBest] = useBest('quesito');
  const { award } = useRewards();

  if (!target) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const parts = slices(data.all.filter((p) => p.team === target));
  const total = parts.reduce((a, s) => a + s.count, 0);
  const shown = over ? parts.length : visible(parts.length, wrong.length);
  const found = query.length >= 2 ? clubs.filter((id) => normalize(teamById(id).name).includes(normalize(query))).slice(0, 5) : [];

  const guess = (id: string) => {
    setQuery('');
    if (over) return;
    if (id === target) {
      setWon(true);
      setOver(true);
      setStreak(streak + 1);
      offerBest(streak + 1);
      award(90 - wrong.length * 30);
      celebrate('goal', true);
      return;
    }
    fail();
    const next = [...wrong, id];
    setWrong(next);
    if (next.length >= TRIES) {
      setOver(true);
      setStreak(0);
    }
  };
  const again = () => {
    setTarget(draw());
    setWrong([]);
    setWon(false);
    setOver(false);
  };

  let angle = 0;
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="text-muted">{t('Intento {n} de {total}', { n: Math.min(TRIES, wrong.length + 1), total: TRIES })}</span>
        <span className="text-gold">{t('Racha')}: {streak}</span>
      </div>
      <div className="card p-3">
        <svg viewBox="0 0 100 100" className="mx-auto block w-full max-w-64" role="img" aria-label={t('Nacionalidades de la plantilla')}>
          {parts.map((s, i) => {
            const from = angle;
            const to = angle + (s.count / total) * 360;
            angle = to;
            const open = i < shown;
            return (
              <motion.path
                key={`${target}-${s.nation}`}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ ...spring, delay: i * 0.04 }}
                style={{ transformOrigin: '50px 50px' }}
                d={`M50 50 L${point(from, 48)} A48 48 0 ${to - from > 180 ? 1 : 0} 1 ${point(to, 48)} Z`}
                fill={open ? COLORS[i % COLORS.length] : '#1e293b'}
                stroke="#05070b"
                strokeWidth="0.8"
              />
            );
          })}
          <circle cx="50" cy="50" r="22" fill="#0c111b" />
          <text x="50" y="49" textAnchor="middle" fontSize="13" fontWeight="800" fill="#f8fafc">{total}</text>
          <text x="50" y="58" textAnchor="middle" fontSize="5" fill="#94a3b8">{t('jugadores')}</text>
        </svg>
        <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 pc:grid-cols-3">
          {parts.map((s, i) => (
            <li key={s.nation} className="flex min-w-0 items-center gap-1.5 text-xs font-bold">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: i < shown ? COLORS[i % COLORS.length] : '#1e293b' }} />
              {i < shown ? (
                <>
                  <Flag nation={countryEs(s.nation)} size={20} />
                  <span className="min-w-0 flex-1 truncate">{countryName(countryEs(s.nation))}</span>
                </>
              ) : (
                <span className="flex-1 text-faint">???</span>
              )}
              <b>{s.count}</b>
            </li>
          ))}
        </ul>
      </div>
      {wrong.some(Boolean) && <p className="text-center text-xs text-crimson">{wrong.filter(Boolean).map((id) => teamById(id).name).join(' · ')}</p>}
      {over ? (
        <ResultCard
          title={teamById(target).name}
          good={won}
          stars={won ? TRIES - wrong.length : 0}
          coins={won ? 90 - wrong.length * 30 : 0}
          share={`${t('Quesito')}: ${won ? `${wrong.length + 1}/${TRIES}` : `X/${TRIES}`}`}
          again={again}
        >
          <span className="mx-auto block w-fit"><TeamCrest team={target} size={96} /></span>
        </ResultCard>
      ) : (
        <>
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Escribe un club…')} aria-label={t('Escribe un club…')} autoComplete="off" className={`${inputClass} w-full`} />
          <ul className="space-y-1">
            {found.map((id) => (
              <li key={id}>
                <button type="button" onClick={() => guess(id)} className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.08] bg-surface p-2 text-left">
                  <TeamCrest team={id} size={34} />
                  <span className="display text-lg">{teamById(id).name}</span>
                </button>
              </li>
            ))}
          </ul>
          <Button variant="ghost" className="w-full" onClick={() => guess('')}>{t('Saltar y destapar más')}</Button>
        </>
      )}
    </div>
  );
}
