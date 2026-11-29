import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, CircleHelp, Flame, Target, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { InviteCard, LeagueBar, ProfileGate } from '../components/Account';
import { MatchSheet } from '../components/MatchSheet';
import { PredictionCard } from '../components/PredictionCard';
import {
  Avatar, Button, CountUp, EmptyState, ICON, Item, PageHeader, Segmented, Sheet, SkeletonCard, SkeletonRows, Stagger,
} from '../components/ui';
import { currentRound, kickoffOf } from '../data/fixtures';
import { matchKey } from '../data/live/espn';
import { spring } from '../lib/core';
import { closed, usePorra, usePorraData, type RankingRow } from '../lib/porra';
import { useSession } from '../lib/session';
import { useNow } from '../lib/useRemote';

type Tab = 'partidos' | 'tabla';

export function Porra() {
  const [rules, setRules] = useState(false);
  return (
    <>
      <PageHeader
        title="La porra"
        kicker="La Liga 2026/27"
        right={
          <motion.button type="button" whileTap={{ scale: 0.9 }} onClick={() => setRules(true)} aria-label="Cómo se puntúa" className="grid size-11 place-items-center rounded-full border border-white/[0.1] bg-white/[0.05]">
            <CircleHelp {...ICON} size={22} />
          </motion.button>
        }
      />
      <ProfileGate>
        <Play />
      </ProfileGate>
      <Rules open={rules} onClose={() => setRules(false)} />
    </>
  );
}

function Play() {
  const { calendar, live, fixtures } = usePorraData();
  const { session, league, leagueId } = useSession();
  const [tab, setTab] = useState<Tab>('partidos');
  const [chosen, setRound] = useState<number>();
  const [detail, setDetail] = useState<string>();
  const now = useNow(15_000);

  const round = chosen ?? (fixtures.length ? currentRound(fixtures, new Date(now)) : 0);
  const lastRound = fixtures.reduce((a, f) => Math.max(a, f.round), 1);
  const matches = fixtures
    .filter((f) => f.round === round)
    .sort((a, b) => kickoffOf(a).getTime() - kickoffOf(b).getTime());
  const { data, error } = usePorra(league ? leagueId : null, round, matches.some((f) => f.live));

  const me = session!.id;
  const members = league ? (data?.ranking ?? []).filter((r) => r.id !== me) : [];
  const mine = data?.predictions.filter((p) => p.user === me) ?? [];
  const jokerMatch = matches.find((f) => mine.some((p) => p.joker && p.match === matchKey(f)));
  const done = matches.filter((f) => mine.some((p) => p.match === matchKey(f))).length;

  return (
    <>
      <LeagueBar withGlobal />
      {league && <div className="mt-3"><InviteCard league={league} /></div>}

      <div className="mt-3">
        <Segmented<Tab>
          label="Vista"
          value={tab}
          onChange={setTab}
          options={[{ id: 'partidos', label: 'Pronósticos' }, { id: 'tabla', label: 'Clasificación' }]}
        />
      </div>

      {calendar.status === 'loading' && (
        <div className="mt-4 grid gap-3 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <SkeletonCard key={i} />)}</div>
      )}
      {calendar.status === 'error' && (
        <div className="mt-4">
          <EmptyState art="red" title="Sin calendario" text="No se pudo descargar la jornada. Revisa tu conexión." action={<Button onClick={calendar.retry}>Reintentar</Button>} />
        </div>
      )}

      {calendar.status === 'ready' && (
        <>
          <div className="mt-4 flex items-center justify-between">
            <Button variant="ghost" disabled={round <= 1} onClick={() => setRound(round - 1)} className="!px-3">
              <ChevronLeft {...ICON} size={18} /><span className="sr-only">Jornada anterior</span>
            </Button>
            <div className="text-center">
              <p className="display text-3xl uppercase">Jornada {round}</p>
              <p className="text-xs text-muted">
                {done} de {matches.length} pronosticados{jokerMatch ? ' · comodín puesto' : ' · te queda el comodín'}
              </p>
            </div>
            <Button variant="ghost" disabled={round >= lastRound} onClick={() => setRound(round + 1)} className="!px-3">
              <ChevronRight {...ICON} size={18} /><span className="sr-only">Jornada siguiente</span>
            </Button>
          </div>

          {error && (
            <p className="mt-3 flex items-center justify-center gap-2 text-xs font-bold text-gold">
              <WifiOff {...ICON} size={14} /> {error}
            </p>
          )}

          {tab === 'partidos' ? (
            !data && !error ? (
              <div className="mt-4 grid gap-3 md:grid-cols-2">{[0, 1, 2, 3].map((i) => <SkeletonCard key={i} />)}</div>
            ) : (
              <Stagger key={`${round}-${leagueId}`} className="mt-4 grid gap-3 md:grid-cols-2">
                {matches.map((f) => (
                  <PredictionCard
                    key={f.id}
                    fixture={f}
                    data={data}
                    me={me}
                    members={members}
                    token={session!.token}
                    locked={closed(f, now)}
                    now={now}
                    jokerBusy={!!jokerMatch && closed(jokerMatch, now)}
                    goalAt={live.goalAt[matchKey(f)]}
                    onDetail={() => setDetail(f.id)}
                  />
                ))}
              </Stagger>
            )
          ) : data ? (
            <Ranking rows={data.ranking} me={me} round={round} />
          ) : (
            <div className="mt-4"><SkeletonRows rows={5} /></div>
          )}
        </>
      )}

      <MatchSheet fixtureId={detail} onClose={() => setDetail(undefined)} />
    </>
  );
}

