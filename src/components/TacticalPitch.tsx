import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FORMATIONS, SPOT_LABEL, type FormationName, type Slot } from '../data/formations';
import { teamById } from '../data/teams';
import { spring } from '../lib/core';
import { levelOf } from '../logic/tiers';
import { specialOf } from '../logic/special';
import { PlayerCrest, PlayerPortrait, TeamCrest, TeamShirt, type PortraitPlayer } from './club';
import { originOf } from './origin';
import { Ball, ICON } from './ui';
import { locale, t } from '../i18n';

export interface PitchNode {
  name: string;
  /** Dorsal, iniciales o código de equipo */
  badge?: string;
  /** Nota o puntos, con color según el valor */
  score?: number;
  scoreKind?: 'rating' | 'points' | 'average';
  captain?: boolean;
  /** Jugador real: se dibuja su carta con retrato, escudo y camiseta */
  player?: PortraitPlayer;
  /** Marcas del partido */
  goals?: number;
  card?: 'amarilla' | 'roja';
  /** Equipo contra el que juega */
  rival?: string;
  /** Sancionado: no jugará */
  out?: boolean;
  /** Elegido para un cambio */
  selected?: boolean;
  /** Una carta ya dibujada, en lugar de la miniatura (el draft) */
  custom?: ReactNode;
}

/** Una línea de química entre dos huecos */
export interface PitchLink {
  from: string;
  to: string;
  tone: 'strong' | 'weak' | 'none' | 'empty';
}

const LINK = {
  strong: { color: '#00f58c', width: 5, opacity: 1 },
  weak: { color: '#ffb020', width: 4.5, opacity: 1 },
  none: { color: '#ff2e4c', width: 3.5, opacity: 0.9 },
  empty: { color: '#ffffff', width: 1.5, opacity: 0.16 },
};

const SCALES = { rating: [90, 84, 78], points: [10, 6, 3], average: [6, 4, 2] };

/** El nivel de una carta lleva el color de su categoría */
const LEVEL_COLOR = { top: '#FF4D6A', gold: '#F5B73B', platinum: '#34E0A1', silver: '#CBD5E1', bronze: '#D08A52' };

function scoreColor(score: number, kind: keyof typeof SCALES): string {
  if (kind === 'rating') return LEVEL_COLOR[levelOf(score)];
  const [great, good, fair] = SCALES[kind];
  if (score >= great) return '#F5B73B';
  if (score >= good) return '#00F58C';
  if (score >= fair) return '#7DD3FC';
  // Una media baja no es una alarma; un mal partido sí
  return kind === 'average' ? '#94A3B8' : '#FF2E4C';
}

/** Cómo se llama un hueco: su puesto concreto si lo tiene, o su línea */
const slotLabel = (slot: Slot) => t(slot.spot ? SPOT_LABEL[slot.spot] : slot.role);

const surname = (name: string) => {
  const parts = name.split(' ');
  return parts.length > 1 ? parts.slice(1).join(' ') : name;
};

/**
 * Césped con franjas de corte y líneas iluminadas: oscuro, o a plena luz en el draft. Cuando el campo va
 * a lo ancho del ordenador (`wide`), el borde y el medio campo se estiran con él, pero el círculo y las áreas
 * se dibujan aparte, sin deformarse.
 */
