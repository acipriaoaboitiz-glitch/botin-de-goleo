/* Lo que da a todos los minijuegos el mismo marco: cómo se juega, resultado y compartir. */
import { motion } from 'framer-motion';
import { CircleHelp, Share2, Star } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { spring } from '../lib/core';
import { m, t } from '../i18n';
import { currentGame } from '../data/gameTints';
import { Button, CountUp, ICON, Sheet } from './ui';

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
  penaltis: [m('Cinco penaltis cada uno: tú lanzas y tú paras.'), m('Si hay empate, muerte súbita.')],
  falta: [m('Salva la barrera y al portero en cinco disparos.'), m('El viento sopla más fuerte en cada disparo.')],
  siete: [m('El dado elige una selección de un Mundial. Fichas a uno y vuelves a tirar.'), m('Con el once completo, intenta ganar los 7 partidos.')],
  naciones: [m('Saldrán 11 países uno a uno. Escribe un jugador de cada uno hasta completar un 4-3-3.')],
  'tres-en-raya': [m('Toca una casilla y escribe un jugador que cumpla las dos condiciones: así la marcas.'), m('Si fallas, pierdes el turno. Haz una línea de tres antes que el rival.')],
  buscaminas: [m('Hay 16 jugadores y solo algunos cumplen lo que se pide. Toca uno: si vale, sumas; si no, es una mina.'), m('Puedes cobrar cuando quieras. Cada acierto seguido vale más.')],
  'menos-famoso': [m('Escribe un jugador que cumpla lo que se pide. Cuanto menos conocido, más puntos.'), m('Cinco rondas. Si no cumple, no puntúa.')],
  cartas: [m('Cada uno tiene ocho cartas. Cuando eliges, comparáis el dato: gana el más alto.'), m('Ganas la partida con más rondas ganadas que el rival.')],
  pistas: [m('Escribe un jugador: verde si acierta ese rasgo, flecha si el secreto tiene más o menos.'), m('Tienes ocho intentos para dar con el jugador secreto.')],
  cadena: [m('Escribe un jugador que comparta club o país con el último de la cadena. No se repite ninguno.'), m('Un fallo resta tiempo. El club vale más que el país.')],
  escudo: [m('El escudo se va aclarando con cada fallo: adivina el club.'), m('Tienes cinco intentos y cada vez sale una pista más.')],
  draft: [m('Elige una formación y toca una posición vacía: se abre un sobre con cinco cartas y te quedas con una.'), m('Tienes dos cambios de sobre. Gana el once con más nivel que el rival.')],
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
    <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={spring} className={`card p-4 text-center ${good ? '!border-volt/50' : ''}`}>
      <div className="flex justify-center gap-1" aria-label={`${stars}/3`}>
        {[0, 1, 2].map((i) => (
          <motion.span key={i} initial={{ scale: 0, rotate: -90 }} animate={{ scale: i === 1 ? 1.25 : 1, rotate: 0 }} transition={{ ...spring, delay: 0.15 + i * 0.12 }}>
            <Star size={28} className={i < stars ? 'fill-current text-gold' : 'text-faint'} />
          </motion.span>
        ))}
      </div>
      <p className={`display mt-2 text-3xl uppercase ${good ? 'text-volt' : 'text-crimson'}`}>{title}</p>
      {children}
      {!!coins && <p className="mt-1 text-sm font-bold text-gold">+{coins} {t('monedas')}</p>}
      <div className="mt-3 flex gap-2">
        <Button variant="ghost" className="flex-1" onClick={() => void send()}>
          <Share2 {...ICON} size={16} /> {copied ? t('Copiado') : t('Compartir')}
        </Button>
        {again && <Button className="flex-1" onClick={again}>{againLabel ?? t('Jugar otra vez')}</Button>}
      </div>
    </motion.div>
  );
}

const SEATS = ['#f5b73b', '#38bdf8', '#f8fafc', '#ff2e4c', '#64748b', '#334155'];

/** Grada y focos detrás de la portería, para penaltis y faltas. */
export function Crowd({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  return (
    <g aria-hidden>
      <rect x={x} y={y} width={width} height={height} fill="#0a1120" />
      {Array.from({ length: 320 }, (_, i) => (
        <circle key={i} cx={x + ((i * 37) % 101) * (width / 101)} cy={y + height * 0.28 + ((i * 53) % 89) * ((height * 0.7) / 89)} r={width / 150} fill={SEATS[(i * 7) % SEATS.length]} opacity="0.45" />
      ))}
      {[0.1, 0.9].map((at) => (
        <g key={at}>
          <circle cx={x + width * at} cy={y + height * 0.12} r={width / 14} fill="#cfe0ff" opacity="0.12" />
          <circle cx={x + width * at} cy={y + height * 0.12} r={width / 50} fill="#f8fafc" />
        </g>
      ))}
    </g>
  );
}

const TONES = { volt: 'text-volt', gold: 'text-gold', crimson: 'text-crimson', muted: 'text-ink' };

/** Marcador de la partida: pastillas con cifras que cambian con animación. */
export function Hud({ items }: { items: { label: string; value: number | string; tone?: keyof typeof TONES; of?: number }[] }) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((item) => (
        <div key={item.label} className="card !rounded-2xl px-3 py-1.5 text-center">
          <p className="truncate text-[10px] font-extrabold uppercase tracking-widest text-muted">{item.label}</p>
          <p className={`display text-3xl ${TONES[item.tone ?? 'muted']}`}>
            {typeof item.value === 'number' ? <CountUp value={item.value} /> : item.value}
            {item.of !== undefined && <span className="text-lg text-faint">/{item.of}</span>}
          </p>
        </div>
      ))}
    </div>
  );
}
