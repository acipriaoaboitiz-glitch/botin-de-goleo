import { motion } from 'framer-motion';
import { ChevronRight } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { Score } from '../data/fixtures';
import type { Team } from '../data/teams';
import { itemVariants, spring } from '../lib/core';
import { TeamCrest } from './club';
import { useClub } from './ClubSheet';
import { CountUp, ICON, LiveBadge, StatBar } from './ui';
import { t } from '../i18n';

const GOAL_MS = 10_000;

/** Verdadero durante los 10 segundos siguientes a un gol. */
export function useJustScored(goalAt: number | undefined): boolean {
  const [now, setNow] = useState(() => Date.now());
  const active = !!goalAt && now - goalAt < GOAL_MS;
  useEffect(() => {
    if (!goalAt) return;
    setNow(Date.now());
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, goalAt + GOAL_MS - Date.now()) + 20);
    return () => clearTimeout(timer);
  }, [goalAt]);
  return active;
}

/** Tarjeta de partido estilo entrada de retransmisión, teñida con los colores de cada club. */
export function MatchCard({
  home, away, score, minute, goalAt, meta, onDetail, split, splitLabel, center, footer,
}: {
  home: Team;
  away: Team;
  score?: Score;
  /** Solo si se está jugando */
  minute?: string;
  goalAt?: number;
  meta: ReactNode;
  onDetail?: () => void;
  /** Reparto local / empate / visitante para la barra inferior (solo donde hay porra) */
  split?: [number, number, number];
  splitLabel?: string;
  /** Sustituye el marcador central */
  center?: ReactNode;
  footer?: ReactNode;
}) {
  const scored = useJustScored(goalAt);
  const openClub = useClub();

  // Pulsar el equipo abre su ficha; pulsar el resto de la tarjeta, el partido
  const side = (team: Team) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        openClub(team.id);
      }}
      aria-label={t('Ficha de {name}', { name: team.name })}
      className="relative z-10 flex min-h-11 min-w-0 flex-col items-center gap-1.5"
    >
      <TeamCrest team={team.id} size={46} />
      <span className="display w-full truncate text-center text-[15px] uppercase">{team.name}</span>
    </button>
  );

  return (
    <motion.article variants={itemVariants} onClick={onDetail} className={`card shine ${onDetail ? 'cursor-pointer' : ''} ${minute !== undefined ? '!border-crimson/40' : ''}`}>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(60% 90% at 0% 40%, ${home.colors[0]}2e, transparent 70%), radial-gradient(60% 90% at 100% 40%, ${away.colors[0]}2e, transparent 70%)`,
        }}
      />
      {scored && (
        <motion.span
          key={goalAt}
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-volt"
          initial={{ opacity: 0.55 }}
          animate={{ opacity: [0.55, 0, 0.4, 0] }}
          transition={{ duration: 1.6 }}
        />
      )}
      <div className="relative flex min-h-10 items-center justify-between gap-2 px-4 pt-2 text-[11px] font-bold text-muted">
        <span className="flex min-w-0 items-center gap-2">
          {minute !== undefined ? <LiveBadge minute={minute} /> : meta}
          {scored && <span role="status" className="goal-tag display rounded-full bg-volt px-2.5 py-0.5 text-sm text-night">{t('¡GOL!')}</span>}
        </span>
        {onDetail && (
          <motion.button type="button" transition={spring} onClick={(e) => { e.stopPropagation(); onDetail(); }} aria-label={t('Detalle de {home} contra {away}', { home: home.name, away: away.name })} className="relative z-10 -my-1 -mr-2 flex min-h-11 items-center gap-0.5 rounded-full px-2 text-volt">
            {t('Detalle')} <ChevronRight {...ICON} size={14} />
          </motion.button>
        )}
      </div>
      <div className="relative grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1 px-2 pb-3 pt-1">
        {side(home)}
        {center ?? (
          <div className="display flex items-center gap-2 px-2 text-5xl" aria-live="polite">
            {score ? (
              <>
                <CountUp value={score[0]} />
                <span className="text-faint">:</span>
                <CountUp value={score[1]} />
              </>
            ) : (
              <span className="text-2xl text-muted">VS</span>
            )}
          </div>
        )}
        {side(away)}
      </div>
      {/* Lo de abajo (pronóstico, botones) no abre la ficha al tocarlo */}
      {footer && <div onClick={(e) => e.stopPropagation()} className="relative cursor-default border-t border-white/[0.06] px-3 py-2.5">{footer}</div>}
      {split && (
        <StatBar
          label={splitLabel ?? ''}
          parts={[
            { value: split[0], color: '#00F58C', name: home.name },
            { value: split[1], color: '#64748B', name: t('Empate') },
            { value: split[2], color: '#F5B73B', name: away.name },
          ]}
        />
      )}
    </motion.article>
  );
}
