/*
 * El equipo como una plantilla de cartas: el campo iluminado, los suplentes debajo
 * y los cambios arrastrando. Tocar una carta sigue abriendo su ficha.
 */
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { FORMATIONS, type FormationName, type Slot } from '../../data/formations';
import { spring } from '../../lib/core';
import type { FPlayer } from '../../lib/fantasy';
import { vibrate } from '../../lib/fx';
import { useSettings } from '../../lib/settings';
import { moveLineup, parseTarget, type DropTarget } from '../../logic/lineup';
import { ICON } from '../ui';
import { t } from '../../i18n';
import { FutMini, type Cell } from './FutMini';

/** Pausa entre una línea y la siguiente al entrar, en segundos */
const LINE_DELAY = 0.34;

export interface CardInfo {
  score?: ReactNode;
  side?: Cell;
  /** Algo por encima de la carta (el destello de los puntos) */
  over?: ReactNode;
}

interface Dragging {
  id: string;
  x: number;
  y: number;
  width: number;
  /** Lo que hay debajo del dedo */
  over?: string;
}

/** Fondo propio: focos, césped tumbado en perspectiva y líneas encendidas. */
export function Stage() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden bg-[radial-gradient(ellipse_90%_55%_at_50%_0%,#15324a,#07101c_55%,#04060a)]">
      <div className="absolute inset-x-[3%] bottom-[1%] top-[3%]" style={{ perspective: 900 }}>
        <div
          className="size-full rounded-2xl border border-volt/40"
          style={{
            transform: 'rotateX(16deg)',
            transformOrigin: '50% 100%',
            background: 'repeating-linear-gradient(rgb(16 74 46 / 0.55) 0 10%, rgb(10 50 32 / 0.55) 10% 20%)',
            boxShadow: '0 0 50px rgb(0 245 140 / 0.16) inset',
          }}
        >
          <span className="absolute inset-x-0 top-1/2 border-t border-white/20" />
          <span className="absolute left-1/2 top-1/2 size-24 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20" />
          <span className="absolute left-1/4 top-0 h-[14%] w-1/2 border border-t-0 border-white/20" />
          <span className="absolute bottom-0 left-1/4 h-[14%] w-1/2 border border-b-0 border-white/20" />
        </div>
      </div>
      {['left-[5%]', 'right-[5%]'].map((side) => (
        <span key={side} className={`absolute top-[1.5%] h-[3.5%] w-[17%] ${side} bg-[radial-gradient(circle,#fff_0_1.4px,rgb(190_220_255/0.35)_2.6px,transparent_4px)] [background-size:25%_50%]`} />
      ))}
      <span className="absolute inset-x-[18%] -top-6 h-1/2 bg-[radial-gradient(ellipse_at_top,rgb(190_220_255/0.22),transparent_70%)]" />
      <span className="absolute -top-10 left-[8%] h-2/3 w-16 rotate-[18deg] bg-gradient-to-b from-white/10 to-transparent blur-xl" />
      <span className="absolute -top-10 right-[8%] h-2/3 w-16 -rotate-[18deg] bg-gradient-to-b from-white/10 to-transparent blur-xl" />
    </div>
  );
}