function Grass({ bright, wide }: { bright?: boolean; wide?: boolean }) {
  const [base, odd, even] = bright ? ['#14603a', '#1b7a48', '#15663d'] : ['#08170f', '#0d2417', '#0a1d13'];
  const ink = { fill: 'none', stroke: '#fff', strokeOpacity: bright ? 0.5 : 0.15, strokeWidth: 0.6 };
  const even_ = wide ? 'pc:[stroke-width:2.5px] pc:[vector-effect:non-scaling-stroke]' : undefined;
  const areas = (
    <>
      <circle cx="50" cy="70" r="12" />
      <path d="M24 3v18h52V3M38 3v7h24V3M24 137v-18h52v18M38 137v-7h24v7" />
      <path d="M41 21a11 11 0 0 0 18 0M41 119a11 11 0 0 1 18 0" />
      {/* Puntos de penalti y el del centro */}
      <g fill="#fff" stroke="none" fillOpacity={bright ? 0.6 : 0.2}>
        <circle cx="50" cy="15" r="0.7" /><circle cx="50" cy="125" r="0.7" /><circle cx="50" cy="70" r="0.8" />
      </g>
    </>
  );
  return (
    <>
    <svg viewBox="0 0 100 140" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
      <rect width="100" height="140" fill={base} />
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} y={(i * 140) / 12} width="100" height={140 / 12} fill={i % 2 ? odd : even} />
      ))}
      {/* El corte cruzado del césped, apenas: a cuadros sobre las franjas */}
      {bright && Array.from({ length: 8 }, (_, i) => <rect key={`c${i}`} x={(i * 100) / 8} width={100 / 8} height="140" fill="#fff" fillOpacity={i % 2 ? 0.025 : 0} />)}
      <radialGradient id="floodlight" cx="0.5" cy="0" r="0.9">
        <stop offset="0" stopColor="#e8f4ff" stopOpacity={bright ? 0.24 : 0.15} />
        <stop offset="1" stopColor="#cfe0ff" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="vignette" cx="0.5" cy="0.5" r="0.75">
        <stop offset="0.6" stopColor="#000" stopOpacity="0" />
        <stop offset="1" stopColor="#000" stopOpacity={bright ? 0.3 : 0.55} />
      </radialGradient>
      <rect width="100" height="140" fill="url(#floodlight)" />
      <g {...ink}>
        <rect x="3" y="3" width="94" height="134" className={even_} />
        {/* Los cuartos de círculo de los córners */}
        <path d="M3 5.2a2.2 2.2 0 0 0 2.2 -2.2M94.8 3a2.2 2.2 0 0 0 2.2 2.2M3 134.8a2.2 2.2 0 0 1 2.2 2.2M94.8 137a2.2 2.2 0 0 1 2.2 -2.2" />
        <path d="M3 70h94" className={even_} />
        <g className={wide ? 'pc:hidden' : undefined}>{areas}</g>
      </g>
      <rect width="100" height="140" fill="url(#vignette)" />
    </svg>
    {wide && (
      <svg viewBox="0 0 100 140" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 hidden size-full pc:block" aria-hidden>
        <g {...ink}>{areas}</g>
      </svg>
    )}
    </>
  );
}

