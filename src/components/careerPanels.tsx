/* Las partes de la carrera: lo que ofrece cada fichaje, cuánto llevas, el historial, la vitrina y la evolución. */
import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { m, t } from '../i18n';
import { spring } from '../lib/core';
import { rarityOf } from '../logic/rarity';
import { END_AGE, START_AGE, type Role, type Season } from '../logic/career';
import { OvrChart } from './career';

const ROLE: Record<Role, { text: string; tone: string }> = {
  estrella: { text: m('Estrella del equipo'), tone: 'bg-gold text-night' },
  titular: { text: m('Titular'), tone: 'bg-volt text-night' },
  rotacion: { text: m('Rotación'), tone: 'bg-sky-400 text-night' },
  suplente: { text: m('Suplente'), tone: 'bg-white/20 text-ink' },
};

/** Lo que te espera en ese club: tu papel, los partidos que caben esperar y los títulos a tiro. */
export function OfferFacts({ role, games, titles }: { role: Role; games: number; titles: number }) {
  return (
    <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold grande:justify-center">
      <span className={`rounded-full px-2 py-0.5 uppercase tracking-wide ${ROLE[role].tone}`}>{t(ROLE[role].text)}</span>
      <span className="text-muted">≈ {t('{n} partidos', { n: games })}</span>
      <span className="text-gold" aria-label={t('Opciones de título: {n} de 3', { n: titles })}>{'★'.repeat(titles)}<span className="text-white/20">{'★'.repeat(3 - titles)}</span></span>
    </span>
  );
}

/** Cuánto llevas de carrera y lo que vas sumando para la leyenda. */
export function AgeBar({ age, score, trophies }: { age: number; score: number; trophies: number }) {
  const done = Math.min(1, (age - START_AGE) / (END_AGE - START_AGE));
  return (
    <div className="mt-2 rounded-xl bg-black/30 p-2.5">
      <div className="flex items-baseline justify-between text-[10px] font-extrabold uppercase tracking-widest text-muted">
        <span>{t('Puntos de leyenda')} <b className="display text-xl text-gold">{score}</b></span>
        <span>{t('Títulos')} <b className="display text-xl text-gold">{trophies}</b></span>
      </div>
      <div className="relative mt-1 h-2 rounded-full bg-white/10" role="img" aria-label={t('{n} años', { n: age })}>
        <motion.span className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-volt to-gold" initial={false} animate={{ width: `${done * 100}%` }} transition={spring} />
      </div>
      <div className="mt-0.5 flex justify-between text-[10px] font-bold text-faint"><span>{START_AGE}</span><span>{END_AGE}</span></div>
    </div>
  );
}

/** Temporada a temporada, la última arriba. */
export function History({ seasons, badge, clubName, cups }: {
  seasons: Season[];
  badge: (club: string) => ReactNode;
  clubName: (club: string) => string;
  cups: (season: Season) => ReactNode;
}) {
  return (
    <ol className="space-y-1.5">
      {[...seasons].reverse().map((s, i) => {
        const rarity = rarityOf(s.ovr);
        return (
          <motion.li key={s.age} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 8) * 0.04 }} className="card flex items-center gap-2.5 !p-2.5" style={{ borderLeft: `4px solid ${rarity.color}` }}>
            <span className="w-8 shrink-0 text-center">
              <b className="display block text-xl leading-none">{s.age}</b>
              <span className="text-[8px] font-extrabold uppercase text-faint">{t('Edad')}</span>
            </span>
            {badge(s.club)}
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1">
                <span className="display truncate text-lg uppercase leading-tight">{clubName(s.club)}</span>
                <span className="flex shrink-0 items-center">{cups(s)}</span>
              </span>
              <span className="block text-[11px] text-muted">{t('PJ')} <b className="text-ink">{s.games}</b> · {t('GLS')} <b className="text-ink">{s.goals}</b> · {t('AST')} <b className="text-ink">{s.assists}</b></span>
            </span>
            <b className="display grid size-10 shrink-0 place-items-center rounded-xl bg-black/45 text-2xl" style={{ color: rarity.color }}>{s.ovr}</b>
          </motion.li>
        );
      })}
    </ol>
  );
}

/** La vitrina: lo ganado, y los huecos de lo que aún falta. */
export function Trophies({ won, missing }: {
  won: { id: string; n: number; name: string; art: ReactNode }[];
  missing: { id: string; name: string; icon: string }[];
}) {
  return (
    <div className="card grid grid-cols-3 gap-2 !p-3 pc:grid-cols-4" style={{ backgroundImage: 'radial-gradient(circle at 50% 0, rgb(245 183 59 / 0.14), transparent 65%)' }}>
      {won.map((w) => (
        <motion.div key={w.id} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={spring} className="flex min-w-0 flex-col items-center gap-1 rounded-xl border border-gold/40 bg-black/40 p-2 text-center">
          {w.art}
          <b className="display text-lg leading-none text-gold">×{w.n}</b>
          <span className="w-full text-[10px] font-bold leading-tight [overflow-wrap:anywhere]">{w.name}</span>
        </motion.div>
      ))}
      {missing.map((x) => (
        <div key={x.id} className="flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-white/15 p-2 text-center">
          <span aria-hidden className="text-3xl opacity-25 grayscale">{x.icon}</span>
          <span className="w-full text-[10px] font-bold leading-tight text-faint [overflow-wrap:anywhere]">{x.name}</span>
        </div>
      ))}
    </div>
  );
}

/** La gráfica de la media, con tu mejor temporada. */
export function Progress({ seasons, now }: { seasons: Season[]; now: number }) {
  const best = [...seasons].sort((a, b) => b.goals + b.assists - (a.goals + a.assists))[0];
  const peak = Math.max(now, ...seasons.map((s) => s.ovr));
  const tiles: [string, string | number][] = [
    [t('Media máxima'), peak],
    [t('Mejor temporada'), t('{age} años · {n} goles y asist.', { age: best.age, n: best.goals + best.assists })],
  ];
  return (
    <div className="card !p-3">
      <OvrChart seasons={seasons} now={now} />
      <div className="mt-2 grid grid-cols-2 gap-2">
        {tiles.map(([label, value]) => (
          <div key={label} className="rounded-xl bg-black/30 p-2 text-center">
            <p className="text-[9px] font-extrabold uppercase tracking-widest text-muted">{label}</p>
            <p className="display text-lg leading-tight">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
