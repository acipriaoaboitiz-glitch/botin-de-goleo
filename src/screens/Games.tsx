/* Hub de minijuegos: tarjetas de evento con jugadores reales, monedas y racha. */
import { motion } from 'framer-motion';
import { ArrowUpDown, CircleHelp, Dice5, Globe2, Goal, Grid3x3, Target, Users, type LucideIcon } from 'lucide-react';
import type { Route, ScreenProps } from '../App';
import { Wallet } from '../components/arcade';
import { PlayerPortrait } from '../components/club';
import { ICON, PageHeader, PressCard, Stagger } from '../components/ui';
import { useGamePlayers, useRewards } from '../lib/arcade';
import { useArt, type FPlayer } from '../lib/fantasy';
import { useStored } from '../lib/storage';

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
  { to: 'juegos/misterio', icon: CircleHelp, title: '¿Quién es?', text: 'Adivina al jugador en 5 intentos', tint: '#7c3aed', coins: 'hasta 120 monedas', best: 'best-misterio', record: (n) => `racha de ${n}` },
  { to: 'juegos/mayor-menor', icon: ArrowUpDown, title: 'Mayor o menor', text: 'Valor y goles, cara a cara', tint: '#0ea5e9', coins: '10 monedas por acierto', best: 'best-mayor', record: (n) => `racha de ${n}` },
  { to: 'juegos/grid', icon: Grid3x3, title: 'Cuadrícula 3x3', text: 'Cruza clubes y selecciones', tint: '#00f58c', coins: '15 monedas por casilla', best: 'best-grid', record: (n) => `${n} de 9` },
  { to: 'juegos/penaltis', icon: Goal, title: 'Tanda de penaltis', text: 'Cinco lanzamientos contra un portero real', tint: '#ff2e4c', coins: '20 monedas por gol', best: 'best-penaltis', record: (n) => `${n} de 5` },
  { to: 'juegos/falta', icon: Target, title: 'Falta directa', text: 'Comba por encima de la barrera', tint: '#f5b73b', coins: '1 moneda cada 10 puntos', best: 'best-falta', record: (n) => `${n} puntos` },
  { to: 'juegos/once', icon: Users, title: 'Adivina el once', text: 'El equipo titular de un partido real', tint: '#2563eb', coins: '10 monedas por jugador', best: 'best-once', record: (n) => `${n} de 11` },
];

const CLASSICS: { to: Route; icon: LucideIcon; title: string }[] = [
  { to: 'juegos/siete', icon: Dice5, title: 'Siete de Siete' },
  { to: 'juegos/naciones', icon: Globe2, title: 'Once Naciones' },
];

export function Games({ go }: ScreenProps) {
  const { faces } = useGamePlayers();
  const art = useArt();
  const { playedToday, streak } = useRewards();
  const stars = [...faces].sort((a, b) => b.value - a.value);

  return (
    <>
      <PageHeader title="Minijuegos" kicker="Eventos en directo" right={<Wallet />} />
      <p className="mb-3 rounded-2xl border border-white/[0.08] bg-surface/80 px-4 py-2.5 text-xs text-muted">
        {playedToday
          ? `Racha de ${streak} ${streak === 1 ? 'día' : 'días'} asegurada. Vuelve mañana para sumar otro.`
          : streak
            ? `Juega hoy para no perder tu racha de ${streak} ${streak === 1 ? 'día' : 'días'}.`
            : 'Juega cada día para encadenar una racha.'}
      </p>
      <Stagger className="grid gap-3 sm:grid-cols-2">
        {EVENTS.map((e, i) => (
          <Card key={e.to} event={e} onClick={() => go(e.to)} star={stars[i]} art={art} />
        ))}
      </Stagger>

      <h2 className="mb-2 mt-6 text-xs font-extrabold uppercase tracking-widest text-muted">Clásicos</h2>
      <Stagger className="grid grid-cols-2 gap-3">
        {CLASSICS.map((c) => (
          <PressCard key={c.to} onClick={() => go(c.to)} className="flex items-center gap-3 p-4">
            <c.icon {...ICON} className="shrink-0 text-volt" />
            <span className="display text-xl uppercase">{c.title}</span>
          </PressCard>
        ))}
      </Stagger>
      <p className="mt-4 text-center text-xs text-faint">Las monedas se guardan en este móvil. No dan ventaja en la porra ni en el fantasy.</p>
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
        <span className="display mt-2 block text-3xl uppercase">{event.title}</span>
        <span className="mt-1 block text-xs text-ink/80">{event.text}</span>
        <span className="mt-3 flex flex-wrap gap-1.5 text-[11px] font-extrabold">
          <span className="rounded-full bg-gold/20 px-2 py-0.5 text-gold">{event.coins}</span>
          {best > 0 && <span className="rounded-full bg-white/10 px-2 py-0.5">Récord {event.record(best)}</span>}
        </span>
      </span>
    </PressCard>
  );
}
