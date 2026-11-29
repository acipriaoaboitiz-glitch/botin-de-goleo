/* Adivina el once: el equipo titular de un partido real, hueco a hueco. */
import { useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PlayerSearch } from '../../components/arcade';
import { TeamCrest } from '../../components/club';
import { TacticalPitch, type PitchNode } from '../../components/TacticalPitch';
import { Button, EmptyState, SkeletonPitch } from '../../components/ui';
import { layoutLineup, type LiveMatch } from '../../data/live/espn';
import { useLiveFootballData, useMatchSummary } from '../../data/live/useLiveFootballData';
import { teamById } from '../../data/teams';
import { useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { useArt, type FPlayer } from '../../lib/fantasy';
import { play } from '../../lib/audio';
import { celebrate } from '../../lib/fx';
import { formatDay, rich, t } from '../../i18n';

const LIVES = 5;

export function Once({ go }: ScreenProps) {
  return (
    <GameShell title={t('El once')} kicker={t('Titulares')} go={go}>
      {(data) => <Pick data={data} />}
    </GameShell>
  );
}

interface Challenge {
  match: LiveMatch;
  team: string;
}

function choose(matches: LiveMatch[], not?: string): Challenge | undefined {
  const options = matches.filter((m) => m.id !== not);
  const match = options[Math.floor(Math.random() * options.length)];
  return match && { match, team: Math.random() < 0.5 ? match.home : match.away };
}

function Pick({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const live = useLiveFootballData();
  // Los últimos partidos terminados
  const played = Object.values(live.matches)
    .filter((m) => m.completed)
    .sort((a, b) => b.kickoff.localeCompare(a.kickoff))
    .slice(0, 20);
  const [chosen, setChallenge] = useState<Challenge>();
  // Se elige en cuanto llegan los partidos y ya no cambia solo
  const challenge = chosen ?? (played.length ? choose(played) : undefined);
  if (challenge && !chosen) setChallenge(challenge);

  if (!challenge) {
    return live.error
      ? <EmptyState art="red" title={t('Sin partidos')} text={t('No se pudieron descargar los partidos. Revisa tu conexión.')} />
      : <SkeletonPitch />;
  }
  return <Play key={`${challenge.match.id}-${challenge.team}`} data={data} challenge={challenge} next={() => setChallenge(choose(played, challenge.match.id) ?? challenge)} />;
}

function Play({ data, challenge, next }: { data: ReturnType<typeof useGamePlayers>; challenge: Challenge; next: () => void }) {
  const { match, team } = challenge;
  const summary = useMatchSummary(match);
  const [found, setFound] = useState<string[]>([]);
  const [lives, setLives] = useState(LIVES);
  const [message, setMessage] = useState('');
  const [gaveUp, setGaveUp] = useState(false);
  const [, offerBest] = useBest('once');
  const { award } = useRewards();
  const art = useArt();

  const lineup = summary.data?.lineups.find((l) => l.team === team);
  const placed = lineup ? layoutLineup(lineup) : [];

  if (summary.loading) return <SkeletonPitch />;
  if (placed.length < 11) {
    return <EmptyState art="campo" title={t('Sin alineación')} text={t('Este partido no tiene la alineación completa.')} action={<Button onClick={next}>{t('Otro partido')}</Button>} />;
  }

  const byId = new Map(data.all.map((p) => [p.id, p]));
  // Quien ya no está en ninguna plantilla también tiene que poder escribirse
  const starters: FPlayer[] = placed.map(({ player }) => byId.get(player.id) ?? {
    id: player.id, team, name: player.name, position: player.role, number: player.number ?? null,
    value: 0, points: 0, played: 0, goals: 0, assists: 0, minutes: 0, suspended: false, active: false, nation: null,
  });
  const searchable = [...data.all, ...starters.filter((p) => !byId.has(p.id))];
  const done = found.length === starters.length;
  const over = done || lives === 0 || gaveUp;

  const guess = (p: FPlayer) => {
    if (over || found.includes(p.id)) return;
    if (starters.some((s) => s.id === p.id)) {
      const next = [...found, p.id];
      setFound(next);
      setMessage('');
      offerBest(next.length);
      award(10);
      celebrate(next.length === 11 ? 'goal' : 'correct', next.length === 11);
    } else {
      play('wrong');
      setLives(lives - 1);
      setMessage(t('{name} no fue titular en ese partido.', { name: p.name }));
    }
  };

  const nodes: Record<string, PitchNode> = {};
  placed.forEach(({ player }, i) => {
    const starter = starters[i];
    const show = over || found.includes(starter.id);
    nodes[`s${i}`] = show
      ? { name: starter.name, player: { ...art({ ...starter, team }), no: player.number } }
      : { name: '?', badge: player.number ? String(player.number) : '?' };
  });
  const when = formatDay(new Date(match.kickoff));

  return (
    <div className="space-y-3">
      <div className="card flex items-center justify-center gap-3 p-3">
        <TeamCrest team={match.home} size={36} />
        <span className="display text-3xl">{match.score?.[0]}-{match.score?.[1]}</span>
        <TeamCrest team={match.away} size={36} />
        <span className="text-xs text-muted">{when}</span>
      </div>
      <p className="text-center text-sm">{rich('El once inicial del {team}', { team: <b>{teamById(team).name}</b> })} {lineup!.formation && <span className="text-muted">({lineup!.formation})</span>}</p>
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="text-volt">{t('{n} de {total}', { n: found.length, total: 11 })}</span>
        <span className={lives <= 2 ? 'text-crimson' : 'text-muted'}>{t('Fallos permitidos')}: {lives}</span>
      </div>
      {/* El buscador va arriba: en el móvil se escribe sin bajar */}
      {!over && <PlayerSearch players={searchable} onPick={guess} placeholder={t('Escribe un titular')} />}
      {message && <p role="status" className="text-sm font-bold text-crimson">{message}</p>}
      <TacticalPitch slots={placed.map((p, i) => ({ id: `s${i}`, role: p.player.role, x: p.x, y: p.y }))} nodes={nodes} />
      {over ? (
        <>
          <p className="display text-center text-3xl uppercase">{done ? t('¡Once completo!') : t('Has sacado {n} de {total}', { n: found.length, total: 11 })}</p>
          <Button className="w-full" onClick={next}>{t('Otro partido')}</Button>
        </>
      ) : (
        <>
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => setGaveUp(true)}>{t('Rendirme')}</Button>
            <Button variant="ghost" className="flex-1" onClick={next}>{t('Otro partido')}</Button>
          </div>
          <p className="text-center text-[11px] text-faint">{t('El número de cada hueco es el dorsal.')}</p>
        </>
      )}
    </div>
  );
}
