/* Un partido de la porra: marcador exacto, comodín, comunidad y lo que ha puesto la liga. */
import { motion } from 'framer-motion';
import { Clock, Lock, Minus, Plus, Star } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Fixture, Score } from '../data/fixtures';
import { matchKey } from '../data/live/espn';
import { teamById, type Team } from '../data/teams';
import { spring } from '../lib/core';
import { closesAt, formatWhen, scoreOf, shares, timeLeft, type PorraRound, type Prediction } from '../lib/porra';
import { rpc } from '../lib/server';
import { invalidate } from '../lib/useRemote';
import { pointsFor } from '../logic/game';
import { QUICK_SCORES, type Form } from '../logic/play';
import { MatchCard } from './MatchCard';
import { CompareTable } from './PorraExtras';
import { Avatar, ICON } from './ui';
import { t } from '../i18n';

export interface Member {
  id: string;
  name: string;
}

/** Puntos que da (o está dando) un pronóstico, con su insignia. */
export function PointsBadge({ pick, fixture }: { pick: Prediction | undefined; fixture: Fixture }) {
  const score = fixture.score ?? fixture.live?.score;
  if (!pick || !score) return null;
  const points = pointsFor(scoreOf(pick), score, pick.joker);
  const live = !fixture.score;
  const exact = pick.home === score[0] && pick.away === score[1];
  const tone = !points ? 'bg-white/[0.06] text-muted' : exact ? 'bg-gold text-night' : 'bg-volt text-night';
  return (
    <motion.span
      key={`${points}-${live}`}
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={spring}
      className={`display whitespace-nowrap rounded-full px-2.5 py-1 text-base ${tone} ${points && exact ? 'gold-flash' : ''} ${live && points ? 'shadow-[0_0_22px_rgb(0_245_140/0.6)]' : ''}`}
    >
      +{points} {t('PTS')}{live ? ` ${t('PROVISIONALES')}` : ''}
    </motion.span>
  );
}