export function TacticalPitch({
  formation, slots, nodes, onSlot, highlight, active, pulse, links, tall, fill, drop,
}: {
  /** Ocupa todo el alto que le dejen (el draft a pantalla completa): las cartas crecen con él sin pisarse */
  fill?: boolean;
  /** Los huecos admiten una carta arrastrada: los ocupados o, con 'all', todos */
  drop?: boolean | 'all';
  /** Enlaces de química que se dibujan bajo las cartas */
  links?: PitchLink[];
  /** Más alto, para las cartas completas */
  tall?: boolean;
  formation?: FormationName;
  /** Posiciones propias (alineaciones reales) en lugar de una formación fija */
  slots?: Slot[];
  nodes: Record<string, PitchNode | undefined>;
  onSlot?: (slot: Slot) => void;
  highlight?: string;
  /** Hueco elegido, que se marca grande */
  active?: string;
  /** Los huecos vacíos laten: invitan a tocar uno */
  pulse?: boolean;
}) {
  const base = slots ?? FORMATIONS[formation ?? '4-3-3'];
  // A pantalla completa se aprieta un poco hacia arriba: así el portero y su puesto caben enteros
  const all = fill ? base.map((s) => ({ ...s, y: 2 + s.y * 0.93 })) : base;
  return (
    <div className={`card relative ${fill ? 'h-full w-[min(100cqw,96cqh)] shrink-0 [container-type:size] pc:w-[min(100cqw,128cqh)]' : `mx-auto w-full max-w-md ${tall ? 'aspect-[10/15.6]' : 'aspect-[10/14]'}`}`}>
      {fill ? (
        // A pantalla completa, como en el FIFA: el césped se va al fondo, con el estadio a oscuras detrás y los focos encima
        <div aria-hidden className="absolute inset-0 overflow-hidden rounded-[inherit] bg-[radial-gradient(120%_70%_at_50%_0%,#123a2a,#05080d_70%)]">
          <div className="absolute inset-x-0 bottom-0 -top-[9%] origin-bottom [transform:perspective(900px)_rotateX(12deg)_scaleX(1.08)] pc:-top-[20%] pc:[transform:perspective(1400px)_rotateX(20deg)_scaleX(1.16)]">
            <Grass bright={tall} wide={fill} />
          </div>
          <span className="absolute inset-x-0 top-0 h-1/3 bg-[radial-gradient(40%_80%_at_18%_0%,rgb(220_240_255/0.22),transparent_70%),radial-gradient(40%_80%_at_82%_0%,rgb(220_240_255/0.22),transparent_70%)]" />
        </div>
      ) : <Grass bright={tall} wide={fill} />}
      {links && <Links links={links} slots={all} bright={tall} />}
      {/* De arriba abajo, para que cada fila quede por encima de la anterior */}
      {[...all].sort((a, b) => a.y - b.y).map((slot) => {
        const node = nodes[slot.id];
        return (
          <motion.div
            key={slot.id}
            data-drop={drop === 'all' || (drop && node) ? slot.id : undefined}
            initial={false}
            animate={{ left: `${slot.x}%`, top: `${slot.y}%` }}
            transition={spring}
            className={`absolute -translate-x-1/2 -translate-y-1/2 ${fill ? 'w-[min(19cqw,12.6cqh)] pc:w-[min(18.5cqw,14.6cqh)]' : tall ? 'w-[17.6%]' : 'w-[19.5%]'}`}
          >
            {fill && node && <span aria-hidden className="pointer-events-none absolute -bottom-[4%] left-1/2 h-[16%] w-[110%] -translate-x-1/2 rounded-[50%] bg-black/50 blur-[6px]" />}
            <motion.button
              type="button"
              onClick={() => onSlot?.(slot)}
              disabled={!onSlot}
              aria-label={node ? `${node.name}, ${slotLabel(slot)}` : t('Hueco de {role}', { role: slotLabel(slot) })}
              className="flex w-full flex-col items-center disabled:!cursor-default"
            >
              {node?.custom ?? (node?.player ? <Card key={node.player.id} node={node} player={node.player} /> : <Chip node={node} slot={slot} empty={!!onSlot} highlight={highlight} active={active === slot.id} pulse={pulse} bright={tall} />)}
            </motion.button>
          </motion.div>
        );
      })}
    </div>
  );
}

