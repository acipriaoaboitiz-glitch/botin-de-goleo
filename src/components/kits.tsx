/*
 * Tu camiseta: las del Unicaja de baloncesto 2026/27 (dibujadas a partir de las
 * que presentó el club, sin patrocinadores) y las de los clubes de las siete
 * ligas. La elegida sale como tu foto de perfil y se guarda en este móvil.
 */
import { Check } from 'lucide-react';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { REAL_ART } from '../config';
import { COMPETITIONS, LALIGA } from '../data/competitions';
import { loadSquads } from '../data/pools';
import { TEAMS, teamById } from '../data/teams';
import { t } from '../i18n';
import { useStored } from '../lib/storage';
import { DrawnShirt, TeamShirt, useKit } from './club';
import { ICON, Sheet, SkeletonRows } from './ui';

export type MyKit =
  | { kind: 'none' }
  | { kind: 'unicaja'; side: 'home' | 'away' }
  | { kind: 'club'; league: string; team: string; side: 'home' | 'away' };

const UNICAJA_BADGE = 'https://r2.thesportsdb.com/images/media/team/badge/xp0jou1792766377.png';
const UNICAJA_NEWS = 'https://www.unicajabaloncesto.com/noticia/ver/id/334969/titulo/cada-linea-cuenta.html';

const TANK = 'M17 3H24Q25 17 32 17T40 3H47Q46 22 57 29L56 72H8L7 29Q18 22 17 3Z';

/** Camiseta de tirantes del Unicaja 2026/27: la verde con franjas moradas o la blanca. */
export function UnicajaShirt({ side, size = 80 }: { side: 'home' | 'away'; size?: number }) {
  const id = useId();
  const home = side === 'home';
  const base = home ? '#0b7a45' : '#f6f7f8';
  const trim = home ? '#ffffff' : '#0b6b45';
  return (
    <svg width={size * 0.86} height={size} viewBox="3 0 58 75" aria-hidden className="shrink-0 drop-shadow-[0_6px_8px_rgb(0_0_0/0.55)]">
      <clipPath id={`${id}c`}>
        <path d={TANK} />
      </clipPath>
      <linearGradient id={`${id}s`} x1="0" x2="1">
        <stop offset="0" stopColor="#000" stopOpacity="0.3" />
        <stop offset="0.35" stopColor="#fff" stopOpacity="0.12" />
        <stop offset="0.65" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity="0.3" />
      </linearGradient>
      {/* La trama: la espuma que dejan las olas en la orilla */}
      <pattern id={`${id}f`} width="9" height="4" patternUnits="userSpaceOnUse">
        <path d="M0 2Q2.2 0 4.5 2T9 2" fill="none" stroke={home ? '#fff' : '#0b6b45'} strokeOpacity={home ? 0.16 : 0.12} strokeWidth="0.6" />
        <circle cx="2" cy="3.2" r="0.4" fill={home ? '#fff' : '#5b2a86'} opacity="0.22" />
      </pattern>
      <g clipPath={`url(#${id}c)`}>
        <rect width="64" height="75" fill={base} />
        {home ? (
          <>
            {/* franjas moradas que bajan del pecho y se van apagando */}
            {[[9, 30], [16, 26], [23, 33], [38, 33], [45, 26], [52, 30]].map(([x, h]) => (
              <rect key={x} x={x} width="4" height={h} fill="#5b2a86" opacity="0.92" />
            ))}
            {[24, 29, 34].map((y, i) => <rect key={y} y={y} width="64" height="1.6" fill="#5b2a86" opacity={0.7 - i * 0.2} />)}
            {[56, 61, 66].map((y, i) => <rect key={y} y={y} width="64" height="1.2" fill="#5b2a86" opacity={0.3 + i * 0.2} />)}
          </>
        ) : (
          <>
            {[48, 53, 58, 63, 68].map((y, i) => (
              <rect key={y} y={y} width="64" height="1.1" fill={i % 2 ? '#5b2a86' : '#0b7a45'} opacity={0.12 + i * 0.12} />
            ))}
            <path d="M40 3Q41 12 45 17L49 15Q46 9 47 3Z" fill="#5b2a86" />
            {[27, 32].map((x) => <rect key={x} x={x} y="58" width="3" height="14" fill="#0b7a45" opacity="0.35" />)}
          </>
        )}
        <rect width="64" height="75" fill={`url(#${id}f)`} />
        <rect width="64" height="75" fill={`url(#${id}s)`} />
      </g>
      {/* ribetes de cuello y sisas */}
      <path d="M24 3Q25 17 32 17T40 3" fill="none" stroke={trim} strokeWidth="2.4" />
      <path d="M17 3Q18 22 7 29M47 3Q46 22 57 29" fill="none" stroke={trim} strokeWidth="2.4" />
      {!home && <path d="M22.4 3Q23.4 19 32 19T41.6 3" fill="none" stroke="#5b2a86" strokeWidth="0.9" />}
      <path d={TANK} fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth="0.6" />
      {REAL_ART && <image href={UNICAJA_BADGE} x="22" y="25" width="20" height="22" preserveAspectRatio="xMidYMid meet" />}
    </svg>
  );
}

