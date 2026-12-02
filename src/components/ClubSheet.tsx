/* Ficha de cualquier club de las siete ligas: cómo va, sus partidos y su plantilla. Se abre desde donde se pulse el equipo. */
import { createContext, useContext, useState, type ReactNode } from 'react';
import { competitionByCode } from '../data/competitions';
import { kickoffOf } from '../data/fixtures';
import type { Role } from '../data/formations';
import { useLeagueData, useRoster } from '../data/live/espnLeague';
import { useClubs } from '../data/live/store';
import { useOfficial, usePlayers } from '../data/live/useLeague';
import { teamById } from '../data/teams';
import { locale, m, t } from '../i18n';
import { recordOf, type Result } from '../logic/club';
import { KitPair, PlayerPortrait, TeamCrest } from './club';
import { LeagueLogo } from './LeagueCarousel';
import { Button, EmptyState, Sheet, SkeletonRows } from './ui';

const ClubContext = createContext<(team: string) => void>(() => {});

/** Abre la ficha de un club desde cualquier pantalla. */
export const useClub = () => useContext(ClubContext);

export function ClubProvider({ children }: { children: ReactNode }) {
  const [team, setTeam] = useState<string>();
  return (
    <ClubContext.Provider value={setTeam}>
      {children}
      <Sheet open={!!team} onClose={() => setTeam(undefined)} title={team ? teamById(team).name : ''}>
        {team && <Body key={team} team={team} />}
      </Sheet>
    </ClubContext.Provider>
  );
}

const leagueOf = (team: string) => (team.includes(':') ? team.split(':')[0] : 'esp.1');

function Body({ team }: { team: string }) {
  const code = leagueOf(team);
  return code === 'esp.1' ? <Spain team={team} /> : <Abroad team={team} code={code} />;
}

const GROUPS: [Role, string][] = [['POR', m('Porteros')], ['DEF', m('Defensas')], ['MED', m('Centrocampistas')], ['DEL', m('Delanteros')]];
const FORM = { G: 'bg-volt text-night', E: 'bg-white/15 text-ink', P: 'bg-crimson text-white' };

function Spain({ team }: { team: string }) {
  const { fixtures, table } = useOfficial();
  const clubs = useClubs();
  const { goals } = usePlayers();
  const club = clubs.data?.[team];
  const results: Result[] = fixtures.map((f) => ({
    id: f.id, home: f.home, away: f.away, at: kickoffOf(f).getTime(), score: f.score ?? f.live?.score, live: !!f.live, done: !!f.score && !f.live,
  }));
  const rank = table.findIndex((r) => r.id === team);

  return (
    <View team={team} rank={rank} points={table[rank]?.points} results={results} stadium={club?.stadium} coach={club?.coach}>
      {!club && (clubs.loading ? <SkeletonRows rows={6} /> : <EmptyState art="red" title={t('Sin plantilla')} text={t('No se pudo descargar la plantilla.')} action={<Button onClick={clubs.retry}>{t('Reintentar')}</Button>} />)}
      {club && <Squad rows={club.squad.map((p) => ({ key: p.id, role: p.role, no: p.no, name: p.name, portrait: p, goals: goals.get(p.id) }))} />}
    </View>
  );
}

function Abroad({ team, code }: { team: string; code: string }) {
  const league = useLeagueData(code);
  const roster = useRoster(code, team);
  const results: Result[] = league.matches.map((x) => ({
    id: x.id, home: x.home, away: x.away, at: Date.parse(x.kickoff), score: x.state === 'pre' ? undefined : x.score, live: x.state === 'in', done: x.completed,
  }));
  const rows = league.data?.table ?? [];
  const rank = rows.findIndex((r) => r.team === team);

  return (
    <View team={team} rank={rank} points={rows[rank]?.points} table={rows[rank]} results={results} stadium={league.matches.find((x) => x.home === team && x.venue)?.venue}>
      {roster.loading && <SkeletonRows rows={6} />}
      {(roster.error || (roster.players && !roster.players.length)) && (
        <EmptyState art="red" title={t('Sin plantilla')} text={t('No se pudo descargar la plantilla.')} action={<Button onClick={roster.retry}>{t('Reintentar')}</Button>} />
      )}
      {roster.players && (
        <Squad rows={roster.players.map((p) => ({ key: p.id, role: p.role, no: p.no, name: p.name, portrait: { id: '', espn: p.id, name: p.name, team, no: p.no } }))} />
      )}
    </View>
  );
}

interface SquadRow {
  key: string;
  role: Role;
  no?: number | null;
  name: string;
  portrait: Parameters<typeof PlayerPortrait>[0]['player'];
  goals?: number;
}