function Ranking({ rows, me, round }: { rows: RankingRow[]; me: string; round: number }) {
  return (
    <Stagger className="mt-4 space-y-2">
      {rows.map((r, i) => {
        const leader = i === 0 && r.total > 0;
        return (
          <Item key={r.id}>
            <motion.div layout transition={spring} className={`card flex items-center gap-3 p-3 ${r.id === me ? '!border-volt/40' : ''}`}>
              <span className={`display w-6 text-center text-2xl ${leader ? 'text-gold' : 'text-faint'}`}>{i + 1}</span>
              <Avatar name={r.name} color={leader ? '#F5B73B' : '#00F58C'} />
              <div className="min-w-0 flex-1">
                <p className="display truncate text-xl">{r.name}{r.id === me && <span className="text-sm text-muted"> · tú</span>}</p>
                <p className="flex flex-wrap items-center gap-x-2.5 text-[11px] text-muted">
                  <span>J{round}: <b className="text-ink">{r.round_points}</b></span>
                  <span className="flex items-center gap-0.5" title="Plenos acertados"><Target {...ICON} size={12} /> {r.exact} {r.exact === 1 ? 'pleno' : 'plenos'}</span>
                  <span className="flex items-center gap-0.5" title="Aciertos seguidos"><Flame {...ICON} size={12} className={r.streak > 1 ? 'text-gold' : ''} /> racha {r.streak}</span>
                </p>
              </div>
              <div className="text-right">
                <p className="display text-3xl"><CountUp value={r.total} /></p>
                {r.live_points > 0
                  ? <p className="display whitespace-nowrap rounded-full bg-volt px-2 text-[13px] text-night">+{r.live_points} en vivo</p>
                  : <p className="text-[10px] text-muted">puntos</p>}
              </div>
            </motion.div>
          </Item>
        );
      })}
    </Stagger>
  );
}

function Rules({ open, onClose }: { open: boolean; onClose: () => void }) {
  const rows: [string, string, number][] = [
    ['Pleno exacto', 'Pones 2-1 y queda 2-1', 10],
    ['Ganador y misma diferencia de goles', 'Pones 3-1 y queda 2-0', 7],
    ['Ganador y fallas por un solo gol', 'Pones 2-1 y queda 2-0 o 3-1', 5],
    ['Solo el ganador (o el empate)', 'Pones 1-0 y queda 4-1', 3],
    ['Fallas el ganador, pero clavas los goles de un equipo', 'Pones 2-1 y queda 2-2', 1],
    ['Fallo total', 'Pones 2-0 y queda 1-3', 0],
  ];
  return (
    <Sheet open={open} onClose={onClose} title="Cómo se puntúa">
      <ul className="space-y-2">
        <li className="flex justify-between px-3 text-[11px] font-extrabold uppercase tracking-widest text-muted"><span>Acierto</span><span>Normal · con comodín</span></li>
        {rows.map(([label, example, points]) => (
          <li key={label} className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.04] p-3">
            <span>
              <span className="block text-sm font-bold">{label}</span>
              <span className="block text-xs text-muted">{example}</span>
            </span>
            <span className="display whitespace-nowrap text-2xl">{points} <span className="text-gold">· {points * 2}</span></span>
          </li>
        ))}
      </ul>
      <div className="mt-4 space-y-2 text-sm text-muted">
        <p><b className="text-ink">Cierre:</b> cada partido se cierra una hora antes de empezar.</p>
        <p><b className="text-ink">Comodín dorado:</b> uno por jornada. Duplica los puntos del partido que elijas. Se puede mover mientras ni ese partido ni el nuevo estén cerrados.</p>
        <p><b className="text-ink">Sin copias:</b> los pronósticos de los demás salen con candado hasta que el partido se cierra.</p>
        <p><b className="text-ink">Racha:</b> partidos seguidos acertando el ganador o el empate.</p>
        <p>Los puntos en vivo son provisionales hasta el pitido final. Sin dinero de por medio.</p>
      </div>
    </Sheet>
  );
}
