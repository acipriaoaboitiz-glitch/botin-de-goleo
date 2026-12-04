/*
 * Lo que hace el fantasy más vivo: el premio de cada día, el escudo contra cláusulas,
 * la gráfica del precio y los puntos de la jornada jugador a jugador.
 */
import { motion } from 'framer-motion';
import { Check, Gift, Shield, ShieldCheck, TrendingDown, TrendingUp } from 'lucide-react';
import { useId } from 'react';
import { play } from '../../lib/audio';
import { spring } from '../../lib/core';
import { countdown, money, useExtras, type FantasyState, type FPlayer, type PricePoint } from '../../lib/fantasy';
import { celebrate } from '../../lib/fx';
import { rpc } from '../../lib/server';
import { invalidate, useNow, useRemote } from '../../lib/useRemote';
import { locale, t } from '../../i18n';
import { ErrorNote, useAction } from '../Account';
import { TeamCrest } from '../club';
import { Button, ICON, LiveBadge } from '../ui';

/** El premio de cada día: dinero para la plantilla, y cuantos más días seguidos, más. */
export function DailyReward({ leagueId, token }: { leagueId: string; token: string }) {
  const { data } = useExtras(leagueId);
  const { busy, error, run } = useAction();
  if (!data) return null;
  const { claimed, streak, amount } = data.daily;
  const claim = () => void run(async () => {
    await rpc('botin_daily', { p_token: token, p_league: leagueId });
    celebrate('flare');
    invalidate();
  });
  return (
    <section className={`card p-3 ${claimed ? '' : '!border-gold/50 shadow-[0_0_24px_-10px_rgb(245_183_59/0.9)]'}`}>
      <div className="flex items-center gap-3">
        <motion.span className={`grid size-11 shrink-0 place-items-center rounded-xl ${claimed ? 'bg-white/[0.05] text-muted' : 'bg-gold text-night'}`} animate={claimed ? {} : { rotate: [0, -8, 8, 0] }} transition={{ duration: 0.8, repeat: Infinity, repeatDelay: 1.6 }}>
          {claimed ? <Check {...ICON} size={22} /> : <Gift {...ICON} size={22} />}
        </motion.span>
        <div className="min-w-0 flex-1">
          <p className="display truncate text-lg uppercase italic">{t('Premio diario')}</p>
          <p className="text-[11px] text-muted">{claimed ? t('Mañana te esperan {amount}', { amount: money(amount) }) : t('{amount} para tu saldo', { amount: money(amount) })}</p>
        </div>
        {!claimed && <Button disabled={busy} onClick={claim} className="shrink-0">{t('Cobrar')}</Button>}
      </div>
      {/* La racha: cada día seguido enciende una luz; a partir del sexto el premio ya es el máximo */}
      <div className="mt-2 flex gap-1" aria-label={t('Racha: {n} días', { n: streak })}>
        {Array.from({ length: 6 }, (_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${i < Math.min(streak, 6) ? 'bg-gold' : 'bg-white/12'}`} />)}
      </div>
      <ErrorNote>{error}</ErrorNote>
    </section>
  );
}

/** El escudo de tus jugadores: uno a la vez, 24 horas sin que nadie pueda pagar su cláusula. */
export function ShieldControl({ player, leagueId, token }: { player: FPlayer; leagueId: string; token: string }) {
  const { data } = useExtras(leagueId);
  const { busy, error, run } = useAction();
  const now = useNow(1000);
  if (!data) return null;
  const mine = data.shields.find((s) => s.player === player.id);
  const other = !mine && data.shields.find((s) => s.mine);
  const resting = data.resting.includes(player.id);
  const put = () => void run(async () => {
    await rpc('botin_shield', { p_token: token, p_league: leagueId, p_player: player.id });
    play('pick');
    invalidate();
  });
  return (
    <div className={`rounded-2xl p-3 ${mine ? 'border border-volt/50 bg-volt/10' : 'bg-white/[0.04]'}`}>
      {mine ? (
        <p className="flex items-center gap-2 text-sm font-bold text-volt"><ShieldCheck {...ICON} size={20} /> {t('Escudo puesto')} · <span className="display text-lg tabular-nums">{countdown(new Date(mine.until).getTime() - now)}</span></p>
      ) : (
        <>
          <Button variant="ghost" className="w-full" disabled={busy || !!other || resting} onClick={put}><Shield {...ICON} size={16} /> {t('Poner escudo 24 h')}</Button>
          <p className="mt-1 text-[11px] text-faint">{other ? t('Ya tienes un escudo puesto en otro jugador.') : resting ? t('Ha estado protegido hace poco: hay que esperar un día.') : t('Durante 24 horas nadie podrá pagar su cláusula. Solo uno a la vez.')}</p>
        </>
      )}
      <ErrorNote>{error}</ErrorNote>
    </div>
  );
}

/** La gráfica del precio, con un punto por día desde que se guarda. */
export function PriceChart({ player }: { player: FPlayer }) {
  const history = useRemote(`price:${player.id}`, () => rpc<PricePoint[]>('botin_price_history', { p_player: player.id }), 10 * 60_000);
  const id = useId().replace(/:/g, '');
  const list = history.data ?? [];
  if (!history.data) return null;
  const values = list.map((p) => p.value);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const change = list.length > 1 ? values.at(-1)! - values[0] : 0;
  const x = (i: number) => (i / Math.max(1, list.length - 1)) * 300;
  const y = (v: number) => 70 - ((v - low) / Math.max(1, high - low)) * 60;
  const line = values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const colour = change < 0 ? '#ff2e4c' : '#00f58c';
  const day = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
  return (
    <section className="rounded-2xl bg-white/[0.04] p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-extrabold uppercase tracking-widest text-volt">{t('Evolución del precio')}</h3>
        {list.length > 1 && (
          <p className={`flex items-center gap-1 text-xs font-extrabold ${change < 0 ? 'text-crimson' : 'text-volt'}`}>
            {change < 0 ? <TrendingDown {...ICON} size={14} /> : <TrendingUp {...ICON} size={14} />}
            {change > 0 ? '+' : ''}{money(change)}
          </p>
        )}
      </div>
      {list.length > 1 ? (
        <>
          <svg viewBox="0 0 300 76" preserveAspectRatio="none" className="mt-2 h-20 w-full" role="img" aria-label={t('Evolución del precio')}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={colour} stopOpacity="0.35" />
                <stop offset="1" stopColor={colour} stopOpacity="0" />
              </linearGradient>
            </defs>
            <polygon points={`0,76 ${line} 300,76`} fill={`url(#${id})`} />
            <motion.polyline points={line} fill="none" stroke={colour} strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7 }} />
          </svg>
          <p className="flex justify-between text-[10px] text-muted"><span>{day(list[0].day)}</span><span>{money(low)} – {money(high)}</span><span>{day(list.at(-1)!.day)}</span></p>
        </>
      ) : (
        <p className="mt-1 text-xs text-muted">{t('La gráfica acaba de empezar: se irá llenando un punto cada día.')}</p>
      )}
    </section>
  );
}

