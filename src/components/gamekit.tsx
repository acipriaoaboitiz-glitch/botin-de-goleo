/* Lo que da a todos los minijuegos el mismo marco: cómo se juega, resultado y compartir. */
import { motion } from 'framer-motion';
import { CircleHelp, Flame, Share2, Star } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useRewards } from '../lib/arcade';
import { shuffle, spring } from '../lib/core';
import { useStored } from '../lib/storage';
import { GAMES } from '../screens/Games';
import { m, t } from '../i18n';
import { currentGame } from '../data/gameTints';
import { GamePreview } from './GamePreview';
import { Button, CountUp, ICON, Sheet } from './ui';
import { fmtCoins, paid } from '../logic/arcade';

const HELP: Record<string, string[]> = {
  contrarreloj: [m('Club o país: responde todo lo que puedas en 60 segundos. Encadenar multiplica los puntos y fallar quita tiempo.'), m('Cada cinco aciertos seguidos ganas tres segundos.')],
  quesito: [m('Cada trozo es un país de la plantilla; cuanto más grande, más jugadores.'), m('Tienes tres intentos y en cada uno se destapa más.')],
  piramide: [m('Salen diez jugadores de uno en uno: toca el hueco donde crees que va.'), m('Toca dos huecos para intercambiarlos.')],
  carrera: [m('Crea tu futbolista y elige club en cada etapa.'), m('Algunos momentos son una apuesta: puedes ganar o perder nivel.')],
  bingo: [m('Salen jugadores de uno en uno: toca la casilla de su club o país.'), m('Si fallas, pierdes dos turnos.')],
  trayectoria: [m('Mira los clubes y adivina de quién son.'), m('Tienes tres intentos. Cada fallo abre una pista.')],
  misterio: [m('Adivina al jugador de la foto en 5 intentos.'), m('Con cada fallo la foto se aclara y se abre otra pista.')],
  apellido: [m('Escribe un apellido con el número de letras que se pide.'), m('Verde: en su sitio. Amarillo: está en otro sitio. A partir del tercer intento sale su club.')],
  impostor: [m('Cinco jugadores comparten club o país y uno no.'), m('Cada acierto alarga la racha; al fallar vuelve a cero.')],
  once: [m('Escribe los once titulares. El número de cada hueco es el dorsal.'), m('La pista enseña una inicial y cuesta un fallo.')],
  conexiones: [m('Elige cuatro que compartan club o país.'), m('Tienes cuatro fallos para sacar los cuatro grupos.')],
  top10: [m('Nombra a los diez máximos goleadores.'), m('Tienes cinco fallos. Los empates a goles valen.')],
  grid: [m('Cada casilla pide un jugador de ese país que juegue en ese club.'), m('Tienes 12 intentos para las 9 casillas.')],
  'mayor-menor': [m('Di si el jugador de la derecha tiene más o menos que el de la izquierda.'), m('Un empate vale. Al primer fallo termina la racha.')],
  penaltis: [
    m('Cinco penaltis cada uno. Para chutar, desliza desde el balón y suelta donde quieras meterla; a lo bruto, se va alta.'),
    m('Cuando te toca parar, toca en la portería adónde te tiras.'),
    m('Si hay empate, muerte súbita.'),
  ],
  falta: [
    m('Cinco faltas. Desliza desde el balón y suelta donde quieras meterla: apunta arriba para pasar la barrera.'),
    m('Arquea el dedo para darle comba y rodear la barrera.'),
    m('Un gol vale 100 puntos y por la escuadra, 200.'),
  ],
  siete: [m('El dado elige una selección de un Mundial. Fichas a uno y vuelves a tirar.'), m('Con el once completo, intenta ganar los 7 partidos.')],
  naciones: [m('Saldrán 11 países uno a uno. Escribe un jugador de cada uno hasta completar un 4-3-3.')],
  'tres-en-raya': [m('Toca una casilla y escribe un jugador que cumpla las dos condiciones: así la marcas.'), m('Solo: rellena las nueve antes de gastar los cinco fallos.'), m('En duelo, quien falla pierde el turno y gana quien haga tres en raya.')],
  buscaminas: [m('Hay 16 jugadores y solo algunos cumplen lo que se pide. Toca uno: si vale, sumas; si no, es una mina.'), m('Puedes cobrar cuando quieras. Cada acierto seguido vale más.')],
  'menos-famoso': [m('Escribe un jugador que cumpla lo que se pide. Cuanto menos conocido, más puntos.'), m('Cinco rondas. Si no cumple, no puntúa.')],
  cartas: [m('Cada uno tiene ocho cartas. Cuando eliges, comparáis el dato: gana el más alto.'), m('Ganas la partida con más rondas ganadas que el rival.')],
  pistas: [m('Escribe un jugador: verde si acierta ese rasgo, flecha si el secreto tiene más o menos.'), m('Tienes ocho intentos para dar con el jugador secreto.')],
  cadena: [m('Escribe un jugador que comparta club o país con el último de la cadena. No se repite ninguno.'), m('Un fallo resta tiempo. El club vale más que el país.')],
  escudo: [m('El escudo se va aclarando con cada fallo: adivina el club.'), m('Tienes cinco intentos y cada vez sale una pista más.')],
  crucigrama: [
    m('Escribe el apellido (o el nombre por el que se le conoce) de cada jugador. Las pistas son su bandera, su club y su puesto.'),
    m('Toca una casilla para escribir; tócala otra vez para cambiar entre horizontal y vertical.'),
    m('En Normal y Difícil, cada acierto desbloquea pistas de otros.'),
  ],
  draft: [
    m('Elige formación y capitán. Toca cada hueco para abrir su sobre y quédate con una carta.'),
    m('Las líneas dan la química: verde si son del mismo club o comparten país y liga, naranja si solo comparten país o liga y roja si nada. Las Leyendas y los Ídolos van en verde con cualquiera. Cuenta también el puesto, hasta 100.'),
    m('Cambia jugadores tocando dos o arrastrándolos. Con los 22 fichados, finaliza el draft y juega cuartos, semifinal y final.'),
  ],
};

