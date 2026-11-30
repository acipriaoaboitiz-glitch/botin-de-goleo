/* Menú de minijuegos: todas las fichas iguales, agrupadas por el tipo de juego. */
import { Flame } from 'lucide-react';
import type { Route, ScreenProps } from '../App';
import { GamePreview, type PreviewKind } from '../components/GamePreview';
import { ICON, PageHeader, PressCard, Segmented, Stagger } from '../components/ui';
import { useGameMode, useRewards } from '../lib/arcade';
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
      { to: 'juegos/contrarreloj', art: 'contrarreloj', title: m('Contrarreloj'), text: m('Un minuto a tope'), tint: '#ff2e4c', best: 'best-contrarreloj', record: (n) => t('{n} puntos', { n }), fresh: true },
      { to: 'juegos/quesito', art: 'quesito', title: m('Quesito'), text: m('¿Qué plantilla es?'), tint: '#f5b73b', best: 'best-quesito', record: streakRecord, fresh: true },
      { to: 'juegos/piramide', art: 'piramide', title: m('Pirámide'), text: m('Ordena a los diez'), tint: '#c084fc', best: 'best-piramide', record: of(10), fresh: true },
    ],
  },
  {
    title: m('Vive el fútbol'),
    games: [
      { to: 'juegos/carrera', art: 'carrera', title: m('Tu carrera'), text: m('De la cantera a la leyenda'), tint: '#f5b73b', best: 'best-carrera', record: (n) => t('{n} puntos', { n }), fresh: true },
      { to: 'juegos/bingo', art: 'bingo', title: m('Bingo'), text: m('Completa las 16 casillas'), tint: '#38bdf8', best: 'best-bingo', record: of(16), fresh: true },
      { to: 'juegos/trayectoria', art: 'trayectoria', title: m('Trayectoria'), text: m('Los clubes de una leyenda'), tint: '#00f58c', best: 'best-trayectoria', record: streakRecord, fresh: true },
    ],
  },
  {
    title: m('Adivina'),
    games: [
      { to: 'juegos/misterio', art: 'misterio', title: m('¿Quién es?'), text: m('Adivina al jugador en 5 intentos'), tint: '#a78bfa', best: 'best-misterio', record: streakRecord },
      { to: 'juegos/apellido', art: 'apellido', title: m('Apellido'), text: m('Letra a letra, en 6 intentos'), tint: '#00f58c', best: 'best-apellido', record: streakRecord, fresh: true },
      { to: 'juegos/impostor', art: 'impostor', title: m('El impostor'), text: m('Caza al que no encaja'), tint: '#ff5c74', best: 'best-impostor', record: streakRecord, fresh: true },
      { to: 'juegos/once', art: 'once', title: m('Adivina el once'), text: m('Partidos reales y onces de la historia'), tint: '#60a5fa', best: 'best-once', record: of(11) },
    ],
  },
  {
    title: m('Cuánto sabes'),
    games: [
      { to: 'juegos/conexiones', art: 'conexiones', title: m('Conexiones'), text: m('Cuatro grupos de cuatro'), tint: '#c084fc', best: 'best-conexiones', record: of(4), fresh: true },
      { to: 'juegos/top10', art: 'top10', title: m('Top 10'), text: m('Nombra a los máximos goleadores'), tint: '#f5b73b', best: 'best-top10', record: of(10), fresh: true },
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
      { to: 'juegos/siete', art: 'siete', title: m('Siete de Siete'), text: m('Leyendas de Mundiales: gana 7 de 7'), tint: '#f5b73b' },
      { to: 'juegos/naciones', art: 'naciones', title: m('Once Naciones'), text: m('Un jugador de cada país que salga'), tint: '#38bdf8' },
    ],
  },
];

/** Todos los juegos en una lista: la usan el buscador y el acceso rápido. */
export const GAMES = SECTIONS.flatMap((s) => s.games);

export function Games({ go }: ScreenProps) {
  const { playedToday, streak } = useRewards();
  const [mode, setMode] = useGameMode();

  return (
    <>
      <PageHeader title={t('Minijuegos')} kicker={t('{n} juegos', { n: GAMES.length })} right={<Streak />} />
      <p className="mb-1 rounded-2xl border border-white/[0.08] bg-surface/80 px-4 py-2.5 text-xs text-muted">
        {playedToday
          ? t('Racha asegurada: {n} {unit}. Vuelve mañana para sumar otro.', { n: streak, unit: streak === 1 ? t('día') : t('días') })
          : streak
            ? t('Juega hoy para no perder tu racha: {n} {unit}.', { n: streak, unit: streak === 1 ? t('día') : t('días') })
            : t('Juega cada día para encadenar una racha.')}
      </p>
      <div className="mx-auto mt-3 max-w-md">
        <Segmented<'actual' | 'leyendas'> label={t('Jugadores')} value={mode} onChange={setMode} options={[{ id: 'actual', label: t('Normal') }, { id: 'leyendas', label: t('Leyendas') }]} />
        <p className="mt-1 text-center text-[11px] text-muted">{mode === 'actual' ? t('Todos los jugadores actuales de las siete ligas.') : t('Solo las leyendas de la historia.')}</p>
      </div>
      {SECTIONS.map((section) => (
        <section key={section.title}>
          <h2 className="mb-2 mt-5 text-xs font-extrabold uppercase tracking-widest text-volt">{t(section.title)}</h2>
          <Stagger className="grid grid-cols-2 gap-3 pc:grid-cols-3 pc:gap-4 grande:grid-cols-4">
            {section.games.map((g) => <Tile key={g.to} game={g} onClick={() => go(g.to)} />)}
          </Stagger>
        </section>
      ))}
      <p className="mt-4 text-center text-xs text-faint">{t('Las monedas se guardan en este móvil. No dan ventaja en la porra ni en el fantasy.')}</p>
    </>
  );
}

function Tile({ game, onClick }: { game: Game; onClick: () => void }) {
  const [best] = useStored<number>(game.best ?? 'best-none', 0);
  return (
    <PressCard onClick={onClick} className="!flex h-full min-w-0 flex-col overflow-hidden">
      <span className="relative block p-3" style={{ background: `linear-gradient(160deg, ${game.tint}40, transparent 80%)` }}>
        <GamePreview kind={game.art} tint={game.tint} />
        {game.fresh && <span className="absolute left-2 top-2 rounded-full bg-volt px-2 py-0.5 text-[10px] font-extrabold uppercase text-night">{t('Nuevo')}</span>}
      </span>
      <span className="flex flex-1 flex-col p-3 pt-2">
        <span className="display hyphens-auto break-words text-xl uppercase pc:text-2xl">{t(game.title)}</span>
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
