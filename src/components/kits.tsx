/*
 * Tu camiseta: la de cualquier club de las siete ligas. La elegida sale como tu
 * foto de perfil y se guarda en este móvil.
 */
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { competitionByCode, LALIGA } from '../data/competitions';
import { loadSquads } from '../data/pools';
import { TEAMS, teamById } from '../data/teams';
import { t } from '../i18n';
import { spring } from '../lib/core';
import { useStored } from '../lib/storage';
import { isOldShirt, TeamCrest, TeamShirt } from './club';
import { LeagueCarousel } from './LeagueCarousel';
import { ICON, Sheet, SkeletonRows } from './ui';

export type MyKit =
  | { kind: 'none' }
  | { kind: 'club'; league: string; team: string };

/** La elegida. Lo guardado que ya no existe cuenta como ninguna. */
export function useMyKit() {
  const [saved, setKit] = useStored<MyKit>('camiseta', { kind: 'none' });
  const kit: MyKit = saved.kind === 'club' ? saved : { kind: 'none' };
  return [kit, setKit] as const;
}

/** La camiseta elegida, o nada si no hay ninguna. */
export function KitArt({ kit, size }: { kit: MyKit; size: number }): ReactNode {
  return kit.kind === 'club' ? <ClubKit league={kit.league} team={kit.team} size={size} /> : null;
}

/** Los clubes de fuera de España solo se conocen después de cargar su liga. */
function useLeagueTeams(league: string): string[] | undefined {
  const [teams, setTeams] = useState<{ league: string; ids: string[] }>();
  useEffect(() => {
    let alive = true;
    const load = league === LALIGA.code
      ? Promise.resolve(TEAMS.map((x) => x.id))
      : loadSquads(league).then((r) => [...new Set(r.players.map((p) => p.team))]);
    void load.then((ids) => alive && setTeams({ league, ids: [...ids].sort((a, b) => teamById(a).name.localeCompare(teamById(b).name)) }));
    return () => {
      alive = false;
    };
  }, [league]);
  return teams?.league === league ? teams.ids : undefined;
}

function ClubKit({ league, team, size }: { league: string; team: string; size: number }) {
  // Hasta que carga su liga no se sabe ni el nombre ni los colores
  if (!useLeagueTeams(league)) return <span style={{ width: size, height: size * 0.78 }} />;
  return <TeamShirt team={team} size={size} />;
}

/** Con qué club se abre el escaparate. */
export interface KitChoice {
  league?: string;
  team?: string;
}

export function KitsSheet({ open, onClose, initial }: { open: boolean; onClose: () => void; initial?: KitChoice }) {
  return (
    <Sheet open={open} onClose={onClose} title={t('Equipaciones')}>
      {open && <Gallery initial={initial} />}
    </Sheet>
  );
}

/** Escaparate: arriba el club que miras, con su camiseta; debajo, todos los de la liga. */
function Gallery({ initial }: { initial?: KitChoice }) {
  const [mine, setMine] = useMyKit();
  const [league, setLeague] = useState(initial?.league ?? (mine.kind === 'club' ? mine.league : LALIGA.code));
  const [picked, setPicked] = useState(initial?.team ?? (mine.kind === 'club' ? mine.team : ''));
  const teams = useLeagueTeams(league);
  const team = teams?.includes(picked) ? picked : teams?.[0];
  const color = team ? teamById(team).colors[0] : competitionByCode(league).color;

  return (
    <div className="space-y-3">
      <div className="-mx-3">
        <LeagueCarousel value={league} onChange={setLeague} />
      </div>

      {team ? (
        <section className="card p-3" style={{ backgroundImage: `radial-gradient(90% 80% at 50% 0%, ${color}55, transparent 70%)` }}>
          <div className="flex items-center justify-center gap-2">
            <TeamCrest team={team} size={32} />
            <h3 className="display min-w-0 truncate text-2xl uppercase">{teamById(team).name}</h3>
          </div>
          <motion.div key={team} initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="mx-auto mt-2 w-fit">
            <TeamShirt team={team} size={200} />
          </motion.div>
          {isOldShirt(team) && <p className="mt-1 text-center text-[11px] font-bold text-gold">{t('Camiseta de una temporada anterior')}</p>}
          <button
            type="button"
            aria-pressed={mine.kind === 'club' && mine.team === team}
            onClick={() => setMine({ kind: 'club', league, team })}
            className={`mx-auto mt-2 flex items-center justify-center gap-2 rounded-2xl border px-5 text-sm font-bold ${mine.kind === 'club' && mine.team === team ? 'border-volt bg-volt/15 text-volt' : 'border-white/15 bg-black/25'}`}
          >
            {mine.kind === 'club' && mine.team === team && <Check {...ICON} size={16} />}
            {t('Usar de foto de perfil')}
          </button>
        </section>
      ) : (
        <SkeletonRows rows={3} />
      )}

      <ul className="grid grid-cols-3 gap-2 pc:grid-cols-5">
        {teams?.map((id) => (
          <li key={id} className="min-w-0">
            <button
              type="button"
              aria-pressed={id === team}
              onClick={() => setPicked(id)}
              className={`flex h-full w-full min-w-0 flex-col items-center justify-between gap-1 rounded-2xl border p-2 ${id === team ? 'border-volt bg-volt/10' : 'border-white/[0.07] bg-white/[0.03]'}`}
            >
              <span className="grid h-16 place-items-center"><TeamShirt team={id} size={62} /></span>
              <span className="w-full truncate text-[11px] font-bold">{teamById(id).name}</span>
            </button>
          </li>
        ))}
      </ul>

      <p className="text-center text-[11px] text-faint">{t('La que elijas sale como tu foto de perfil en este móvil.')}</p>
      {mine.kind !== 'none' && (
        <button type="button" onClick={() => setMine({ kind: 'none' })} className="block w-full text-center text-xs text-muted underline">
          {t('Quitar mi camiseta')}
        </button>
      )}
    </div>
  );
}
