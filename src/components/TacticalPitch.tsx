import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { FORMATIONS, type FormationName, type Slot } from '../data/formations';
import { spring } from '../lib/core';
import { PlayerPortrait, TeamCrest, TeamShirt, type PortraitPlayer } from './club';
import { Ball, ICON, initials } from './ui';

export interface PitchNode {
  name: string;
  /** Dorsal, iniciales o código de equipo */
  badge?: string;
  /** Nota o puntos, con color según el valor */
  score?: number;
  scoreKind?: 'rating' | 'points' | 'average';
  captain?: boolean;
  /** Jugador real: se dibujan su camiseta y su retrato */
  player?: PortraitPlayer;
  /** Marcas del partido */
  goals?: number;
  card?: 'amarilla' | 'roja';
  /** Equipo contra el que juega */
  rival?: string;
  /** Sancionado: no jugará */
  out?: boolean;
}

const SCALES = { rating: [90, 84, 78], points: [10, 6, 3], average: [6, 4, 2] };

function scoreColor(score: number, kind: keyof typeof SCALES): string {
  const [great, good, fair] = SCALES[kind];
  if (score >= great) return '#F5B73B';
  if (score >= good) return '#00F58C';
  if (score >= fair) return '#7DD3FC';
  // Una media baja no es una alarma; un mal partido sí
  return kind === 'average' ? '#94A3B8' : '#FF2E4C';
}

const surname = (name: string) => {
  const parts = name.split(' ');
  return parts.length > 1 ? parts.slice(1).join(' ') : name;
};

function Grass() {
  return (
    <svg viewBox="0 0 100 140" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
      <rect width="100" height="140" fill="#0a1a14" />
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} y={i * 14} width="100" height="14" fill="#fff" opacity={i % 2 ? 0.028 : 0} />
      ))}
      <radialGradient id="floodlight" cx="0.5" cy="0" r="0.9">
        <stop offset="0" stopColor="#cfe0ff" stopOpacity="0.13" />
        <stop offset="1" stopColor="#cfe0ff" stopOpacity="0" />
      </radialGradient>
      <rect width="100" height="140" fill="url(#floodlight)" />
      <g fill="none" stroke="#fff" strokeOpacity="0.15" strokeWidth="0.6">
        <rect x="3" y="3" width="94" height="134" />
        <path d="M3 70h94" />
        <circle cx="50" cy="70" r="12" />
        <path d="M24 3v18h52V3M38 3v7h24V3M24 137v-18h52v18M38 137v-7h24v7" />
        <path d="M41 21a11 11 0 0 0 18 0M41 119a11 11 0 0 1 18 0" />
      </g>
    </svg>
  );
}