/** Las líneas entre vecinos, con brillo: de un vistazo se ve dónde hay química. */
function Links({ links, slots, bright }: { links: PitchLink[]; slots: Slot[]; bright?: boolean }) {
  const at = new Map(slots.map((s) => [s.id, s]));
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full" aria-hidden>
      {links.map((link) => {
        const a = at.get(link.from);
        const b = at.get(link.to);
        if (!a || !b) return null;
        // A plena luz, los huecos por llenar también se ven
        const look = bright && link.tone === 'empty' ? { ...LINK.empty, width: 2, opacity: 0.42 } : LINK[link.tone];
        const line = { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: look.color, vectorEffect: 'non-scaling-stroke' as const, strokeLinecap: 'round' as const };
        return (
          <motion.g key={`${link.from}-${link.to}-${link.tone}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.7 }}>
            {/* Sobre césped claro, un filo oscuro separa los colores */}
            {bright && link.tone !== 'empty' && <line {...line} stroke="#03140b" strokeWidth={look.width + 4} strokeOpacity={0.8} />}
            {link.tone !== 'empty' && <line {...line} strokeWidth={look.width * 3.2} strokeOpacity={look.opacity * (link.tone === 'strong' ? 0.3 : 0.2)} />}
            {/* Sin química, la línea va a trozos: se ve rota */}
            <line {...line} strokeWidth={look.width} strokeOpacity={look.opacity} strokeDasharray={link.tone === 'none' ? '7 6' : undefined} />
            {/* Un filo de luz por el centro, como un cable con corriente */}
            {(link.tone === 'strong' || link.tone === 'weak') && <line {...line} stroke="#fff" strokeWidth={1.2} strokeOpacity={0.55} />}
            {/* En las verdes, la química corre de un jugador a otro */}
            {link.tone === 'strong' && (
              <line {...line} stroke="#eafff4" strokeWidth={2.6} strokeDasharray="3 26" className="animate-[chem-flow_1.6s_linear_infinite] motion-reduce:hidden" />
            )}
          </motion.g>
        );
      })}
    </svg>
  );
}

/** Mini-carta: retrato, escudo, camiseta, nombre y rival. */
function Card({ node, player }: { node: PitchNode; player: PortraitPlayer }) {
  const color = teamById(player.team).colors[0];
  return (
    <motion.span initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: node.selected ? 1.12 : 1, opacity: 1 }} transition={spring} className={`relative block w-full max-w-[76px] rounded-[11px] ${node.selected ? 'ring-2 ring-volt shadow-[0_0_22px_rgb(0_245_140/0.75)]' : ''}`}>
      <span
        className="block overflow-hidden rounded-[11px] p-px"
        style={{
          background: node.captain
            ? 'linear-gradient(160deg, #ffe7a8, #f5b73b 35%, #8a5f14 70%, #f5b73b)'
            : 'linear-gradient(160deg, rgb(255 255 255 / 0.4), rgb(255 255 255 / 0.08) 45%, rgb(255 255 255 / 0.2))',
        }}
      >
        <span className="block overflow-hidden rounded-[10px] bg-surface/95" style={{ backgroundImage: `linear-gradient(165deg, ${color}80, transparent 62%)` }}>
          <span className="relative flex h-[46px] items-end justify-center">
            <PlayerPortrait player={player} size={45} bare />
            <span className="absolute left-0.5 top-0.5">
              <PlayerCrest player={player} size={13} />
            </span>
            {!specialOf(player) && (
              <span className="absolute -bottom-0.5 right-0">
                <TeamShirt team={player.team} number={player.no} size={18} />
              </span>
            )}
          </span>
          <span className="display block truncate bg-black/70 px-0.5 py-[3px] text-center text-[11.5px] uppercase">{surname(node.name)}</span>
          <span className="flex h-[15px] items-center justify-center gap-1 bg-black/40 text-[9px] font-bold text-muted">
            {node.rival ? <>vs <TeamCrest team={node.rival} size={11} /></> : specialOf(player) ? originOf(player) : teamById(player.team).code}
          </span>
        </span>
      </span>
      <Flash score={node.score} pill={node.scoreKind === 'points'} />
      <Marks node={node} />
    </motion.span>
  );
}

/** Hueco vacío, o jugador sin foto posible (selecciones históricas). */
function Chip({ node, slot, empty, highlight, active, pulse, bright }: { node?: PitchNode; slot: Slot; empty: boolean; highlight?: string; active?: boolean; pulse?: boolean; bright?: boolean }) {
  /** El hueco del draft: grande y macizo, para verlo y tocarlo sin dudar */
  const big = bright && empty && !node;
  return (
    <>
      <span
        className={`relative grid place-items-center rounded-full border-2 backdrop-blur ${big ? 'size-[3.25rem] border-[3px] pc:size-16' : node || empty ? 'size-11' : 'aspect-square w-full max-w-11 [container-type:inline-size]'} ${
          node
            ? 'border-white/40 bg-raised'
            : active
              ? 'scale-125 border-volt bg-volt/30 text-volt shadow-[0_0_22px_rgb(0_245_140/0.7)]'
              : pulse
                ? big ? 'border-volt bg-night/85 text-volt shadow-[0_0_18px_rgb(0_245_140/0.55)]' : 'animate-pulse border-volt/70 bg-volt/10 text-volt motion-reduce:animate-none'
                : highlight === slot.role
                  ? 'border-volt bg-volt/20 text-volt'
                  : 'border-dashed border-white/25 bg-black/30 text-white/50'
        }`}
      >
        {node?.badge ? (
          <span className="display text-[17px]">{node.badge}</span>
        ) : node ? (
          // Sin foto posible (jugadores de la historia): su inicial
          <span className="display text-[17px] uppercase">{surname(node.name).charAt(0)}</span>
        ) : empty ? (
          <Plus {...ICON} size={big ? 28 : 18} strokeWidth={big ? 3 : ICON.strokeWidth} />
        ) : (
          <span className="text-[length:min(10px,27cqw)] font-extrabold">{slotLabel(slot)}</span>
        )}
        {node && <Marks node={node} />}
      </span>
      {/* En un hueco que no se puede tocar, el puesto ya va dentro del círculo */}
      {(node || empty) && (
        <span className={`display mt-1 max-w-[118%] truncate rounded-full border font-bold ${big ? 'border-white/40 bg-night px-2.5 py-0.5 text-[14px] text-white pc:text-[16px]' : 'border-white/10 bg-night/85 px-1.5 py-0.5 text-[12px]'}`}>
          {node ? surname(node.name) : slotLabel(slot)}
        </span>
      )}
    </>
  );
}

/** Destello verde o rojo cuando cambian los puntos de un jugador, con lo que ha sumado o restado. */
export function Flash({ score, pill }: { score: number | undefined; pill: boolean }) {
  const previous = useRef(score);
  const [flash, setFlash] = useState<{ at: number; delta: number }>();
  useEffect(() => {
    const before = previous.current;
    previous.current = score;
    if (score === undefined || before === score) return;
    setFlash({ at: Date.now(), delta: score - (before ?? 0) });
  }, [score]);
  if (!flash) return null;
  const color = flash.delta > 0 ? '#00F58C' : '#FF2E4C';
  return (
    <span key={flash.at} className="pointer-events-none absolute -inset-2 z-20">
      <motion.span
        aria-hidden
        className="absolute inset-0 rounded-2xl"
        style={{ background: `radial-gradient(circle, ${color}, transparent 68%)` }}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.85, 0.2, 0.7, 0] }}
        transition={{ duration: 2.2 }}
      />
      {pill && flash.delta !== 0 && (
        <motion.span
          role="status"
          className="display absolute left-1/2 top-1/3 rounded-full px-2 text-[17px] tabular-nums text-night shadow-lg"
          style={{ background: color, x: '-50%' }}
          initial={{ opacity: 0, y: 12, scale: 0.6 }}
          animate={{ opacity: [0, 1, 1, 0], y: -34, scale: 1 }}
          transition={{ duration: 2.8, times: [0, 0.12, 0.75, 1] }}
        >
          {flash.delta > 0 ? `+${flash.delta}` : `−${-flash.delta}`}
        </motion.span>
      )}
    </span>
  );
}

function Marks({ node }: { node: PitchNode }) {
  return (
    <>
      {node.out && (
        <span className="display absolute inset-x-0 top-5 z-10 rounded bg-crimson px-0.5 text-center text-[10px] text-white">{t('Sancionado')}</span>
      )}
      {node.score !== undefined && (
        <span
          className="display absolute -right-1.5 -top-1.5 z-10 rounded-md px-1 text-[13px] text-night shadow-lg"
          style={{ background: scoreColor(node.score, node.scoreKind ?? 'rating') }}
        >
          {node.score.toLocaleString(locale())}
        </span>
      )}
      {node.captain && (
        <span aria-label={t('Capitán')} className="display absolute -top-2.5 left-[calc(50%-10px)] z-10 grid size-5 place-items-center rounded-full border border-night bg-gold text-[12px] text-night shadow-[0_0_14px_rgb(245_183_59/0.8)]">C</span>
      )}
      {!!node.goals && (
        <span className="display absolute -left-1.5 bottom-3 z-10 flex items-center gap-0.5 text-[13px] text-white [text-shadow:0_1px_3px_#000]">
          <Ball className="size-3.5 drop-shadow" />
          {node.goals > 1 ? node.goals : ''}
        </span>
      )}
      {node.card && (
        <span className={`absolute -right-1 bottom-3 z-10 h-3.5 w-2.5 rounded-[2px] shadow ${node.card === 'roja' ? 'bg-crimson' : 'bg-gold'}`} />
      )}
    </>
  );
}
