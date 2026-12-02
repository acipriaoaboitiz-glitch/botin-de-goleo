/* Draft: elige a un jugador de cada sobre hasta formar un 4-3-3 mejor que el del rival. */
import { motion } from 'framer-motion';
import { RefreshCw } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell } from '../../components/arcade';
import { PlayerPortrait, TeamCrest } from '../../components/club';
import { Hud, ResultCard } from '../../components/gamekit';
import { TacticalPitch, type PitchNode } from '../../components/TacticalPitch';
import { Button } from '../../components/ui';
import { FORMATIONS } from '../../data/formations';
import type { GamePlayer } from '../../data/pools';
import { teamById } from '../../data/teams';
import { t } from '../../i18n';
import { castFrom, useBest, useRarity, useRewards, type useGamePlayers } from '../../lib/arcade';
import { spring } from '../../lib/core';
import { useArt } from '../../lib/fantasy';
import { celebrate } from '../../lib/fx';
import { DRAFT_ROLES, draftRating, packFor, teamStrength } from '../../logic/modes';

export function Draft({ go }: ScreenProps) {
  return (
    <GameShell title={t('Draft')} kicker={t('Monta tu 4-3-3')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const REROLLS = 2;

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const pool = useMemo(() => castFrom(data), [data.all, data.faces]);
  const rarity = useRarity(data.all);
  const rating = (p: GamePlayer) => draftRating(rarity.get(p.id) ?? 0.5);
  const slots = useMemo(() => {
    const free = [...FORMATIONS['4-3-3']];
    return DRAFT_ROLES.map((role) => free.splice(free.findIndex((s) => s.role === role), 1)[0]);
  }, []);

  /** El once del rival: el mejor de un sobre de tres para cada puesto. */
  const rivalXI = () => {
    const used = new Set<string>();
    return DRAFT_ROLES.map((role) => {
      const best = [...packFor(pool, role, used, 3)].sort((a, b) => rating(b) - rating(a))[0];
      if (best) used.add(best.id);
      return best;
    });
  };
  const [rival, setRival] = useState(rivalXI);
  const [picks, setPicks] = useState<GamePlayer[]>([]);
  const [rerolls, setRerolls] = useState(REROLLS);
  const [pack, setPack] = useState<GamePlayer[]>(() => packFor(pool, DRAFT_ROLES[0], new Set()));
  const [, offerBest] = useBest('draft');
  const { award } = useRewards();
  const art = useArt();

  if (pack.length < 2) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores para este juego.')}</p>;

  const round = picks.length;
  const done = round === DRAFT_ROLES.length;
  const used = new Set(picks.map((p) => p.id));
  const mine = teamStrength(picks.map(rating));
  const theirs = teamStrength(rival.filter(Boolean).map(rating));
  const won = done && mine > theirs;

  const choose = (p: GamePlayer) => {
    const next = [...picks, p];
    setPicks(next);
    celebrate('correct');
    if (next.length === DRAFT_ROLES.length) {
      const strength = teamStrength(next.map(rating));
      offerBest(strength);
      if (strength > theirs) {
        award(40 + (strength - theirs) * 10);
        celebrate('goal', true);
      } else award(10);
      return;
    }
    setPack(packFor(pool, DRAFT_ROLES[next.length], new Set([...used, p.id])));
  };
  const reroll = () => {
    if (!rerolls) return;
    setRerolls(rerolls - 1);
    setPack(packFor(pool, DRAFT_ROLES[round], used));
  };
  const again = () => {
    setRival(rivalXI());
    setPicks([]);
    setRerolls(REROLLS);
    setPack(packFor(pool, DRAFT_ROLES[0], new Set()));
  };

  const nodes: Record<string, PitchNode> = {};
  picks.forEach((p, i) => {
    nodes[slots[i].id] = { name: p.name, player: art(p), score: rating(p), scoreKind: 'rating' };
  });
  const want = DRAFT_ROLES[round];

  return (
    <div className="space-y-3">
      <Hud items={[{ label: t('Tu nivel'), value: mine, tone: 'volt' }, { label: t('Jugadores'), value: round, of: DRAFT_ROLES.length, tone: 'muted' }, { label: t('Rival'), value: done ? theirs : '?', tone: 'crimson' }]} />
      <TacticalPitch formation="4-3-3" nodes={nodes} highlight={done ? undefined : want} />

      {done ? (
        <ResultCard
          title={won ? t('¡Tu once gana!') : mine === theirs ? t('Tablas') : t('Gana el rival')}
          good={won}
          stars={won ? (mine - theirs >= 3 ? 3 : 2) : mine === theirs ? 1 : 0}
          coins={won ? 40 + (mine - theirs) * 10 : 10}
          share={`${t('Draft')}: ${mine} - ${theirs}`}
          again={again}
          againLabel={t('Nuevo draft')}
        >
          <p className="mt-1 text-sm text-muted">{t('Tu nivel {mine} · rival {theirs}', { mine, theirs })}</p>
        </ResultCard>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold">{t('Elige un {role}', { role: t(want) })}</p>
            <Button variant="ghost" disabled={!rerolls} onClick={reroll} className="!min-h-9 !px-3 text-xs">
              <RefreshCw size={14} /> {t('Otro sobre')} ({rerolls})
            </Button>
          </div>
          <ul className="grid grid-cols-2 gap-2">
            {pack.map((p, i) => {
              const r = rating(p);
              return (
                <motion.li key={p.id} initial={{ y: 18, opacity: 0, rotateY: 40 }} animate={{ y: 0, opacity: 1, rotateY: 0 }} transition={{ ...spring, delay: i * 0.07 }}>
                  <button
                    type="button"
                    onClick={() => choose(p)}
                    className="card shine relative flex w-full flex-col items-center gap-1 p-2.5"
                    style={{ backgroundImage: `linear-gradient(165deg, ${teamById(p.team).colors[0]}55, transparent 70%)` }}
                  >
                    <span className={`display absolute left-2 top-1.5 text-3xl ${r >= 90 ? 'text-gold' : r >= 80 ? 'text-ink' : 'text-muted'}`}>{r}</span>
                    <span className="absolute right-2 top-2"><TeamCrest team={p.team} size={22} /></span>
                    <PlayerPortrait player={art(p)} size={84} bare />
                    <span className="display w-full truncate text-center text-lg uppercase">{p.name}</span>
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-muted">{t(p.position)}</span>
                  </button>
                </motion.li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
