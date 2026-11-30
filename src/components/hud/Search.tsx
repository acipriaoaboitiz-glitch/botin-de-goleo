/* Buscador general: jugadores, leyendas, clubes con su camiseta y minijuegos. */
import { motion } from 'framer-motion';
import { Search as Glass, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Route } from '../../App';
import { useClubs } from '../../data/live/store';
import { loadLegends, loadSquads, OTHER_LEAGUES, type GamePlayer } from '../../data/pools';
import { TEAMS, teamById } from '../../data/teams';
import { t } from '../../i18n';
import { normalize, spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { GAMES } from '../../screens/Games';
import { PlayerPortrait, TeamCrest, TeamShirt } from '../club';
import { FutCard } from '../FutCard';
import { LegendSheet } from '../LegendSheet';
import { Button, ICON, Sheet, SkeletonRows } from '../ui';

interface Person {
  id: string;
  name: string;
  team: string;
  no?: number;
  position?: string;
  nation?: string | null;
}

type Entry = { key: string; title: string; text: string } & (
  | { kind: 'player'; person: Person }
  | { kind: 'legend'; legend: GamePlayer }
  | { kind: 'club'; team: string; league: string }
  | { kind: 'game'; to: Route }
);

const LIMIT = { club: 5, game: 4, legend: 6, player: 10 };

/** Primero los que empiezan por lo escrito, luego alguna palabra suya y al final el resto. */
function find(entries: Entry[], query: string): Entry[] {
  const words = normalize(query).split(' ').filter(Boolean);
  if (!words.length || words.join('').length < 2) return [];
  const rank = (e: Entry) => {
    const title = normalize(e.title);
    return title.startsWith(words[0]) ? 0 : title.includes(` ${words[0]}`) ? 1 : 2;
  };
  const hits = entries.filter((e) => words.every((w) => e.text.includes(w))).sort((a, b) => rank(a) - rank(b));
  return (['club', 'game', 'legend', 'player'] as const).flatMap((kind) => hits.filter((e) => e.kind === kind).slice(0, LIMIT[kind]));
}

/** Todo lo que se puede buscar. Los ficheros grandes solo se piden al abrir el buscador. */
function useIndex(): Entry[] | undefined {
  const clubs = useClubs();
  const [loaded, setLoaded] = useState<{ legends: GamePlayer[]; abroad: { code: string; players: GamePlayer[] }[] }>();

  useEffect(() => {
    let alive = true;
    void Promise.all([
      loadLegends(),
      Promise.all(OTHER_LEAGUES.map(async (code) => ({ code, players: (await loadSquads(code)).players }))),
    ]).then(([legends, abroad]) => alive && setLoaded({ legends: legends.players, abroad }));
    return () => {
      alive = false;
    };
  }, []);

  return useMemo(() => {
    if (!loaded) return undefined;
    const shirt = normalize(t('camiseta'));
    const entry = <E extends Entry>(e: Omit<E, 'text'>, ...extra: string[]) => ({ ...e, text: normalize([e.title, ...extra].join(' ')) }) as E;
    const club = (team: string, league: string) =>
      entry<Entry & { kind: 'club' }>({ key: `c:${team}`, kind: 'club', title: teamById(team).name, team, league }, shirt);
    const player = (person: Person) =>
      entry<Entry & { kind: 'player' }>({ key: `p:${person.id}`, kind: 'player', title: person.name, person }, teamById(person.team).name);

    return [
      ...TEAMS.map((x) => club(x.id, 'esp.1')),
      ...loaded.abroad.flatMap((l) => [...new Set(l.players.map((p) => p.team))].map((team) => club(team, l.code))),
      ...GAMES.map((g) => entry<Entry & { kind: 'game' }>({ key: g.to, kind: 'game', title: t(g.title), to: g.to }, t(g.text))),
      ...loaded.legends.map((p) => entry<Entry & { kind: 'legend' }>({ key: p.id, kind: 'legend', title: p.name, legend: p })),
      ...Object.values(clubs.data ?? {}).flatMap((c) => c.squad.map((p) => player({ id: p.id, name: p.name, team: p.team, no: p.no, position: p.role }))),
      ...loaded.abroad.flatMap((l) => l.players.map((p) => player({ id: p.id, name: p.name, team: p.team, no: p.number ?? undefined, position: p.position, nation: p.nation }))),
    ];
  }, [loaded, clubs.data]);
}

export default function Search({ open, onClose, go, onKit }: {
  open: boolean;
  onClose: () => void;
  go: (r: Route) => void;
  onKit: (league: string, team: string) => void;
}) {
  const [player, setPlayer] = useState<Person>();
  const [legend, setLegend] = useState<GamePlayer>();
  const art = useArt();

  // Los de LaLiga ya llevan su ficha; a los de fuera se les busca el retrato por número
  const face = (p: Person) => (p.team.includes(':') ? art({ id: p.id, name: p.name, team: p.team, number: p.no }) : p);

  const pick = (e: Entry) => {
    onClose();
    if (e.kind === 'game') go(e.to);
    else if (e.kind === 'club') onKit(e.league, e.team);
    else if (e.kind === 'legend') setLegend(e.legend);
    else setPlayer(e.person);
  };

  return (
    <>
      {open && createPortal(<Panel onClose={onClose} onPick={pick} face={face} />, document.getElementById('app-frame') ?? document.body)}
      <LegendSheet player={legend} onClose={() => setLegend(undefined)} />
      <Sheet open={!!player} onClose={() => setPlayer(undefined)} title={player?.name ?? ''}>
        {player && (
          <div className="flex flex-col items-center gap-3">
            <FutCard player={face(player)} width={220} nation={player.nation} position={player.position ? t(player.position) : undefined} />
            <p className="flex items-center gap-2">
              <TeamCrest team={player.team} size={26} />
              <span className="display text-xl">{teamById(player.team).name}</span>
            </p>
            <Button
              variant="ghost"
              onClick={() => {
                setPlayer(undefined);
                onKit(player.team.includes(':') ? player.team.split(':')[0] : 'esp.1', player.team);
              }}
            >
              {t('Ver la camiseta de su club')}
            </Button>
          </div>
        )}
      </Sheet>
    </>
  );
}

function Panel({ onClose, onPick, face }: { onClose: () => void; onPick: (e: Entry) => void; face: (p: Person) => Person }) {
  const index = useIndex();
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const results = useMemo(() => (index ? find(index, query) : []), [index, query]);
  const chosen = Math.min(at, Math.max(0, results.length - 1));

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    input.current?.focus();
    return () => previous?.focus();
  }, []);

  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [chosen]);

  const kinds = { player: t('Jugador'), legend: t('Leyenda'), club: t('Club y camiseta'), game: t('Minijuego') };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-3 pt-[calc(env(safe-area-inset-top)+4.5rem)]">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={onClose} />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={t('Buscar')}
        initial={{ opacity: 0, y: -18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={spring}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setAt(results.length ? (chosen + (e.key === 'ArrowDown' ? 1 : results.length - 1)) % results.length : 0);
          }
          if (e.key === 'Enter' && e.target === input.current && results[chosen]) onPick(results[chosen]);
        }}
        className="card relative flex max-h-[80%] w-full max-w-2xl flex-col rounded-3xl"
      >
        <div className="flex items-center gap-2 border-b border-white/[0.08] px-3 py-2">
          <Glass {...ICON} size={20} className="shrink-0 text-volt" />
          <input
            ref={input}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setAt(0);
            }}
            placeholder={t('Buscar jugador, club o juego…')}
            aria-label={t('Buscar jugador, club o juego…')}
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent text-base font-bold outline-none placeholder:text-faint"
          />
          <button type="button" onClick={onClose} aria-label={t('Cerrar')} className="grid size-11 place-items-center rounded-full bg-white/[0.06]">
            <X {...ICON} size={18} />
          </button>
        </div>

        <ul ref={list} role="listbox" aria-label={t('Resultados')} className="no-scrollbar min-h-0 overflow-y-auto p-2">
          {!index && <li><SkeletonRows rows={4} /></li>}
          {index && !results.length && (
            <li className="p-6 text-center text-sm text-muted">{query.trim().length < 2 ? t('Escribe al menos dos letras.') : t('Sin resultados.')}</li>
          )}
          {results.map((e, i) => (
            <li key={e.key} role="option" aria-selected={i === chosen}>
              <button
                type="button"
                onClick={() => onPick(e)}
                onPointerMove={() => setAt(i)}
                className={`flex w-full items-center gap-3 rounded-2xl p-2 text-left ${i === chosen ? 'bg-white/[0.09]' : ''}`}
              >
                <span className="grid size-12 shrink-0 place-items-center">
                  {e.kind === 'player' ? <PlayerPortrait player={face(e.person)} size={48} />
                    : e.kind === 'legend' ? <PlayerPortrait player={e.legend} size={48} />
                    : e.kind === 'club' ? <TeamCrest team={e.team} size={36} />
                    : <span className="display grid size-11 place-items-center rounded-xl bg-white/[0.08] text-xl text-volt">{e.title.charAt(0)}</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="display block truncate text-lg">{e.title}</span>
                  <span className="block truncate text-[11px] font-bold text-muted">
                    {kinds[e.kind]}
                    {e.kind === 'player' && ` · ${teamById(e.person.team).name}`}
                    {e.kind === 'legend' && ` · ${teamById(e.legend.team).name}`}
                  </span>
                </span>
                {e.kind === 'club' && <TeamShirt team={e.team} size={44} />}
                {e.kind === 'player' && <TeamCrest team={e.person.team} size={24} />}
              </button>
            </li>
          ))}
        </ul>
      </motion.div>
    </div>
  );
}
