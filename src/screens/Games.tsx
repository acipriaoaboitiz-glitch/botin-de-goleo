/* Hub de minijuegos: tarjetas de evento con jugadores reales, monedas y racha. */
import { motion } from 'framer-motion';
import { ArrowUpDown, CircleHelp, Dice5, Flame, Globe2, Goal, Grid3x3, Target, Users, type LucideIcon } from 'lucide-react';
import type { Route, ScreenProps } from '../App';
import { PlayerPortrait } from '../components/club';
import { ICON, PageHeader, PressCard, Stagger } from '../components/ui';
import { LeagueCarousel } from '../components/LeagueCarousel';
import { famous } from '../data/pools';
import { useGamePlayers, useMode, useRewards } from '../lib/arcade';
import { useArt, type FPlayer } from '../lib/fantasy';
import { useStored } from '../lib/storage';
import { m, t } from '../i18n';

interface Event {
  to: Route;
  icon: LucideIcon;
  title: string;
  text: string;
  tint: string;
  coins: string;
  best: string;
  record: (n: number) => string;
}

const EVENTS: Event[] = [
  { to: 'juegos/misterio', icon: CircleHelp, title: m('¿Quién es?'), text: m('Adivina al jugador en 5 intentos'), tint: '#7c3aed', coins: m('hasta 120 monedas'), best: 'best-misterio', record: (n) => t('racha {n}', { n }) },
  { to: 'juegos/mayor-menor', icon: ArrowUpDown, title: m('Mayor o menor'), text: m('Valor y goles, cara a cara'), tint: '#0ea5e9', coins: m('10 monedas por acierto'), best: 'best-mayor', record: (n) => t('racha {n}', { n }) },
  { to: 'juegos/grid', icon: Grid3x3, title: m('Cuadrícula 3x3'), text: m('Cruza clubes y selecciones'), tint: '#00f58c', coins: m('15 monedas por casilla'), best: 'best-grid', record: (n) => t('{n} de {total}', { n, total: 9 }) },
  { to: 'juegos/penaltis', icon: Goal, title: m('Tanda de penaltis'), text: m('Cinco lanzamientos contra un portero real'), tint: '#ff2e4c', coins: m('20 monedas por gol'), best: 'best-penaltis', record: (n) => t('{n} de {total}', { n, total: 5 }) },
  { to: 'juegos/falta', icon: Target, title: m('Falta directa'), text: m('Comba por encima de la barrera'), tint: '#f5b73b', coins: m('1 moneda cada 10 puntos'), best: 'best-falta', record: (n) => t('{n} puntos', { n }) },
  { to: 'juegos/once', icon: Users, title: m('Adivina el once'), text: m('Partidos reales y onces de la historia'), tint: '#2563eb', coins: m('10 monedas por jugador'), best: 'best-once', record: (n) => t('{n} de {total}', { n, total: 11 }) },
];

const CLASSICS: { to: Route; icon: LucideIcon; title: string }[] = [
  { to: 'juegos/siete', icon: Dice5, title: m('Siete de Siete') },
  { to: 'juegos/naciones', icon: Globe2, title: m('Once Naciones') },
];

export function Games({ go }: ScreenProps) {
  const [mode, setMode] = useMode();
  const { faces } = useGamePlayers();
  const art = useArt();
  const { playedToday, streak } = useRewards();
  const stars = famous(faces, EVENTS.length * 2);

  return (
    <>
      <PageHeader title={t('Minijuegos')} kicker={t('Eventos en directo')} right={<Streak />} />
      <LeagueCarousel value={mode} onChange={setMode} modes />
      <p className="mb-3 rounded-2xl border border-white/[0.08] bg-surface/80 px-4 py-2.5 text-xs text-muted">
        {playedToday
          ? t('Racha asegurada: {n} {unit}. Vuelve mañana para sumar otro.', { n: streak, unit: streak === 1 ? t('día') : t('días') })
          : streak
            ? t('Juega hoy para no perder tu racha: {n} {unit}.', { n: streak, unit: streak === 1 ? t('día') : t('días') })
            : t('Juega cada día para encadenar una racha.')}
      </p>
      <Stagger className="grid gap-3 sm:grid-cols-2">
        {EVENTS.map((e, i) => (
          <Card key={e.to} event={e} onClick={() => go(e.to)} star={stars[i]} art={art} />
        ))}
      </Stagger>

      <h2 className="mb-2 mt-6 text-xs font-extrabold uppercase tracking-widest text-muted">{t('Clásicos')}</h2>
      <Stagger className="grid grid-cols-2 gap-3">
        {CLASSICS.map((c) => (
          <PressCard key={c.to} onClick={() => go(c.to)} className="flex items-center gap-3 p-4">
            <c.icon {...ICON} className="shrink-0 text-volt" />
            <span className="display text-xl uppercase">{t(c.title)}</span>
          </PressCard>
        ))}
      </Stagger>
      <p className="mt-4 text-center text-xs text-faint">{t('Las monedas se guardan en este móvil. No dan ventaja en la porra ni en el fantasy.')}</p>
    </>
  );
}

function Card({ event, onClick, star, art }: { event: Event; onClick: () => void; star?: FPlayer; art: ReturnType<typeof useArt> }) {
  const [best] = useStored<number>(event.best, 0);
  return (
    <PressCard onClick={onClick} className="min-h-40 p-4">
      <span aria-hidden className="absolute inset-0" style={{ background: `linear-gradient(120deg, ${event.tint}55, transparent 62%)` }} />
      {star && (
        <motion.span aria-hidden className="absolute -bottom-1 -right-2" initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 0.95 }}>
          <PlayerPortrait player={art(star)} size={132} bare />
        </motion.span>
      )}
      <span className="relative block max-w-[66%]">
        <event.icon {...ICON} size={26} style={{ color: event.tint }} />
        <span className="display mt-2 block hyphens-auto break-words text-3xl uppercase">{t(event.title)}</span>
        <span className="mt-1 block text-xs text-ink/80">{t(event.text)}</span>
        <span className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-extrabold">
          <span className="rounded-full bg-gold/20 px-2 py-0.5 text-gold">{t(event.coins)}</span>
          {best > 0 && <span className="rounded-full bg-white/10 px-2 py-0.5">{t('Récord')} {event.record(best)}</span>}
        </span>
      </span>
    </PressCard>
  );
}

/** Días seguidos jugando. */
function Streak() {
  const { streak } = useRewards();
  return (
    <span className="flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.05] px-3.5" title={t('Días seguidos jugando')}>
      <Flame {...ICON} size={17} className={streak ? 'text-gold' : 'text-faint'} />
      <b className="display text-xl">{streak}</b>
    </span>
  );
}
