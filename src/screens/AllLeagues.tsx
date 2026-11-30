/* El directo de "Todas": lo más inmediato de cada liga. Y la galería de leyendas. */
import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { TeamCrest } from '../components/club';
import { FutCard } from '../components/FutCard';
import { LeagueLogo } from '../components/LeagueCarousel';
import { LegendSheet } from '../components/LegendSheet';
import { ICON, SkeletonCard, SkeletonRows } from '../components/ui';
import { COMPETITIONS, LALIGA, type Competition } from '../data/competitions';
import { kickoffOf, type Score } from '../data/fixtures';
import { useLeagueData } from '../data/live/espnLeague';
import { useOfficial } from '../data/live/useLeague';
import { fame, legendTitles, loadLegends, type GamePlayer } from '../data/pools';
import { teamById } from '../data/teams';
import { t } from '../i18n';
import { useCardWidth } from '../lib/cardWidth';
import { formatWhen } from '../lib/porra';

interface Line {
  id: string;
  home: string;
  away: string;
  at: number;
  date: string;
  kickoff: string | undefined;
  tbc?: boolean;
  score?: Score;
  live?: string;
}

/** Primero lo que se juega, luego lo próximo y, si no queda nada, lo último. */
function pick(lines: Line[], now = Date.now()): Line[] {
  const live = lines.filter((l) => l.live !== undefined);
  const next = lines.filter((l) => l.live === undefined && !l.score && l.at > now).sort((a, b) => a.at - b.at);
  const last = lines.filter((l) => l.live === undefined && !!l.score).sort((a, b) => b.at - a.at);
  return [...live, ...next, ...last].slice(0, 3);
}

export function AllLeagues({ onLeague }: { onLeague: (code: string) => void }) {
  return (
    <div className="space-y-3 grande:grid grande:grid-cols-2 grande:items-start grande:gap-4 grande:space-y-0 ancho:grid-cols-3">
      <Spain onOpen={() => onLeague(LALIGA.code)} />
      {COMPETITIONS.filter((c) => c.code !== LALIGA.code).map((c) => (
        <Abroad key={c.code} competition={c} onOpen={() => onLeague(c.code)} />
      ))}
    </div>
  );
}

function Spain({ onOpen }: { onOpen: () => void }) {
  const { calendar, fixtures } = useOfficial();
  const lines = fixtures.map((f): Line => ({
    id: f.id,
    home: f.home,
    away: f.away,
    at: kickoffOf(f).getTime(),
    date: f.date,
    kickoff: f.kickoff,
    score: f.score ?? f.live?.score,
    live: f.live?.minute,
  }));
  return <Block competition={LALIGA} loading={calendar.status === 'loading'} lines={pick(lines)} onOpen={onOpen} />;
}

function Abroad({ competition, onOpen }: { competition: Competition; onOpen: () => void }) {
  const league = useLeagueData(competition.code);
  const lines = league.matches
    // Los aplazados no cuentan como próximos ni como jugados
    .filter((x) => x.state !== 'post' || x.completed)
    .map((x): Line => ({
      id: x.id,
      home: x.home,
      away: x.away,
      at: Date.parse(x.kickoff),
      date: new Date(x.kickoff).toLocaleDateString('sv-SE'),
      kickoff: x.kickoff,
      tbc: x.tbc,
      score: x.state === 'pre' ? undefined : x.score,
      live: x.state === 'in' ? x.minute : undefined,
    }));
  return <Block competition={competition} loading={!league.data && league.loading} lines={pick(lines)} onOpen={onOpen} />;
}

function Block({ competition, loading, lines, onOpen }: { competition: Competition; loading: boolean; lines: Line[]; onOpen: () => void }) {
  return (
    <section className="card overflow-hidden" style={{ backgroundImage: `linear-gradient(160deg, ${competition.color}26, transparent 55%)` }}>
      <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={onOpen} className="flex min-h-12 w-full items-center gap-2 border-b border-white/[0.07] px-3 py-2 text-left">
        <LeagueLogo competition={competition} size={26} />
        <span className="display min-w-0 flex-1 truncate text-xl uppercase">{competition.name}</span>
        <span className="text-[11px] font-bold text-muted">{t('Ver liga')}</span>
        <ChevronRight {...ICON} size={16} className="text-muted" />
      </motion.button>
      {loading && <div className="p-3"><SkeletonRows rows={2} avatar="size-7" /></div>}
      {!loading && !lines.length && <p className="p-3 text-center text-xs text-muted">{t('Sin partidos que enseñar.')}</p>}
      <ul className="divide-y divide-white/[0.05]">
        {lines.map((line) => (
          <li key={line.id}>
            <button type="button" onClick={onOpen} className="grid w-full grid-cols-[1fr_auto_1fr] items-center gap-2 px-3 py-2">
              <span className="flex min-w-0 items-center justify-end gap-2">
                <span className="truncate text-right text-[13px] font-bold">{teamById(line.home).name}</span>
                <TeamCrest team={line.home} size={28} />
              </span>
              <span className="flex w-16 flex-col items-center">
                {line.score ? (
                  <b className="display text-2xl">{line.score[0]}-{line.score[1]}</b>
                ) : (
                  <span className="text-center text-[10px] font-bold leading-tight text-muted">{formatWhen(line)}</span>
                )}
                {line.live !== undefined && <span className="whitespace-nowrap text-[11px] font-extrabold text-crimson">● {line.live}</span>}
              </span>
              <span className="flex min-w-0 items-center gap-2">
                <TeamCrest team={line.away} size={28} />
                <span className="truncate text-left text-[13px] font-bold">{teamById(line.away).name}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Legends() {
  const [players, setPlayers] = useState<GamePlayer[]>();
  const [open, setOpen] = useState<GamePlayer>();
  const width = useCardWidth(2, 184);
  useEffect(() => {
    let alive = true;
    void loadLegends().then((r) => alive && setPlayers([...r.players].sort((a, b) => fame(b) - fame(a))));
    return () => {
      alive = false;
    };
  }, []);

  if (!players) return <SkeletonCard />;
  return (
    <>
      <div className="grid grid-cols-2 justify-items-center gap-3 pc:grid-cols-3 pc:gap-5 grande:grid-cols-4 ancho:grid-cols-6">
        {players.map((p) => (
          <motion.button key={p.id} type="button" whileTap={{ scale: 0.96 }} onClick={() => setOpen(p)} className="min-w-0">
            <FutCard player={p} width={width} nation={p.nation} value={p.legend ? legendTitles(p.legend) : undefined} label={t('Títulos')} />
          </motion.button>
        ))}
      </div>
      <LegendSheet player={open} onClose={() => setOpen(undefined)} />
    </>
  );
}
