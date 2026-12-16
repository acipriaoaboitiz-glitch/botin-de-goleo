/* Menú de minijuegos: todas las fichas iguales, agrupadas por el tipo de juego. */
import { motion } from 'framer-motion';
import { Brain, Flame, Play, Search, Sparkles, Swords, Target, Trophy, Users, Zap, type LucideIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Route, ScreenProps } from '../App';
import { GamePreview, type PreviewKind } from '../components/GamePreview';
import { ModeChips, modeHelp } from '../components/ModeChips';
import { ICON, PageHeader, PressCard, Stagger } from '../components/ui';
import { TINTS } from '../data/gameTints';
import { today, useGameMode, useRewards } from '../lib/arcade';
import { seeded } from '../lib/core';
import { useStored } from '../lib/storage';
import { m, t } from '../i18n';

interface Game {
  to: Route;
  art: PreviewKind;
  title: string;
  text: string;
  tint: string;
  best?: string;
  record?: (n: number) => string;
  fresh?: boolean;
}

const streakRecord = (n: number) => t('racha {n}', { n });
const of = (total: number) => (n: number) => t('{n} de {total}', { n, total });

const SECTIONS: { title: string; games: Game[] }[] = [
  {
    title: m('Los que enganchan'),
    games: [
      { to: 'juegos/contrarreloj', art: 'contrarreloj', title: m('Contrarreloj'), text: m('Un minuto a tope'), tint: TINTS.contrarreloj, best: 'best-contrarreloj', record: (n) => t('{n} puntos', { n }) },
      { to: 'juegos/cadena', art: 'cadena', title: m('La cadena'), text: m('Mismo club o mismo país'), tint: TINTS.cadena, best: 'best-cadena', record: (n) => t('{n} eslabones', { n }), fresh: true },
      { to: 'juegos/buscaminas', art: 'buscaminas', title: m('Buscaminas'), text: m('Cobra antes de pisar una mina'), tint: TINTS.buscaminas, best: 'best-buscaminas', record: (n) => t('{n} puntos', { n }), fresh: true },
      { to: 'juegos/piramide', art: 'piramide', title: m('Pirámide'), text: m('Ordena a los diez'), tint: TINTS.piramide, best: 'best-piramide', record: of(10) },
    ],
  },
  {
    title: m('Duelos'),
    games: [
      { to: 'juegos/tres-en-raya', art: 'tres', title: 'TikTakToe', text: m('Solo, con un amigo o en sala privada'), tint: TINTS['tres-en-raya'], best: 'best-tres-en-raya', record: (n) => t('{n} victorias', { n }), fresh: true },
      { to: 'juegos/cartas', art: 'cartas', title: m('Cartas'), text: m('Gana en el dato que elijas'), tint: TINTS.cartas, best: 'best-cartas', record: of(8), fresh: true },
      { to: 'draft', art: 'draft', title: m('Draft'), text: m('Elige, abre sobres y gana el torneo'), tint: TINTS.draft, best: 'best-draft', record: (n) => t('nivel {n}', { n }), fresh: true },
    ],
  },
  {
    title: m('Vive el fútbol'),
    games: [
      { to: 'juegos/carrera', art: 'carrera', title: m('Tu carrera'), text: m('De la cantera a la leyenda'), tint: '#f5b73b', best: 'best-carrera', record: (n) => t('{n} puntos', { n }) },
      { to: 'juegos/bingo', art: 'bingo', title: m('Bingo'), text: m('Completa las 16 casillas'), tint: '#38bdf8', best: 'best-bingo', record: of(16) },
      { to: 'juegos/trayectoria', art: 'trayectoria', title: m('Trayectoria'), text: m('Los clubes de una leyenda'), tint: '#00f58c', best: 'best-trayectoria', record: streakRecord },
    ],
  },
  {
    title: m('Adivina'),
    games: [
      { to: 'juegos/crucigrama', art: 'crucigrama', title: m('Crucigrama'), text: m('Nueve nombres que se cruzan'), tint: TINTS.crucigrama, best: 'best-crucigrama', record: (n) => t('{n} puntos', { n }), fresh: true },
      { to: 'juegos/misterio', art: 'misterio', title: m('¿Quién es?'), text: m('Adivina al jugador en 5 intentos'), tint: '#a78bfa', best: 'best-misterio', record: streakRecord },
      { to: 'juegos/quesito', art: 'quesito', title: m('Quesito'), text: m('¿Qué plantilla es?'), tint: TINTS.quesito, best: 'best-quesito', record: streakRecord },
      { to: 'juegos/pistas', art: 'pistas', title: m('Pista a pista'), text: m('Adivina por sus rasgos'), tint: TINTS.pistas, best: 'best-pistas', record: (n) => t('en {n} intentos', { n: 9 - n }), fresh: true },
      { to: 'juegos/escudo', art: 'escudo', title: m('Escudo borroso'), text: m('Se aclara con cada fallo'), tint: TINTS.escudo, best: 'best-escudo', record: streakRecord, fresh: true },
      { to: 'juegos/apellido', art: 'apellido', title: m('Apellido'), text: m('Letra a letra, en 6 intentos'), tint: '#00f58c', best: 'best-apellido', record: streakRecord },
      { to: 'juegos/impostor', art: 'impostor', title: m('El impostor'), text: m('Caza al que no encaja'), tint: '#ff5c74', best: 'best-impostor', record: streakRecord },
      { to: 'juegos/once', art: 'once', title: m('Adivina el once'), text: m('Partidos reales y onces de la historia'), tint: '#60a5fa', best: 'best-once', record: of(11) },
    ],
  },
  {
    title: m('Cuánto sabes'),
    games: [
      { to: 'juegos/conexiones', art: 'conexiones', title: m('Conexiones'), text: m('Cuatro grupos de cuatro'), tint: '#c084fc', best: 'best-conexiones', record: of(4) },
      { to: 'juegos/menos-famoso', art: 'raro', title: m('El menos famoso'), text: m('Cuanto más raro, más puntos'), tint: TINTS['menos-famoso'], best: 'best-menos-famoso', record: (n) => t('{n} puntos', { n }), fresh: true },
      { to: 'juegos/top10', art: 'top10', title: m('Top 10'), text: m('Nombra a los máximos goleadores'), tint: '#f5b73b', best: 'best-top10', record: of(10) },
      { to: 'juegos/grid', art: 'grid', title: m('Cuadrícula 3x3'), text: m('Cruza clubes y selecciones'), tint: '#00f58c', best: 'best-grid', record: of(9) },
      { to: 'juegos/mayor-menor', art: 'mayor', title: m('Mayor o menor'), text: m('Valor y goles, cara a cara'), tint: '#38bdf8', best: 'best-mayor', record: streakRecord },
    ],
  },
  {
    title: m('A balón parado'),
    games: [
      { to: 'juegos/penaltis', art: 'penaltis', title: m('Tanda de penaltis'), text: m('Cinco lanzamientos contra un portero real'), tint: '#ff2e4c', best: 'best-penaltis', record: of(5) },
      { to: 'juegos/falta', art: 'falta', title: m('Falta directa'), text: m('Comba por encima de la barrera'), tint: '#f5b73b', best: 'best-falta', record: (n) => t('{n} puntos', { n }) },
    ],
  },
  {
    title: m('Monta tu once'),
    games: [
      { to: 'juegos/siete', art: 'siete', title: m('Siete de Siete'), text: m('Leyendas de Mundiales: gana 7 de 7'), tint: '#f5b73b', best: 'best-siete', record: of(7) },
      { to: 'juegos/naciones', art: 'naciones', title: m('Once Naciones'), text: m('Un jugador de cada país que salga'), tint: '#38bdf8', best: 'best-naciones', record: of(11) },
    ],
  },
];