export function PredictionCard({
  fixture, data, me, members, token, locked, now, jokerBusy, goalAt, onDetail, form,
}: {
  /** Últimos resultados de cada uno, para decidir */
  form?: [Form, Form];
  fixture: Fixture;
  data: PorraRound | undefined;
  me: string;
  /** El resto de la liga elegida; vacío en la general */
  members: Member[];
  token: string;
  locked: boolean;
  now: number;
  /** El comodín de la jornada está en un partido ya cerrado */
  jokerBusy: boolean;
  goalAt?: number;
  onDetail?: () => void;
}) {
  const key = matchKey(fixture);
  const home = teamById(fixture.home);
  const away = teamById(fixture.away);
  const mine = data?.predictions.find((p) => p.user === me && p.match === key);
  const [draft, setDraft] = useState<Score>();
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [error, setError] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const shown = draft ?? (mine ? scoreOf(mine) : undefined);

  const change = (side: 0 | 1, goals: number) => {
    const next: Score = [...(shown ?? [0, 0])];
    next[side] = goals;
    save(next);
  };
  const save = (next: Score) => {
    setDraft(next);
    setStatus('saving');
    setError('');
    clearTimeout(timer.current);
    // Se espera a que dejes de tocar para no guardar cada pulsación
    timer.current = setTimeout(async () => {
      try {
        await rpc('botin_predict', { p_token: token, p_match: key, p_home: next[0], p_away: next[1] });
        setStatus('saved');
        invalidate();
      } catch (e) {
        setDraft(undefined);
        setStatus('idle');
        setError(t((e as Error).message));
      }
    }, 500);
  };

  const toggleJoker = async () => {
    setError('');
    try {
      await rpc('botin_joker', { p_token: token, p_match: key });
      invalidate();
    } catch (e) {
      setError(t((e as Error).message));
    }
  };

  const community = shares(data?.community[key]);
  const joker = !!mine?.joker;

  return (
    <div id={`porra-${fixture.id}`} className={`relative rounded-[1.35rem] border-2 ${joker ? 'border-gold shadow-[0_0_28px_-6px_#f5b73b]' : !locked && shown ? 'border-volt/60' : 'border-transparent'}`}>
    {joker && <span aria-hidden className="absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 rounded-full bg-gold px-3 text-[10px] font-extrabold uppercase text-night">★ x2</span>}
    <MatchCard
      home={home}
      away={away}
      score={fixture.score ?? fixture.live?.score}
      minute={fixture.live?.minute}
      goalAt={goalAt}
      meta={
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>{formatWhen(fixture)}</span>
          {fixture.score ? (
            <span>{t('Final')}</span>
          ) : locked ? (
            <span className="flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 font-extrabold text-ink"><Lock {...ICON} size={11} /> {t('Cerrado')}</span>
          ) : (
            <span className="flex items-center gap-1 rounded-full bg-gold/15 px-2 py-0.5 font-extrabold text-gold"><Clock {...ICON} size={11} /> {t('Cierra en {time}', { time: timeLeft(closesAt(fixture) - now) })}</span>
          )}
        </span>
      }
      onDetail={onDetail}
      split={community ?? [0, 0, 0]}
      splitLabel={t('Pronósticos de todos')}
      footer={
        <div className="space-y-2.5">
          {locked ? (
            <div className="flex min-h-9 items-center justify-between gap-2 text-sm">
              <span className="flex items-center gap-1.5 text-muted">
                <Lock {...ICON} size={14} />
                {mine ? <>{t('Pusiste')} <b className="display text-xl text-ink">{mine.home}-{mine.away}</b></> : t('No pronosticaste')}
                {joker && <Star size={15} className="fill-gold text-gold" aria-label={t('Con comodín')} />}
              </span>
              <PointsBadge pick={mine} fixture={fixture} />
            </div>
          ) : (
            <>
              {form && (form[0].length > 0 || form[1].length > 0) && (
                <div className="flex items-center justify-between gap-2">
                  <FormDots form={form[0]} name={home.name} />
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-faint">{t('Racha')}</span>
                  <FormDots form={form[1]} name={away.name} />
                </div>
              )}
              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                <Pad team={home} value={shown?.[0]} onChange={(v) => change(0, v)} />
                <span aria-hidden className="display text-4xl text-faint">:</span>
                <Pad team={away} value={shown?.[1]} onChange={(v) => change(1, v)} />
              </div>
              <div className="flex gap-1" role="group" aria-label={t('Marcadores rápidos')}>
                {QUICK_SCORES.map(([h, a]) => {
                  const on = shown?.[0] === h && shown[1] === a;
                  return (
                    <button key={`${h}-${a}`} type="button" aria-pressed={on} onClick={() => save([h, a])} className={`display min-w-0 flex-1 rounded-xl border text-base ${on ? 'border-volt bg-volt text-night' : 'border-white/10 bg-white/[0.04]'}`}>
                      {h}-{a}
                    </button>
                  );
                })}
              </div>
              {shown && (
                <p className="text-center text-[11px] text-muted">
                  {t('Si clavas el {score}', { score: `${shown[0]}-${shown[1]}` })}: <b className="display text-base text-gold">+{joker ? 20 : 10}</b>
                </p>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted" role="status">
                  {status === 'saving' ? t('Guardando…') : shown ? t('Guardado ✓') : t('Sin pronóstico')}
                </span>
                <motion.button
                  type="button"
                  onClick={toggleJoker}
                  disabled={!mine || (jokerBusy && !joker)}
                  aria-pressed={joker}
                  title={!mine ? t('Pon primero un marcador') : jokerBusy ? t('El comodín de esta jornada ya está jugado') : t('Duplica los puntos de este partido')}
                  className={`flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-extrabold disabled:opacity-35 ${joker ? 'border-gold bg-gold text-night shadow-[0_0_22px_rgb(245_183_59/0.5)]' : 'border-gold/40 text-gold'}`}
                >
                  <Star size={14} className={joker ? 'fill-night' : ''} /> {joker ? t('Comodín x2 puesto') : t('Comodín x2')}
                </motion.button>
              </div>
            </>
          )}
          {error && <p role="alert" className="text-xs font-bold text-crimson">{error}</p>}
          <p className="text-center text-[11px] text-muted">
            {community
              ? <><b className="text-volt">{community[0]}% {t('Local')}</b> · {community[1]}% {t('Empate')} · <b className="text-gold">{community[2]}% {t('Visitante')}</b></>
              : locked
                ? t('Nadie pronosticó este partido')
                : t('Los porcentajes salen con 3 votos o al cerrarse el partido')}
          </p>
          {members.length > 0 && (locked
            ? <CompareTable fixture={fixture} data={data} rows={[{ id: me, name: t('tú'), me: true }, ...members]} />
            : <Rivals fixture={fixture} data={data} members={members} locked={locked} />)}
        </div>
      }
    />
    </div>
  );
}

/** Los goles de un equipo: grandes, con su color y un botón a cada lado. */
function Pad({ team, value, onChange }: { team: Team; value: number | undefined; onChange: (v: number) => void }) {
  const round = 'grid size-11 shrink-0 place-items-center rounded-xl border text-ink disabled:opacity-25';
  return (
    <div className="flex items-center justify-between gap-1 rounded-2xl border border-white/10 p-1" role="group" aria-label={team.name} style={{ background: `linear-gradient(180deg, ${team.colors[0]}55, rgb(0 0 0 / 0.45))` }}>
      <motion.button type="button" whileTap={{ scale: 0.82 }} className={`${round} border-white/10 bg-black/35`} aria-label={t('Restar gol a {name}', { name: team.name })} disabled={!value} onClick={() => onChange(Math.max(0, (value ?? 0) - 1))}>
        <Minus {...ICON} size={18} />
      </motion.button>
      <motion.output key={value ?? 'x'} initial={{ y: -16, opacity: 0, scale: 1.5 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={spring} className="display text-5xl italic leading-none [text-shadow:0_3px_10px_rgb(0_0_0/0.8)]">
        {value ?? '–'}
      </motion.output>
      <motion.button type="button" whileTap={{ scale: 0.82 }} className={`${round} border-volt/50 bg-volt/20`} aria-label={t('Sumar gol a {name}', { name: team.name })} onClick={() => onChange(value === undefined ? 0 : Math.min(15, value + 1))}>
        <Plus {...ICON} size={18} />
      </motion.button>
    </div>
  );
}

function FormDots({ form, name }: { form: Form; name: string }) {
  const tone = { G: 'bg-volt', E: 'bg-white/30', P: 'bg-crimson' };
  return (
    <span className="flex gap-1" role="img" aria-label={`${name}: ${form.map((r) => t(r)).join(' ')}`}>
      {form.map((r, i) => <span key={i} className={`size-2.5 rounded-full ${tone[r]}`} />)}
    </span>
  );
}

/** Lo que ha puesto cada rival: candado hasta que se cierre el partido. */
export function Rivals({ fixture, data, members, locked }: { fixture: Fixture; data: PorraRound | undefined; members: Member[]; locked: boolean }) {
  const key = matchKey(fixture);
  return (
    <ul className="no-scrollbar flex gap-1.5 overflow-x-auto" aria-label={t('Pronósticos de la liga')}>
      {members.map((m) => {
        const pick = data?.predictions.find((p) => p.user === m.id && p.match === key);
        const hidden = data?.hidden.some((h) => h.user === m.id && h.match === key);
        return (
          <li key={m.id} className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/[0.05] py-1 pl-1 pr-2.5" title={m.name}>
            <Avatar name={m.name} size={22} />
            <span className="max-w-20 truncate text-[11px] font-bold">{m.name}</span>
            {pick ? (
              <span className="display flex items-center gap-1 text-base">
                {pick.home}-{pick.away}
                {pick.joker && <Star size={11} className="fill-gold text-gold" aria-label={t('Con comodín')} />}
              </span>
            ) : hidden && !locked ? (
              <Lock {...ICON} size={12} className="text-muted" aria-label={t('Oculto hasta el cierre')} />
            ) : (
              <span className="text-[11px] text-faint">{hidden ? '…' : '—'}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
