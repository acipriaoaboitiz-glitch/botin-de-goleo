/* Tu jornada de un vistazo: cuánto llevas, qué falta y cuándo cierra. */
import { motion } from 'framer-motion';
import { Clock, Share2, Star, Wand2 } from 'lucide-react';
import { useState } from 'react';
import type { Fixture } from '../data/fixtures';
import { matchKey } from '../data/live/espn';
import { spring } from '../lib/core';
import { closed, closesAt, scoreOf, timeLeft, type Prediction } from '../lib/porra';
import { rpc } from '../lib/server';
import { invalidate } from '../lib/useRemote';
import { pointsFor } from '../logic/game';
import { recentForm, suggestScore } from '../logic/play';
import { t } from '../i18n';
import { Button, CountUp, ICON } from './ui';

export function RoundSummary({ matches, season, mine, token, now, title }: {
  matches: Fixture[];
  /** Todos los partidos de la competición, para saber cómo llega cada equipo */
  season: Fixture[];
  mine: Prediction[];
  token: string;
  now: number;
  title: string;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const pick = (f: Fixture) => mine.find((p) => p.match === matchKey(f));
  const done = matches.filter(pick).length;
  const missing = matches.filter((f) => !closed(f, now) && !pick(f));
  const open = matches.filter((f) => !closed(f, now));
  const next = open.length ? Math.min(...open.map(closesAt)) : undefined;
  const scored = matches.filter((f) => pick(f) && (f.score ?? f.live?.score));
  const points = scored.reduce((a, f) => a + pointsFor(scoreOf(pick(f)!), f.score ?? f.live?.score, pick(f)!.joker), 0);
  const exact = scored.filter((f) => {
    const p = pick(f)!;
    const score = f.score ?? f.live!.score;
    return p.home === score[0] && p.away === score[1];
  }).length;
  const joker = mine.some((p) => p.joker && matches.some((f) => matchKey(f) === p.match));
  const turn = 2 * Math.PI * 26;

  const fill = async () => {
    setBusy(true);
    setMessage('');
    try {
      for (const f of missing) {
        const [home, away] = suggestScore(recentForm(season, f.home), recentForm(season, f.away));
        await rpc('botin_predict', { p_token: token, p_match: matchKey(f), p_home: home, p_away: away });
      }
    } catch (e) {
      setMessage(t((e as Error).message));
    }
    setBusy(false);
    invalidate();
  };
  const share = async () => {
    const squares = scored.map((f) => {
      const n = pointsFor(scoreOf(pick(f)!), f.score ?? f.live?.score);
      return n === 10 ? '🎯' : n >= 3 ? '🟩' : n ? '🟨' : '⬛';
    }).join('');
    const text = `Botín de Goleo · ${t('La porra')} · ${title}: ${t('{n} puntos', { n: points })}\n${squares}\n${window.location.origin}`;
    try {
      if (navigator.share) return await navigator.share({ text });
      await navigator.clipboard.writeText(text);
      setMessage(t('Copiado'));
    } catch {
      /* compartir cancelado o sin permiso */
    }
  };

  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="card mt-3 p-4" style={{ backgroundImage: 'linear-gradient(135deg, rgb(0 245 140 / 0.16), transparent 55%, rgb(245 183 59 / 0.14))' }}>
      <div className="flex items-center gap-4">
        <span className="relative grid size-16 shrink-0 place-items-center">
          <svg viewBox="0 0 60 60" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="30" cy="30" r="26" fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="6" />
            <motion.circle cx="30" cy="30" r="26" fill="none" stroke="#00f58c" strokeWidth="6" strokeLinecap="round" strokeDasharray={turn} initial={{ strokeDashoffset: turn }} animate={{ strokeDashoffset: turn * (1 - (matches.length ? done / matches.length : 0)) }} />
          </svg>
          <b className="display text-xl">{done}/{matches.length}</b>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-muted">{t('Tu jornada')}</p>
          <p className="flex items-center gap-1.5 text-sm font-bold">
            {next ? <><Clock {...ICON} size={15} className="text-gold" /> {t('Cierra en {time}', { time: timeLeft(next - now) })}</> : t('Cerrado')}
          </p>
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Star size={13} className={joker ? 'fill-gold text-gold' : 'text-faint'} /> {joker ? t('comodín puesto') : t('te queda el comodín')}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="display text-5xl text-gold"><CountUp value={points} /></p>
          <p className="text-[11px] font-bold text-muted">{t('puntos')}{exact > 0 && ` · ${exact} 🎯`}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {missing.length > 0 && (
          <Button className="flex-1" disabled={busy} onClick={() => void fill()}>
            <Wand2 {...ICON} size={16} /> {busy ? t('Guardando…') : t('Rellenar los que faltan ({n})', { n: missing.length })}
          </Button>
        )}
        {scored.length > 0 && (
          <Button variant="ghost" className="flex-1" onClick={() => void share()}>
            <Share2 {...ICON} size={16} /> {t('Compartir')}
          </Button>
        )}
      </div>
      {missing.length > 0 && <p className="mt-1.5 text-[11px] text-faint">{t('Se rellenan según cómo llega cada equipo. Puedes cambiarlos hasta el cierre.')}</p>}
      {message && <p role="status" className="mt-1 text-xs font-bold text-gold">{message}</p>}
    </motion.section>
  );
}
