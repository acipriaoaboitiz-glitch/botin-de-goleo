/* Ficha de un jugador: estado, números y de dónde sale cada punto. */
import { motion } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { play } from '../../lib/audio';
import { teamById } from '../../data/teams';
import { roundShort } from '../../lib/competition';
import { spring } from '../../lib/core';
import { average, money, useArt, type FPlayer, type PlayerGame } from '../../lib/fantasy';
import { rpc } from '../../lib/server';
import { useRemote } from '../../lib/useRemote';
import { PlayerPortrait, TeamCrest } from '../club';
import { FutCard, tierOf } from '../FutCard';
import { Button, ICON, LiveBadge, Sheet, SkeletonRows } from '../ui';
import { locale, t } from '../../i18n';

/** Solo hay dos estados que se puedan saber: la fuente no publica lesiones ni dudas. */
export function StatusBadge({ player }: { player: FPlayer }) {
  const [text, tone] = !player.active
    ? [t('Fuera de la plantilla'), 'bg-white/10 text-muted']
    : player.suspended
      ? [t('Sancionado'), 'bg-crimson text-white']
      : [t('Disponible'), 'bg-volt/15 text-volt'];
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${tone}`}>{text}</span>;
}

/** Fila de jugador: retrato, nombre, club y lo que se quiera a la derecha. */
export function PlayerRow({
  player, onClick, detail, right, children,
}: { player: FPlayer; onClick?: () => void; detail?: ReactNode; right?: ReactNode; children?: ReactNode }) {
  const art = useArt();
  return (
    <li className="card p-2">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onClick} disabled={!onClick} className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:!cursor-default">
          <PlayerPortrait player={art(player)} size={56} />
          <span className="min-w-0 flex-1">
            <span className="display block truncate text-xl">{player.name}</span>
            <span className="flex items-center gap-1.5 text-[11px] text-muted">
              <TeamCrest team={player.team} size={13} />
              <b className="text-ink">{t(player.position)}</b>
              <span className="truncate">{detail ?? t('{points} pts · media {average}', { points: player.points, average: average(player).toLocaleString(locale()) })}</span>
            </span>
            {(player.suspended || !player.active) && <StatusBadge player={player} />}
          </span>
        </button>
        {right}
      </div>
      {children}
    </li>
  );
}

/** Acción que se confirma con un segundo toque. */
export function Confirm({
  children, confirm, onConfirm, variant = 'ghost', disabled, className,
}: { children: ReactNode; confirm: string; onConfirm: () => void; variant?: 'volt' | 'ghost' | 'danger'; disabled?: boolean; className?: string }) {
  const [asked, setAsked] = useState(false);
  return (
    <Button
      variant={variant}
      disabled={disabled}
      className={className}
      onClick={() => {
        if (!asked) {
          setAsked(true);
          setTimeout(() => setAsked(false), 4000);
        } else {
          setAsked(false);
          onConfirm();
        }
      }}
    >
      {asked ? confirm : children}
    </Button>
  );
}

/** Los motivos de los puntos llegan escritos en español desde el servidor. */
function breakdownLabel(label: string): string {
  const played = /^(Más de 60 minutos|Ha jugado) \((\d+)'\)$/.exec(label);
  if (played) return `${t(played[1])} (${played[2]}')`;
  // «Gol ×2» son dos goles; «Paradas (5)», cuántas hubo
  const [, name, count = ''] = /^(.*?)( ×\d+| \(\d+\))?$/.exec(label)!;
  return t(name) + count;
}

export function PlayerSheet({ player, onClose, actions }: { player: FPlayer | undefined; onClose: () => void; actions?: ReactNode }) {
  return (
    <Sheet open={!!player} onClose={onClose} title={player?.name ?? ''}>
      {player && <Detail key={player.id} player={player} actions={actions} />}
    </Sheet>
  );
}

function Detail({ player, actions }: { player: FPlayer; actions?: ReactNode }) {
  const art = useArt();
  const games = useRemote(`player:${player.id}`, () => rpc<PlayerGame[]>('botin_player', { p_player: player.id }), 20_000);
  const [open, setOpen] = useState<string>();
  useEffect(() => play('card'), []);
  const list = games.data ?? [];
  const shown = open ?? list[0]?.match;

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-center gap-2 rounded-2xl p-3" style={{ background: `linear-gradient(160deg, ${teamById(player.team).colors[0]}4d, transparent 70%)` }}>
        <FutCard player={art(player)} width={200} value={average(player).toLocaleString(locale())} label={t('media')} nation={player.nation} position={t(player.position)} tier={tierOf(player.value)} />
        <span className="flex items-center gap-2">
          <span className="display text-lg">{teamById(player.team).name}</span>
          <StatusBadge player={player} />
        </span>
      </div>

      <dl className="grid grid-cols-4 gap-2 text-center">
        {[
          [t('Valor'), money(player.value)], [t('Puntos'), player.points], [t('Media'), average(player).toLocaleString(locale())], [t('Partidos'), player.played],
          [t('Goles'), player.goals], [t('Asist.'), player.assists], [t('Minutos'), player.minutes], [t('Dorsal'), player.number ?? '–'],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-white/[0.04] px-1 py-2">
            <dt className="text-[9px] font-extrabold uppercase tracking-widest text-muted">{label}</dt>
            <dd className="display text-xl">{value}</dd>
          </div>
        ))}
      </dl>

      {actions}

      <section>
        <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-widest text-volt">{t('De dónde salen sus puntos')}</h3>
        {games.loading && <SkeletonRows rows={3} avatar="size-7" />}
        {games.error && <p className="text-sm text-gold">{t(games.error)}</p>}
        {games.data && !list.length && <p className="rounded-2xl bg-white/[0.04] p-3 text-center text-sm text-muted">{t('Todavía no ha jugado.')}</p>}
        <ul className="space-y-1.5">
          {list.map((g) => (
            <li key={g.match} className="rounded-2xl bg-white/[0.04]">
              <button type="button" aria-expanded={shown === g.match} onClick={() => setOpen(shown === g.match ? '' : g.match)} className="flex min-h-12 w-full items-center gap-2 px-3 text-left">
                <span className="display w-12 text-sm leading-tight text-muted">{roundShort(g.home.includes(':') ? 'abroad' : 'esp.1', g.round)}</span>
                <TeamCrest team={g.home} size={20} />
                <span className="display text-lg">{g.homeScore}-{g.awayScore}</span>
                <TeamCrest team={g.away} size={20} />
                <span className="flex-1">{g.live && <LiveBadge minute="" />}</span>
                <span className={`display text-2xl ${g.points < 0 ? 'text-crimson' : g.points >= 8 ? 'text-gold' : 'text-volt'}`}>{g.points}</span>
                <ChevronDown {...ICON} size={16} className={`text-muted ${shown === g.match ? 'rotate-180' : ''}`} />
              </button>
              {shown === g.match && (
                <motion.ul initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="space-y-1 border-t border-white/[0.06] px-3 py-2">
                  {g.breakdown.map((line) => (
                    <li key={line.label} className="flex justify-between gap-3 text-sm">
                      <span className="text-muted">{breakdownLabel(line.label)}</span>
                      <span className={`display text-lg ${line.points < 0 ? 'text-crimson' : 'text-volt'}`}>{line.points > 0 ? `+${line.points}` : line.points}</span>
                    </li>
                  ))}
                </motion.ul>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-[11px] text-faint">{t('El extra por rendimiento lo calcula la app con las estadísticas del partido: no es una nota oficial.')}</p>
      </section>
    </div>
  );
}