export function TacticalPitch({
  formation, slots, nodes, onSlot, highlight,
}: {
  formation?: FormationName;
  /** Posiciones propias (alineaciones reales) en lugar de una formación fija */
  slots?: Slot[];
  nodes: Record<string, PitchNode | undefined>;
  onSlot?: (slot: Slot) => void;
  highlight?: string;
}) {
  return (
    <div className="card relative mx-auto aspect-[10/14] w-full max-w-md">
      <Grass />
      {/* De arriba abajo, para que cada fila quede por encima de la anterior */}
      {[...(slots ?? FORMATIONS[formation ?? '4-3-3'])].sort((a, b) => a.y - b.y).map((slot) => {
        const node = nodes[slot.id];
        return (
          <motion.div
            key={slot.id}
            initial={false}
            animate={{ left: `${slot.x}%`, top: `${slot.y}%` }}
            transition={spring}
            className="absolute w-[21%] -translate-x-1/2 -translate-y-1/2"
          >
            <motion.button
              type="button"
              whileTap={onSlot ? { scale: 0.92 } : undefined}
              onClick={() => onSlot?.(slot)}
              disabled={!onSlot}
              aria-label={node ? `${node.name}, ${slot.role}` : `Hueco de ${slot.role}`}
              className="flex w-full flex-col items-center disabled:!cursor-default"
            >
              {node?.player ? (
                <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring} className="relative block h-[66px] w-[58px]">
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2">
                    <TeamShirt team={node.player.team} number={node.player.no} size={42} />
                  </span>
                  <span className="absolute left-1/2 top-0 -translate-x-1/2">
                    <PlayerPortrait player={node.player} size={46} bare />
                  </span>
                  <Flash score={node.score} />
                  <Marks node={node} />
                </motion.span>
              ) : (
                <span
                  className={`relative grid size-11 place-items-center rounded-full border-2 backdrop-blur ${
                    node
                      ? 'border-white/40 bg-raised'
                      : highlight === slot.role
                        ? 'border-volt bg-volt/20 text-volt'
                        : 'border-dashed border-white/25 bg-black/30 text-white/50'
                  }`}
                >
                  {node ? (
                    <span className="display text-[17px]">{node.badge ?? initials(node.name)}</span>
                  ) : onSlot ? (
                    <Plus {...ICON} size={18} />
                  ) : (
                    <span className="text-[10px] font-extrabold">{slot.role}</span>
                  )}
                  {node && <Marks node={node} />}
                </span>
              )}
              <span className="display mt-1 flex max-w-[118%] items-center gap-1 rounded-full border border-white/10 bg-night/85 px-1.5 py-0.5 text-[12px] font-bold">
                {node?.rival && <TeamCrest team={node.rival} size={12} />}
                <span className="truncate">{node ? surname(node.name) : slot.role}</span>
              </span>
            </motion.button>
          </motion.div>
        );
      })}
    </div>
  );
}

/** Destello verde o rojo cuando cambian los puntos de un jugador. */
function Flash({ score }: { score: number | undefined }) {
  const previous = useRef(score);
  const [flash, setFlash] = useState<{ at: number; up: boolean }>();
  useEffect(() => {
    const before = previous.current;
    previous.current = score;
    if (score === undefined || before === score) return;
    setFlash({ at: Date.now(), up: score > (before ?? 0) });
  }, [score]);
  if (!flash) return null;
  return (
    <motion.span
      key={flash.at}
      aria-hidden
      className="pointer-events-none absolute -inset-2 rounded-full"
      style={{ background: `radial-gradient(circle, ${flash.up ? '#00F58C' : '#FF2E4C'}, transparent 68%)` }}
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 0.85, 0.2, 0.7, 0] }}
      transition={{ duration: 2.2 }}
    />
  );
}

function Marks({ node }: { node: PitchNode }) {
  return (
    <>
      {node.out && (
        <span className="display absolute inset-x-0 top-6 rounded bg-crimson px-0.5 text-center text-[10px] text-white">Sancionado</span>
      )}
      {node.score !== undefined && (
        <span
          className="display absolute -right-1.5 top-0 rounded-md px-1 text-[13px] text-night shadow-lg"
          style={{ background: scoreColor(node.score, node.scoreKind ?? 'rating') }}
        >
          {node.score.toLocaleString('es-ES')}
        </span>
      )}
      {node.captain && (
        <span className="display absolute -left-1.5 top-0 grid size-4.5 place-items-center rounded-full bg-gold text-[12px] text-night">C</span>
      )}
      {!!node.goals && (
        <span className="display absolute -left-1.5 bottom-1 flex items-center gap-0.5 text-[13px] text-white [text-shadow:0_1px_3px_#000]">
          <Ball className="size-3.5 drop-shadow" />
          {node.goals > 1 ? node.goals : ''}
        </span>
      )}
      {node.card && (
        <span className={`absolute -right-1 bottom-1 h-3.5 w-2.5 rounded-[2px] shadow ${node.card === 'roja' ? 'bg-crimson' : 'bg-gold'}`} />
      )}
    </>
  );
}