/** La camiseta elegida, o nada si no hay ninguna. */
export function KitArt({ kit, size }: { kit: MyKit; size: number }): ReactNode {
  if (kit.kind === 'unicaja') return <UnicajaShirt side={kit.side} size={size} />;
  if (kit.kind === 'club') {
    return <ClubKit league={kit.league} team={kit.team} side={kit.side} size={size} />;
  }
  return null;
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

function ClubKit({ league, team, side, size }: { league: string; team: string; side: 'home' | 'away'; size: number }) {
  // Hasta que carga su liga no se sabe ni el nombre ni los colores
  if (!useLeagueTeams(league)) return <span style={{ width: size, height: size * 0.78 }} />;
  return side === 'home' ? <TeamShirt team={team} size={size} /> : <DrawnShirt team={team} side="away" size={size} />;
}

function Option({ chosen, label, onClick, disabled, children }: { chosen: boolean; label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      disabled={disabled}
      onClick={onClick}
      className={`relative flex h-40 min-w-0 flex-col items-center justify-between gap-2 rounded-2xl border p-3 ${chosen ? 'border-volt bg-volt/10' : 'border-white/10 bg-white/[0.04]'}`}
    >
      {chosen && <Check {...ICON} size={18} className="absolute right-2 top-2 text-volt" />}
      <span className="grid min-h-0 flex-1 place-items-center">{children}</span>
      <span className="text-[11px] font-extrabold uppercase tracking-widest text-muted">{label}</span>
    </button>
  );
}

const heading = 'mb-2 mt-5 text-[11px] font-extrabold uppercase tracking-widest text-volt';

export function KitsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title={t('Equipaciones')}>
      {open && <Gallery />}
    </Sheet>
  );
}

function Gallery() {
  const [mine, setMine] = useStored<MyKit>('camiseta', { kind: 'none' });
  const [league, setLeague] = useState(mine.kind === 'club' ? mine.league : LALIGA.code);
  const [picked, setPicked] = useState(mine.kind === 'club' ? mine.team : '');
  const teams = useLeagueTeams(league);
  const team = teams?.includes(picked) ? picked : teams?.[0];
  const hasAway = !!useKit(team ?? '', 'away');
  const field = 'w-full rounded-2xl border border-white/10 bg-surface px-3 font-bold';

  return (
    <>
      <p className="text-xs text-muted">{t('La que elijas sale como tu foto de perfil en este móvil.')}</p>

      <h3 className={heading}>Unicaja 2026/27 · {t('Baloncesto')}</h3>
      <div className="grid grid-cols-2 gap-3">
        {(['home', 'away'] as const).map((side) => (
          <Option key={side} chosen={mine.kind === 'unicaja' && mine.side === side} label={side === 'home' ? t('1ª equipación') : t('2ª equipación')} onClick={() => setMine({ kind: 'unicaja', side })}>
            <UnicajaShirt side={side} size={104} />
          </Option>
        ))}
      </div>
      <a href={UNICAJA_NEWS} target="_blank" rel="noreferrer" className="mt-2 block text-center text-xs text-muted underline">
        {t('Dibujadas a partir de las que presentó el club (Joma)')}
      </a>

      <h3 className={heading}>{t('Tu equipo de fútbol')}</h3>
      <div className="grid grid-cols-2 gap-3">
        <select aria-label={t('Competición')} value={league} onChange={(e) => setLeague(e.target.value)} className={field}>
          {COMPETITIONS.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
        </select>
        <select aria-label={t('Equipo')} value={team ?? ''} onChange={(e) => setPicked(e.target.value)} disabled={!teams} className={field}>
          {teams?.map((id) => <option key={id} value={id}>{teamById(id).name}</option>)}
        </select>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {team ? (['home', 'away'] as const).map((side) => (
          <Option key={`${team}-${side}`} disabled={side === 'away' && !hasAway} chosen={mine.kind === 'club' && mine.team === team && mine.side === side} label={side === 'home' ? t('Local') : t('Visitante')} onClick={() => setMine({ kind: 'club', league, team, side })}>
            {side === 'home' ? <TeamShirt team={team} size={104} /> : <DrawnShirt team={team} side="away" size={104} />}
          </Option>
        )) : <div className="col-span-2"><SkeletonRows rows={2} /></div>}
      </div>

      {mine.kind !== 'none' && (
        <button type="button" onClick={() => setMine({ kind: 'none' })} className="mt-4 block w-full text-center text-xs text-muted underline">
          {t('Quitar mi camiseta')}
        </button>
      )}
    </>
  );
}