/** Todos los juegos en una lista: la usan el buscador y el acceso rápido. */
export const GAMES = SECTIONS.flatMap((s) => s.games);

/** El icono de cada grupo, en el mismo orden que SECTIONS. */
const SECTION_ICONS: LucideIcon[] = [Zap, Swords, Trophy, Search, Brain, Target, Users];
const sectionId = (i: number) => `grupo-${i}`;

export function Games({ go }: ScreenProps) {
  const { playedToday, streak } = useRewards();
  const [mode] = useGameMode();
  const [active, setActive] = useState(-1);

  // Qué grupo se está viendo, para marcarlo en la barra
  useEffect(() => {
    const seen = new Set<number>();
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const e of entries) e.isIntersecting ? seen.add(Number(e.target.id.split('-')[1])) : seen.delete(Number(e.target.id.split('-')[1]));
        setActive(seen.size ? Math.min(...seen) : -1);
      },
      { rootMargin: '-96px 0px -55% 0px' },
    );
    SECTIONS.forEach((_, i) => {
      const el = document.getElementById(sectionId(i));
      if (el) watcher.observe(el);
    });
    return () => watcher.disconnect();
  }, []);

  const jump = (i: number) => document.getElementById(sectionId(i))?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <>
      <PageHeader title={t('Minijuegos')} kicker={t('{n} juegos', { n: GAMES.length })} right={<Streak />} />
      <p className="-mt-2 mb-1 flex items-center gap-1.5 text-xs text-muted">
        <Flame size={13} className={streak ? 'text-gold' : 'text-faint'} />
        {playedToday
          ? t('Racha asegurada: {n} {unit}. Vuelve mañana para sumar otro.', { n: streak, unit: streak === 1 ? t('día') : t('días') })
          : streak
            ? t('Juega hoy para no perder tu racha: {n} {unit}.', { n: streak, unit: streak === 1 ? t('día') : t('días') })
            : t('Juega cada día para encadenar una racha.')}
      </p>
      <Daily go={go} />
      <div className="mt-3">
        <ModeChips line />
        <p className="mt-1 text-center text-[11px] text-muted">{modeHelp(mode)}</p>
      </div>

      {/* Salta a cada grupo: se queda pegada arriba al bajar */}
      <nav aria-label={t('Grupos de juegos')} className="no-scrollbar sticky top-0 z-20 -mx-4 mt-3 flex gap-1.5 overflow-x-auto border-b border-white/[0.06] bg-night/[0.97] px-4 py-2 pc:backdrop-blur-xl pc:-mx-8 pc:px-8">
        {SECTIONS.map((section, i) => {
          const Icon = SECTION_ICONS[i];
          const on = i === active;
          return (
            <button
              key={section.title}
              type="button"
              aria-current={on ? 'true' : undefined}
              onClick={() => jump(i)}
              className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-bold transition-colors ${on ? 'border-volt/70 bg-volt/15 text-volt shadow-[0_0_20px_-8px_rgb(0_245_140)]' : 'border-white/[0.07] bg-white/[0.035] text-muted hover:text-ink'}`}
            >
              <Icon {...ICON} size={15} /> {t(section.title)}
            </button>
          );
        })}
      </nav>

      {SECTIONS.map((section, i) => {
        const Icon = SECTION_ICONS[i];
        return (
          <section key={section.title} id={sectionId(i)} className="scroll-mt-14">
            <h2 className="mb-2 mt-5 flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-volt">
              <Icon {...ICON} size={16} /> {t(section.title)}
              <span className="ml-auto text-[11px] font-bold normal-case tracking-normal text-faint">{section.games.length}</span>
            </h2>
            {/* En el móvil cada grupo es una fila que se desliza; en el ordenador, una cuadrícula */}
            <Stagger className="no-scrollbar -mx-4 flex scroll-px-4 snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 pc:mx-0 pc:grid pc:grid-cols-3 pc:gap-4 pc:overflow-visible pc:px-0 grande:grid-cols-4">
              {section.games.map((g) => <Tile key={g.to} game={g} onClick={() => go(g.to)} />)}
            </Stagger>
          </section>
        );
      })}
      <p className="mt-4 text-center text-xs text-faint">{t('Las monedas se guardan en este móvil. No dan ventaja en la porra ni en el fantasy.')}</p>
    </>
  );
}

/** Uno al día, el mismo para todos: grande y con su dibujo. */
function Daily({ go }: Pick<ScreenProps, 'go'>) {
  const pool = GAMES.filter((g) => g.fresh || g.best);
  const game = pool[Math.floor(seeded(today())() * pool.length)];
  const [best] = useStored<number>(game.best ?? 'best-none', 0);
  return (
    <motion.button
      type="button"
      onClick={() => go(game.to)}
      whileTap={{ scale: 0.98 }}
      className="card shine relative mt-3 grid w-full grid-cols-[1fr_auto] items-center gap-2 overflow-hidden p-3 text-left pc:grid-cols-[1fr_16rem] pc:gap-3 pc:p-4"
      style={{ backgroundImage: `linear-gradient(110deg, ${game.tint}55, transparent 65%), linear-gradient(to bottom, #131a2b, #0b0f19)` }}
    >
      <span className="min-w-0">
        <span className="inline-flex items-center gap-1 rounded-full bg-gold px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-night"><Sparkles size={11} /> {t('Juego del día')}</span>
        <span className="display mt-1.5 block text-3xl uppercase pc:mt-2 pc:text-5xl">{t(game.title)}</span>
        <span className="mt-0.5 block text-sm text-muted">{t(game.text)}</span>
        <span className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-2xl bg-volt px-5 pc:mt-3 text-sm font-extrabold text-night shadow-[0_8px_30px_-10px_rgb(0_245_140/0.6)]">
          <Play size={16} className="fill-current" /> {t('Jugar')}
        </span>
        {best > 0 && game.record && <span className="ml-3 text-xs font-extrabold text-gold">{t('Récord')} {game.record(best)}</span>}
      </span>
      <span className="block w-24 pc:w-full"><GamePreview kind={game.art} tint={game.tint} /></span>
    </motion.button>
  );
}

function Tile({ game, onClick }: { game: Game; onClick: () => void }) {
  const [best] = useStored<number>(game.best ?? 'best-none', 0);
  return (
    <PressCard onClick={onClick} className="!flex h-full !w-[44vw] min-w-0 max-w-[13rem] shrink-0 snap-start flex-col overflow-hidden pc:!w-auto pc:max-w-none pc:shrink">
      <span className="relative block p-2.5 pc:p-3" style={{ background: `linear-gradient(160deg, ${game.tint}40, transparent 80%)` }}>
        <GamePreview kind={game.art} tint={game.tint} />
        {game.fresh && <span className="absolute left-2 top-2 rounded-full bg-volt px-2 py-0.5 text-[10px] font-extrabold uppercase text-night">{t('Nuevo')}</span>}
      </span>
      <span className="flex flex-1 flex-col p-3 pt-2">
        <span className="display break-words text-[1.05rem] uppercase pc:text-xl">{t(game.title)}</span>
        <span className="mt-0.5 block text-[11px] text-muted pc:text-[13px]">{t(game.text)}</span>
        {best > 0 && game.record && <span className="mt-auto block pt-2 text-[11px] font-extrabold text-gold">{t('Récord')} {game.record(best)}</span>}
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