export function SquadPitch({
  formation, placed, players, captain, total, bench, info, onPlayer, onEmpty, onMove,
}: {
  formation: FormationName;
  /** Hueco → jugador */
  placed: Record<string, string>;
  players: Map<string, FPlayer>;
  captain: string | null;
  /** La cifra grande de la cabecera */
  total: { label: string; value: number };
  bench?: FPlayer[];
  info: (player: FPlayer, starter: boolean) => CardInfo;
  onPlayer: (id: string) => void;
  onEmpty?: (slot: Slot) => void;
  /** Sin esto no se puede arrastrar (jornada en juego) */
  onMove?: (id: string, target: DropTarget) => void;
}) {
  const [settings] = useSettings();
  const [still] = useState(() => settings.saver || window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  // Solo al abrir entran línea a línea; los cambios de después son inmediatos
  const [entering, setEntering] = useState(!still);
  const [drag, setDrag] = useState<Dragging>();
  const dragged = useRef(false);
  const release = useRef<() => void>(() => {});
  const move = useRef(onMove);
  move.current = onMove;

  const slots = FORMATIONS[formation];
  // De la portería a la delantera
  const lines = [...new Set(slots.map((s) => s.y))].sort((a, b) => b - a);

  useEffect(() => {
    const timer = setTimeout(() => setEntering(false), (lines.length * LINE_DELAY + 0.8) * 1000);
    return () => {
      clearTimeout(timer);
      release.current();
    };
  }, []);

  const press = (event: ReactPointerEvent<HTMLElement>, id: string) => {
    if (!onMove || !event.isPrimary || event.button !== 0) return;
    release.current();
    dragged.current = false;
    const pointer = event.pointerId;
    const from = { x: event.clientX, y: event.clientY };
    const width = event.currentTarget.offsetWidth;
    const scroller = event.currentTarget.closest('main');
    let { x, y } = from;
    let active = false;
    let frame = 0;

    const under = () => (document.elementFromPoint(x, y)?.closest('[data-drop]') as HTMLElement | null)?.dataset.drop;
    const paint = () => setDrag({ id, x, y, width, over: under() });
    // Llevando una carta al borde, la pantalla se desplaza sola
    const scroll = () => {
      if (scroller) {
        const box = scroller.getBoundingClientRect();
        const step = y < box.top + 70 && y < from.y - 20 ? -9 : y > Math.min(box.bottom, window.innerHeight) - 100 && y > from.y + 20 ? 9 : 0;
        const before = scroller.scrollTop;
        scroller.scrollTop += step;
        if (scroller.scrollTop !== before) paint();
      }
      frame = requestAnimationFrame(scroll);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      x = e.clientX;
      y = e.clientY;
      if (!active) {
        if (Math.hypot(x - from.x, y - from.y) < 8) return;
        active = true;
        dragged.current = true;
        vibrate(15);
        frame = requestAnimationFrame(scroll);
      }
      paint();
    };
    const finish = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', finish);
      window.removeEventListener('keydown', onKey);
      cancelAnimationFrame(frame);
      setDrag(undefined);
      // El clic que llega justo después de soltar no debe abrir la ficha
      setTimeout(() => { dragged.current = false; });
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      const target = active ? parseTarget(under()) : undefined;
      finish();
      if (target) move.current?.(id, target);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && finish();

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', finish);
    window.addEventListener('keydown', onKey);
    release.current = finish;
  };

  const positionOf = (id: string) => players.get(id)?.position;
  /** Si la carta que se arrastra se puede soltar ahí */
  const fits = (target: DropTarget) => !!drag && Array.isArray(moveLineup(formation, placed, positionOf, drag.id, target));
  const look = (key: string, target: DropTarget, own?: string) => {
    if (!drag) return '';
    if (own === drag.id) return 'opacity-30';
    if (!fits(target)) return 'opacity-40';
    return drag.over === key ? 'scale-110 rounded-xl ring-[3px] ring-volt' : 'rounded-xl ring-2 ring-volt/60';
  };

  const card = (player: FPlayer, starter: boolean) => {
    const { score, side, over } = info(player, starter);
    return (
      <>
        <FutMini player={player} captain={starter && captain === player.id} score={score} side={side} />
        {over}
      </>
    );
  };
  const button = (player: FPlayer) => ({
    type: 'button' as const,
    'aria-label': `${player.name}, ${t(player.position)}`,
    onClick: () => { if (!dragged.current) onPlayer(player.id); },
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => press(e, player.id),
    onDragStart: (e: { preventDefault: () => void }) => e.preventDefault(),
    onContextMenu: (e: { preventDefault: () => void }) => { if (onMove) e.preventDefault(); },
  });

  const starters = slots.flatMap((slot) => players.get(placed[slot.id])?.id ?? []);
  const moving = drag && players.get(drag.id);
  const fromPitch = !!drag && starters.includes(drag.id);

  // En pantallas grandes se encoge entero, para ver a la vez el campo y el banquillo
  return (
    <div className="mx-auto w-full max-w-md overflow-hidden rounded-[1.4rem] border border-white/10 bg-[#04060a] shadow-[0_0_34px_-14px_#00f58c] grande:max-w-[max(20rem,calc((100dvh_-_23rem)*0.667))]">
      <dl className="grid grid-cols-3 divide-x divide-white/10 border-b border-white/10 bg-white/[0.03] text-center">
        {[
          { label: total.label, value: total.value, tone: 'text-volt' },
          { label: t('Titulares'), value: `${starters.length}/11`, tone: starters.length < 11 ? 'text-gold' : '' },
          { label: t('Formación'), value: formation, tone: '' },
        ].map((cell) => (
          <div key={cell.label} className="min-w-0 px-1 py-2">
            <dt className="truncate text-[9px] font-extrabold uppercase tracking-wide text-muted">{cell.label}</dt>
            <dd className={`display text-2xl leading-none ${cell.tone}`}>{cell.value}</dd>
          </div>
        ))}
      </dl>

      {/* isolate: las cartas se apilan entre ellas sin tapar las fichas que se abren encima */}
      <div className="relative isolate aspect-[10/15] w-full">
        <Stage />
        {/* De arriba abajo, para que cada fila quede por encima de la anterior */}
        {[...slots].sort((a, b) => a.y - b.y).map((slot) => {
          const player = players.get(placed[slot.id]);
          const delay = entering ? lines.indexOf(slot.y) * LINE_DELAY : 0;
          const key = `slot:${slot.id}`;
          return (
            <motion.div
              key={player?.id ?? slot.id}
              initial={false}
              animate={{ left: `${slot.x}%`, top: `${slot.y}%` }}
              transition={spring}
              className="absolute w-[18.6%] -translate-x-1/2 -translate-y-1/2"
              style={{ zIndex: Math.round(slot.y) }}
            >
              <motion.div
                initial={still ? false : { opacity: 0, y: 26, scale: 0.7 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ ...spring, delay }}
              >
                <div data-drop={key} className={`relative transition duration-150 ${look(key, { slot: slot.id }, player?.id)}`}>
                  {player ? (
                    <button {...button(player)} className={`relative block w-full text-left ${onMove ? 'cursor-grab touch-none' : ''}`}>
                      {card(player, true)}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onEmpty?.(slot)}
                      disabled={!onEmpty}
                      aria-label={t('Hueco de {role}', { role: t(slot.role) })}
                      className="grid aspect-[64/90] w-full place-items-center rounded-[10px] border-2 border-dashed border-white/30 bg-black/40 text-white/60"
                    >
                      <span className="flex flex-col items-center gap-1">
                        {onEmpty && <Plus {...ICON} size={20} />}
                        <b className="text-[10px] font-extrabold uppercase tracking-widest">{t(slot.role)}</b>
                      </span>
                    </button>
                  )}
                </div>
              </motion.div>
            </motion.div>
          );
        })}
      </div>

      {bench && (
        <div
          data-drop="bench"
          className={`border-t pb-2 pt-1.5 transition-colors ${drag && fromPitch ? 'border-volt bg-volt/10' : 'border-white/10 bg-black/60'}`}
        >
          <h3 className="px-3 pb-2 text-[11px] font-extrabold uppercase tracking-widest text-muted">
            {drag && fromPitch
              ? <span className="text-volt">{t('Suelta aquí para mandarlo al banquillo')}</span>
              : <>{t('Banquillo · reservas (no puntúan)')} ({bench.length})</>}
          </h3>
          <ul className="flex min-h-24 w-full flex-wrap justify-center gap-x-[1.5%] gap-y-3 pb-1 pt-1.5">
            {bench.map((player) => {
              const key = `player:${player.id}`;
              // Arrastrando otro suplente no hay nada que marcar aquí
              const style = drag && drag.id !== player.id && !fromPitch ? '' : look(key, { player: player.id }, player.id);
              return (
                <li key={player.id} data-drop={key} className={`w-[18.6%] transition duration-150 ${style}`}>
                  <button {...button(player)} className={`relative block w-full text-left ${onMove ? 'cursor-grab touch-none' : ''}`}>
                    {card(player, false)}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {moving && createPortal(
        <div
          aria-hidden
          className="pointer-events-none fixed z-[90] -translate-x-1/2 -translate-y-[70%] rotate-3 scale-110 drop-shadow-[0_18px_22px_rgb(0_0_0/0.8)]"
          style={{ left: drag.x, top: drag.y, width: drag.width }}
        >
          <FutMini player={moving} captain={captain === moving.id} score={info(moving, fromPitch).score} side={info(moving, fromPitch).side} />
        </div>,
        document.body,
      )}
    </div>
  );
}
