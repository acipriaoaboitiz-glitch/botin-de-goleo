/* Adivina el once: el titular de un partido real o de un equipo de la historia, hueco a hueco. */
import { useEffect, useState, type ReactNode } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PlayerSearch } from '../../components/arcade';
import { Flag, TeamCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { TacticalPitch, type PitchNode } from '../../components/TacticalPitch';
import { Button, EmptyState, SkeletonPitch } from '../../components/ui';
import { competitionByCode } from '../../data/competitions';
import { countryEs } from '../../data/countries';
import type { Slot } from '../../data/formations';
import { layoutLineup, type LiveMatch, type TeamId } from '../../data/live/espn';
import { useLeagueData } from '../../data/live/espnLeague';
import { teamIdOf } from '../../data/live/leagueParse';
import { useLiveFootballData, useMatchSummary } from '../../data/live/useLiveFootballData';
import { loadHistoric, type GamePlayer, type HistoricXI } from '../../data/pools';
import { teamById } from '../../data/teams';
import { fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { useArt, type FPlayer } from '../../lib/fantasy';
import { celebrate, fail } from '../../lib/fx';
import { formatDay, rich, t } from '../../i18n';
import { countryName } from '../../i18n/countries';

const LIVES = 5;

type Data = ReturnType<typeof useGamePlayers>;

export function Once({ go }: ScreenProps) {
  return (
    <GameShell title={t('El once')} kicker={t('Titulares')} go={go}>
      {(data) => <Pick data={data} />}
    </GameShell>
  );
}

const any = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

/** Uno que no haya salido hace poco, y se apunta. */
function nextOne<T extends { id: string }>(list: T[]): T {
  const one = any(fresh(list.map((x) => ({ id: `once:${x.id}`, x })), 1 + Math.floor(list.length / 3)));
  markSeen([one?.id]);
  return one?.x;
}

const TOP_LEAGUES = ['esp.1', 'eng.1', 'ita.1', 'ger.1'];
const BIG_NATIONS = new Set(['Spain', 'Argentina', 'Brazil', 'France', 'Germany', 'West Germany', 'Italy', 'England', 'Netherlands', 'Portugal', 'Uruguay']);
const TOP_CLUBS = new Set(['Real Madrid', 'Barcelona', 'Atlético Madrid', 'Valencia', 'Manchester United', 'Manchester City', 'Liverpool', 'Arsenal', 'Chelsea', 'Tottenham Hotspur', 'Nottingham Forest', 'Milan', 'Inter Milan', 'Juventus', 'Sampdoria', 'Bayern Munich', 'Borussia Dortmund', 'Bayer Leverkusen', 'Hamburger SV']);
const BIG_TEAMS = /^(real madrid|barcelona|atl[eé]tico( madrid)?|athletic( club)?|villarreal|betis|real sociedad|man city|man united|manchester (city|united)|liverpool|arsenal|chelsea|tottenham|spurs|newcastle|aston villa|juventus|internazionale|inter|ac milan|milan|napoli|as roma|roma|lazio|atalanta|bayern( munich)?|dortmund|leverkusen|rb leipzig|stuttgart|eintracht frankfurt)$/i;

/** De dónde sale el once: 'leyendas' (historia) o el código de una liga. */
function Pick({ data }: { data: Data }) {
  // La mitad, de la historia (finales de selecciones y clubes); la otra mitad, de esta temporada
  // En "Leyendas", la historia; en "Normal", mitad selecciones y mitad partidos grandes de hoy
  const roll = () => (data.mode === 'leyendas' ? 'leyendas' : Math.random() < 0.4 ? 'selecciones' : any(TOP_LEAGUES));
  const [turn, setTurn] = useState(() => ({ source: roll(), n: 0 }));
  /** En "Todo", cada partida puede venir de un sitio distinto */
  const reroll = data.mode !== 'leyendas' ? () => setTurn({ source: roll(), n: turn.n + 1 }) : undefined;
  if (turn.source === 'leyendas' || turn.source === 'selecciones') return <History key={turn.n} data={data} nations={turn.source === 'selecciones'} reroll={reroll} />;
  if (turn.source === 'esp.1') return <Spain key={turn.n} data={data} reroll={reroll} />;
  return <Abroad key={turn.n} data={data} code={turn.source} reroll={reroll} />;
}

const offline = () => <EmptyState art="red" title={t('Sin partidos')} text={t('No se pudieron descargar los partidos. Revisa tu conexión.')} />;

/** El tablero que hay que completar, venga de donde venga. */
interface Board {
  key: string;
  starters: FPlayer[];
  places: Pick<Slot, 'role' | 'x' | 'y'>[];
  header: ReactNode;
  title: ReactNode;
  searchable: FPlayer[];
  /** En los históricos el escudo delataría a qué equipo pertenece cada uno */
  hideClub?: boolean;
  note?: string;
}

/* ---------------------------------------------------------------- Equipos de la historia */

function History({ data, nations, reroll }: { data: Data; nations?: boolean; reroll?: () => void }) {
  const [teams, setTeams] = useState<HistoricXI[]>();
  const [current, setCurrent] = useState<HistoricXI>();
  useEffect(() => {
    let alive = true;
    void loadHistoric().then((all) => {
      if (!alive) return;
      const list = all.filter((x) => (x.nation ? BIG_NATIONS.has(x.nation) : !nations && TOP_CLUBS.has(x.name)));
      setTeams(list);
      setCurrent(nextOne(list));
    });
    return () => {
      alive = false;
    };
  }, []);

  if (!teams || !current) return <SkeletonPitch />;

  // Se puede escribir cualquier leyenda y cualquier titular de estos equipos
  const names = new Map<string, GamePlayer>(data.all.filter((p) => p.legend).map((p) => [p.id, p]));
  for (const x of teams) for (const { player } of x.players) if (!names.has(player.id)) names.set(player.id, player);
  const nation = current.nation ? countryEs(current.nation) : undefined;
  const label = `${nation ? countryName(nation) : current.name} ${current.season ? `${current.year - 1}-${String(current.year).slice(2)}` : current.year}`;

  const board: Board = {
    key: current.id,
    starters: current.players.map((p) => p.player),
    places: current.players.map((p) => ({ role: p.player.position, x: p.x, y: p.y })),
    header: (
      <div className="card flex items-center justify-center gap-3 p-3">
        {nation ? <Flag nation={nation} size={40} /> : <TeamCrest team={current.team} size={40} />}
        <span className="display text-3xl uppercase">{label}</span>
      </div>
    ),
    title: rich('El once del {team}', { team: <b>{label}</b> }),
    searchable: [...names.values()],
    hideClub: true,
    note: current.season
      ? t('Los once que más partidos de liga empezaron esa temporada, según la Wikipedia.')
      : t('El once que empezó aquella final, según la Wikipedia.'),
  };
  const next = reroll ?? (() => setCurrent(nextOne(teams.filter((x) => x.id !== current.id))));
  return <Play key={board.key} board={board} next={next} />;
}

/* ---------------------------------------------------------------- Partidos de esta temporada */

function Spain({ data, reroll }: { data: Data; reroll?: () => void }) {
  const live = useLiveFootballData();
  return <FromMatches data={data} matches={Object.values(live.matches)} error={!!live.error} reroll={reroll} />;
}

function Abroad({ data, code, reroll }: { data: Data; code: string; reroll?: () => void }) {
  const [source] = useState(() => ({ code, idOf: teamIdOf(code) }));
  const league = useLeagueData(source.code);
  return <FromMatches data={data} matches={league.matches} error={!!league.error} source={source} reroll={reroll} />;
}

interface Challenge {
  match: LiveMatch;
  team: string;
}

function choose(matches: LiveMatch[], not?: string): Challenge | undefined {
  const match = nextOne(matches.filter((m) => m.id !== not));
  // Del partido, siempre el once de un grande
  const sides = match ? [match.home, match.away].filter((id) => BIG_TEAMS.test(teamById(id).name)) : [];
  return match && { match, team: any(sides.length ? sides : [match.home, match.away]) };
}

type Source = { code: string; idOf: TeamId };

function FromMatches({ data, matches, error, source, reroll }: { data: Data; matches: LiveMatch[]; error: boolean; source?: Source; reroll?: () => void }) {
  // Solo partidos grandes ya jugados; si hay pocos, los de al menos un grande
  const done = matches.filter((m) => m.completed).sort((a, b) => b.kickoff.localeCompare(a.kickoff));
  const big = (id: string) => BIG_TEAMS.test(teamById(id).name);
  const both = done.filter((m) => big(m.home) && big(m.away));
  const played = (both.length >= 3 ? both : done.filter((m) => big(m.home) || big(m.away))).slice(0, 20);
  const [chosen, setChallenge] = useState<Challenge>();
  // Se elige en cuanto llegan los partidos y ya no cambia solo
  const challenge = chosen ?? (played.length ? choose(played) : undefined);
  if (challenge && !chosen) setChallenge(challenge);

  if (!challenge) return error ? offline() : <SkeletonPitch />;
  const next = reroll ?? (() => setChallenge(choose(played, challenge.match.id) ?? challenge));
  return <FromMatch key={`${challenge.match.id}-${challenge.team}`} data={data} challenge={challenge} source={source} next={next} />;
}

function FromMatch({ data, challenge, source, next }: { data: Data; challenge: Challenge; source?: Source; next: () => void }) {
  const { match, team } = challenge;
  const summary = useMatchSummary(match, source);
  const lineup = summary.data?.lineups.find((l) => l.team === team);
  const placed = lineup ? layoutLineup(lineup) : [];

  if (summary.loading) return <SkeletonPitch />;
  if (placed.length < 11) {
    return <EmptyState art="campo" title={t('Sin alineación')} text={t('Este partido no tiene la alineación completa.')} action={<Button onClick={next}>{t('Otro partido')}</Button>} />;
  }

  const byId = new Map(data.all.map((p) => [p.id, p]));
  // Quien ya no está en ninguna plantilla también tiene que poder escribirse
  const starters: FPlayer[] = placed.map(({ player }) => {
    const known = byId.get(player.id);
    return known
      ? { ...known, team, number: player.number ?? known.number }
      : {
          id: player.id, team, name: player.name, position: player.role, number: player.number ?? null,
          value: 0, points: 0, played: 0, goals: 0, assists: 0, minutes: 0, suspended: false, active: false, nation: null,
        };
  });
  const league = source ? competitionByCode(source.code)?.name : 'LaLiga';

  const board: Board = {
    key: `${match.id}-${team}`,
    starters,
    places: placed.map((p) => ({ role: p.player.role, x: p.x, y: p.y })),
    header: (
      <div className="card flex items-center justify-center gap-3 p-3">
        <TeamCrest team={match.home} size={36} />
        <span className="display text-3xl">{match.score?.[0]}-{match.score?.[1]}</span>
        <TeamCrest team={match.away} size={36} />
        <span className="text-xs text-muted">{league} · {formatDay(new Date(match.kickoff))}</span>
      </div>
    ),
    title: (
      <>
        {rich('El once inicial del {team}', { team: <b>{teamById(team).name}</b> })} {lineup!.formation && <span className="text-muted">({lineup!.formation})</span>}
      </>
    ),
    searchable: [...data.all, ...starters.filter((p) => !byId.has(p.id))],
  };
  return <Play board={board} next={next} />;
}

/* ---------------------------------------------------------------- La partida */

function Play({ board, next }: { board: Board; next: () => void }) {
  const { starters, places } = board;
  const [found, setFound] = useState<string[]>([]);
  const [lives, setLives] = useState(LIVES);
  const [message, setMessage] = useState('');
  const [gaveUp, setGaveUp] = useState(false);
  const [hinted, setHinted] = useState<string[]>([]);
  const [, offerBest] = useBest('once');
  const { award } = useRewards();
  const art = useArt();
  const done = found.length === starters.length;
  const over = done || lives === 0 || gaveUp;

  const guess = (p: FPlayer) => {
    if (over || found.includes(p.id)) return;
    if (starters.some((s) => s.id === p.id)) {
      const all = [...found, p.id];
      setFound(all);
      setMessage('');
      offerBest(all.length);
      award(10);
      celebrate(all.length === 11 ? 'goal' : 'correct', all.length === 11);
    } else {
      fail();
      setLives(lives - 1);
      setMessage(t('{name} no está en este once.', { name: p.name }));
    }
  };

  /** La pista enseña la inicial de uno que falte, a cambio de un fallo. */
  const hidden = starters.filter((s) => !found.includes(s.id) && !hinted.includes(s.id));
  const hint = () => {
    setHinted([...hinted, any(hidden).id]);
    setLives(lives - 1);
  };

  const nodes: Record<string, PitchNode> = {};
  starters.forEach((starter, i) => {
    const show = over || found.includes(starter.id);
    nodes[`s${i}`] = show
      ? { name: starter.name, player: { ...art(starter), no: starter.number ?? undefined } }
      : { name: hinted.includes(starter.id) ? `${starter.name.split(' ').at(-1)![0]}…` : '?', badge: starter.number ? String(starter.number) : '?' };
  });

  return (
    <div className="space-y-3">
      {board.header}
      <p className="text-center text-sm">{board.title}</p>
      <div className="flex items-center justify-between text-sm font-bold">
        <span className="text-volt">{t('{n} de {total}', { n: found.length, total: 11 })}</span>
        <span className={lives <= 2 ? 'text-crimson' : 'text-muted'}>{t('Fallos permitidos')}: {lives}</span>
      </div>
      {/* El buscador va arriba: en el móvil se escribe sin bajar */}
      {!over && <PlayerSearch players={board.searchable} onPick={guess} placeholder={t('Escribe un titular')} hideClub={board.hideClub} />}
      {message && <p role="status" className="text-sm font-bold text-crimson">{message}</p>}
      <TacticalPitch slots={places.map((p, i) => ({ id: `s${i}`, role: p.role, x: p.x, y: p.y }))} nodes={nodes} />
      {over ? (
        <>
          <ResultCard
            title={done ? t('¡Once completo!') : t('Has sacado {n} de {total}', { n: found.length, total: 11 })}
            good={found.length >= 6}
            stars={done ? 3 : found.length >= 8 ? 2 : found.length >= 4 ? 1 : 0}
            coins={found.length * 10}
            share={`${t('Adivina el once')}: ${found.length}/11\n${starters.map((s) => (found.includes(s.id) ? '🟩' : '⬛')).join('')}`}
            again={next}
            againLabel={t('Otro partido')}
          />
        </>
      ) : (
        <>
          <Button variant="ghost" className="w-full" disabled={lives <= 1 || !hidden.length} onClick={hint}>{t('Pista (cuesta un fallo)')}</Button>
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => setGaveUp(true)}>{t('Rendirme')}</Button>
            <Button variant="ghost" className="flex-1" onClick={next}>{t('Otro partido')}</Button>
          </div>
          <p className="text-center text-[11px] text-faint">{t('El número de cada hueco es el dorsal.')}</p>
        </>
      )}
      {board.note && <p className="text-center text-[11px] text-faint">{board.note}</p>}
    </div>
  );
}