/** Los puntos de la jornada, jugador a jugador, con quien ha entrado desde el banquillo. */
export function LiveLines({ data, starters, players, onPlayer }: {
  data: FantasyState;
  /** Los del once congelado */
  starters: string[];
  players: Map<string, FPlayer>;
  onPlayer: (id: string) => void;
}) {
  const rows = [...data.lines].sort((a, b) => Number(b.live) - Number(a.live) || b.points - a.points);
  if (!rows.length) return <p className="card p-4 text-center text-sm text-muted">{t('En cuanto jueguen los tuyos, sus puntos saldrán aquí.')}</p>;
  return (
    <section>
      <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-widest text-muted">{t('Punto a punto')}</h3>
      <ul className="space-y-1.5">
        {rows.map((line) => {
          const p = players.get(line.player);
          if (!p) return null;
          const sub = !starters.includes(line.player);
          return (
            <motion.li key={`${line.match}-${line.player}`} layout transition={spring}>
              <button type="button" onClick={() => onPlayer(p.id)} className={`flex min-h-12 w-full items-center gap-2 rounded-2xl border px-3 text-left ${line.live ? 'border-volt/40 bg-volt/[0.07]' : 'border-white/[0.07] bg-white/[0.03]'}`}>
                <TeamCrest team={p.team} size={20} />
                <span className="min-w-0 flex-1">
                  <span className="display block truncate text-lg leading-tight">{p.name}</span>
                  {(line.captain || sub) && <span className="block text-[10px] font-extrabold uppercase tracking-widest text-gold">{[line.captain && t('Capitán ×2'), sub && t('Entra del banquillo')].filter(Boolean).join(' · ')}</span>}
                </span>
                {line.live && <LiveBadge minute="" />}
                <span className={`display text-2xl tabular-nums ${line.points < 0 ? 'text-crimson' : line.points >= 8 ? 'text-gold' : 'text-volt'}`}>{line.points}</span>
              </button>
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
}