function Squad({ rows }: { rows: SquadRow[] }) {
  return (
    <>
      {GROUPS.map(([role, label]) => (
        <section key={role} className="mt-4">
          <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-widest text-volt">{t(label)}</h3>
          <ul className="space-y-1.5">
            {rows.filter((p) => p.role === role).map((p) => (
              <li key={p.key} className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-2">
                <span className="display w-7 text-center text-xl text-muted">{p.no ?? '–'}</span>
                <PlayerPortrait player={p.portrait} size={50} />
                <span className="display min-w-0 flex-1 truncate text-lg">{p.name}</span>
                {!!p.goals && <span className="text-xs font-bold text-gold">{p.goals} {p.goals === 1 ? t('gol') : t('goles')}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

const when = (at: number) => new Date(at).toLocaleString(locale(), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function Line({ game, team }: { game: Result; team: string }) {
  const mine = game.score ? (game.home === team ? game.score[0] - game.score[1] : game.score[1] - game.score[0]) : 0;
  return (
    <li className="flex items-center gap-2 rounded-2xl bg-white/[0.04] p-2 text-sm">
      <TeamCrest team={game.home} size={26} />
      <span className="display min-w-0 flex-1 truncate text-center text-lg">
        {game.score ? (
          <b className={game.done ? (mine > 0 ? 'text-volt' : mine < 0 ? 'text-crimson' : '') : 'text-crimson'}>{game.score[0]} - {game.score[1]}</b>
        ) : (
          <span className="text-xs font-bold text-muted">{when(game.at)}</span>
        )}
      </span>
      <TeamCrest team={game.away} size={26} />
    </li>
  );
}

function View({ team, rank, points, table, results, stadium, coach, children }: {
  team: string;
  rank: number;
  points?: number;
  /** Lo que dice la clasificación, cuando los partidos de que se dispone no cubren toda la temporada */
  table?: { played: number; diff: number };
  results: Result[];
  stadium?: string;
  coach?: string;
  children: ReactNode;
}) {
  const info = teamById(team);
  const league = competitionByCode(leagueOf(team));
  const r = recordOf(team, results);
  // Fuera de LaLiga solo se cargan unos meses: si no cubren los partidos de la tabla, el balance se da por ella
  const partial = !!table && table.played !== r.played;
  const signed = (n: number) => (n > 0 ? `+${n}` : n);
  const tiles: [string, string | number, string?][] = [
    [t('Puesto'), rank >= 0 ? `${rank + 1}º` : '–', 'text-gold'],
    [t('Pts'), points ?? '–', 'text-volt'],
    [t('PJ'), partial ? table!.played : r.played],
    ...(partial
      ? ([[t('DG'), signed(table!.diff)]] as [string, string | number, string?][])
      : ([
          [t('Ganados'), r.won, 'text-volt'],
          [t('Empatados'), r.drawn],
          [t('Perdidos'), r.lost, 'text-crimson'],
          [t('Marcados'), r.gf],
          [t('Encajados'), r.gc],
          [t('DG'), signed(r.gf - r.gc)],
        ] as [string, string | number, string?][])),
  ];

  return (
    <div>
      <div className="flex flex-col items-center gap-2 rounded-2xl p-4" style={{ background: `linear-gradient(135deg, ${info.colors[0]}40, transparent 70%)` }}>
        <TeamCrest team={team} size={72} />
        <span className="flex items-center gap-1.5 rounded-full bg-black/30 px-3 py-1 text-xs font-bold">
          <LeagueLogo competition={league} size={16} /> {league.name}
        </span>
        <div className="w-full"><KitPair team={team} /></div>
      </div>

      <h3 className="mb-2 mt-4 text-[11px] font-extrabold uppercase tracking-widest text-volt">{t('Cómo va')}</h3>
      <dl className="grid grid-cols-3 gap-2 text-center">
        {tiles.map(([label, value, tone]) => (
          <div key={label} className="rounded-2xl bg-white/[0.04] px-1 py-2">
            <dt className="truncate text-[9px] font-extrabold uppercase tracking-widest text-muted">{label}</dt>
            <dd className={`display text-2xl ${tone ?? ''}`}>{value}</dd>
          </div>
        ))}
      </dl>
      {r.form.length > 0 && (
        <p className="mt-2 flex items-center justify-center gap-1.5 text-xs font-bold text-muted">
          {t('Racha')}
          {r.form.map((f, i) => <span key={i} className={`grid size-6 place-items-center rounded-md text-[11px] font-extrabold ${FORM[f]}`}>{t(f)}</span>)}
        </p>
      )}

      {(stadium || coach) && (
        <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
          {[[t('Estadio'), stadium], [t('Entrenador'), coach]].filter(([, v]) => v).map(([label, value]) => (
            <div key={label} className="rounded-2xl bg-white/[0.04] p-3">
              <dt className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{label}</dt>
              <dd className="font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {r.next.length > 0 && (
        <>
          <h3 className="mb-2 mt-4 text-[11px] font-extrabold uppercase tracking-widest text-volt">{t('Próximos partidos')}</h3>
          <ul className="space-y-1.5">{r.next.map((g) => <Line key={g.id} game={g} team={team} />)}</ul>
        </>
      )}
      {r.last.length > 0 && (
        <>
          <h3 className="mb-2 mt-4 text-[11px] font-extrabold uppercase tracking-widest text-volt">{t('Últimos resultados')}</h3>
          <ul className="space-y-1.5">{r.last.map((g) => <Line key={g.id} game={g} team={team} />)}</ul>
        </>
      )}

      {children}
    </div>
  );
}