const gameId = currentGame;

export function HelpButton() {
  const [open, setOpen] = useState(false);
  const lines = HELP[gameId()];
  if (!lines) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={t('Cómo se juega')} className="grid size-11 shrink-0 place-items-center rounded-full border border-white/[0.1] bg-white/[0.05]">
        <CircleHelp {...ICON} size={20} />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t('Cómo se juega')}>
        <ol className="space-y-2">
          {lines.map((line, i) => (
            <li key={line} className="card flex items-start gap-3 p-3 text-sm">
              <b className="display text-2xl text-volt">{i + 1}</b>
              <span className="min-w-0">{t(line)}</span>
            </li>
          ))}
        </ol>
      </Sheet>
    </>
  );
}

/** Final de partida. `share` es el texto que se comparte: sin desvelar la respuesta. */
export function ResultCard({
  title, good, stars, coins, share, again, againLabel, children,
}: {
  title: string;
  good: boolean;
  /** De 0 a 3 */
  stars: number;
  coins?: number;
  share: string;
  again?: () => void;
  againLabel?: string;
  children?: ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const send = async () => {
    const text = `Botín de Goleo · ${share}\n${window.location.origin}${window.location.pathname}#/juegos/${gameId()}`;
    try {
      if (navigator.share) return await navigator.share({ text });
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      /* compartir cancelado o sin permiso */
    }
  };
  return (
    <motion.div initial={{ y: 36, opacity: 0, scale: 0.92 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={spring} className={`card p-4 text-center ${good ? '!border-volt/60 shadow-[0_0_44px_-12px_rgb(0_245_140/0.65)]' : '!border-crimson/40'}`}>
      {/* Al ganar giran unos rayos detrás de las estrellas */}
      {good && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute -top-40 left-1/2 -z-0 size-80 rounded-full opacity-60"
          style={{ x: '-50%', background: 'repeating-conic-gradient(from 0deg, rgb(245 183 59 / 0.45) 0deg 6deg, transparent 6deg 20deg)', maskImage: 'radial-gradient(circle, #000, transparent 68%)' }}
          animate={{ rotate: 360 }}
          transition={{ duration: 30, repeat: Infinity, ease: 'linear' }}
        />
      )}
      <div className="relative flex items-end justify-center gap-2 pt-1" aria-label={`${stars}/3`}>
        {[0, 1, 2].map((i) => (
          <motion.span key={i} initial={{ scale: 0, rotate: -180, y: -30 }} animate={{ scale: 1, rotate: 0, y: i === 1 ? -6 : 0 }} transition={{ ...spring, delay: 0.2 + i * 0.16 }}>
            <Star size={i === 1 ? 52 : 38} className={i < stars ? 'fill-current text-gold drop-shadow-[0_0_14px_rgb(245_183_59/0.85)]' : 'text-faint'} />
          </motion.span>
        ))}
      </div>
      <motion.p initial={{ scale: 1.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...spring, delay: 0.45 }} className={`display relative mt-2 text-balance text-4xl uppercase italic ${good ? 'text-volt drop-shadow-[0_0_18px_rgb(0_245_140/0.55)]' : 'text-crimson'}`}>{title}</motion.p>
      {children}
      {!!coins && <p className="mt-1 text-sm font-bold text-gold">+{fmtCoins(paid(coins))} {t('monedas')}</p>}
      <div className="mt-3 flex gap-2">
        <Button variant="ghost" className="flex-1" onClick={() => void send()}>
          <Share2 {...ICON} size={16} /> {copied ? t('Copiado') : t('Compartir')}
        </Button>
        {again && <Button className="flex-1" onClick={again}>{againLabel ?? t('Jugar otra vez')}</Button>}
      </div>
      <KeepPlaying />
    </motion.div>
  );
}

/** Al acabar: tu récord, tu racha de días y otros tres juegos, para no quedarse parado. */
function KeepPlaying() {
  const mine = GAMES.find((g) => g.to === `juegos/${gameId()}`);
  const [best] = useStored<number>(mine?.best ?? 'best-none', 0);
  const { streak } = useRewards();
  // Se eligen una vez, para que no bailen mientras miras
  const [others] = useState(() => shuffle(GAMES.filter((g) => g !== mine)).slice(0, 3));
  return (
    <div className="relative mt-4 border-t border-white/[0.08] pt-3">
      <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-extrabold">
        {best > 0 && mine?.record && <span className="text-gold">{t('Récord')} {mine.record(best)}</span>}
        {streak > 0 && (
          <span className="flex items-center gap-1 text-muted">
            <Flame size={13} className="text-gold" /> {t('Días seguidos jugando')}: {streak}
          </span>
        )}
      </p>
      <p className="mb-2 mt-3 text-[10px] font-extrabold uppercase tracking-widest text-volt">{t('Sigue jugando')}</p>
      <div className="grid grid-cols-3 gap-2">
        {others.map((g) => (
          <button key={g.to} type="button" onClick={() => { window.location.hash = `#/${g.to}`; }} className="flex min-w-0 flex-col items-center gap-1 rounded-2xl border border-white/[0.1] p-2" style={{ background: `linear-gradient(160deg, ${g.tint}33, transparent 75%)` }}>
            <span className="block w-full max-w-24"><GamePreview kind={g.art} tint={g.tint} /></span>
            <span className="display w-full text-balance text-sm uppercase leading-tight">{t(g.title)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

const TONES = { volt: 'text-volt', gold: 'text-gold', crimson: 'text-crimson', muted: 'text-ink' };

/** Marcador de la partida: pastillas con cifras que cambian con animación. */
export function Hud({ items }: { items: { label: string; value: number | string; tone?: keyof typeof TONES; of?: number }[] }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((item) => (
        <div key={item.label} className="card !rounded-2xl px-2 py-2 text-center">
          <p className="truncate text-[9px] font-extrabold uppercase tracking-widest text-muted">{item.label}</p>
          <p className={`display text-[2.1rem] italic drop-shadow-[0_0_14px_color-mix(in_srgb,currentColor_55%,transparent)] ${TONES[item.tone ?? 'muted']}`}>
            {typeof item.value === 'number' ? <CountUp value={item.value} /> : item.value}
            {item.of !== undefined && <span className="text-base not-italic text-faint">/{item.of}</span>}
          </p>
          {/* Cuánto llevas del total */}
          {item.of !== undefined && typeof item.value === 'number' && (
            <span aria-hidden className="mt-1 block h-1 overflow-hidden rounded-full bg-white/10">
              <motion.span className={`block h-full rounded-full bg-current ${TONES[item.tone ?? 'muted']}`} initial={false} animate={{ width: `${Math.min(100, (item.value / item.of) * 100)}%` }} transition={spring} />
            </span>
          )}
        </div>
      ))}
    </div>
  );
}
