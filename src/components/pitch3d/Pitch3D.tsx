/*
 * El campo de los penaltis y las faltas: un lienzo que se redibuja entero. Se chuta deslizando el
 * dedo hacia la portería (o, de portero, tocando adónde te tiras).
 */
import { useReducedMotion } from 'framer-motion';
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { keeperShirt, realKit } from '../../data/realKits';
import { teamById } from '../../data/teams';
import type { FPlayer } from '../../lib/fantasy';
import { useSettings } from '../../lib/settings';
import { ballAt, impactTime, onPlane, project, readSwipe, strokeOf, WALL, type Cam, type Flight, type Swipe, type Touch, type V3 } from '../../logic/shot3d';
import { isLight } from './colors';
import { drawBall, drawNet, drawPosts, drawShadow, drawStadium } from './draw';
import { drawPlayer, type Look } from './figure';
import { keeper, kicker, waller } from './poses';

export interface Stage {
  cam: Cam;
  goalZ: number;
  ball: V3;
  keeperX: number;
  wall?: { z: number; xs: number[] };
}

export interface Move {
  flight: Flight;
  /** Adónde llegan las manos del portero y cuánto tarda en reaccionar */
  keeper: { x: number; y: number; wait: number };
  /** La barrera tras el golpeo */
  wall?: { z: number; xs: number[]; jumps: boolean };
}

export interface Who {
  team: string;
  /** Colores sueltos, para equipos que no están en la lista (Tu carrera) */
  colors?: [string, string];
  /** La camiseta del portero de ese equipo, si va de uniforme propio */
  keeperShirt?: string;
  player?: Pick<FPlayer, 'name' | 'number'>;
}

/** Alto del lienzo respecto al ancho */
const TALL = 1.28;
/** Segundos de carrerilla */
const RUN = 0.6;
/** Segundos que se sigue viendo después de llegar */
const AFTER = 0.85;

const clamp = (v: number) => Math.min(1, Math.max(0, v));

const pictures = new Map<string, HTMLImageElement>();
function picture(src: string | undefined) {
  if (!src) return undefined;
  let img = pictures.get(src);
  if (!img) {
    img = new Image();
    img.src = src;
    pictures.set(src, img);
  }
  return img;
}

/** La equipación del club, con su dibujo real si lo hay */
function lookOf({ team, colors, keeperShirt: gk, player }: Who, role: 'kicker' | 'keeper' | 'wall'): Look {
  const [main, second] = colors ?? teamById(team).colors;
  const skin = '#c68e6c';
  const hair = '#2a1c14';
  const name = (player?.name ?? '').trim().split(/\s+/).at(-1)?.toUpperCase().slice(0, 11);
  if (role === 'keeper') {
    const shirt = gk ?? keeperShirt(team);
    return { shirt, sleeve: shirt, shorts: '#111827', socks: shirt, number: player?.number ?? 1, keeper: true, skin, hair };
  }
  const real = colors ? undefined : realKit(team);
  const shirt = real?.body ?? main;
  const trim = second.toLowerCase() === shirt.toLowerCase() ? (isLight(shirt) ? '#111827' : '#f8fafc') : second;
  return {
    shirt, sleeve: real?.left ?? shirt, shorts: trim, socks: shirt, pattern: picture(real?.pattern),
    name: role === 'kicker' ? name : undefined, number: role === 'kicker' ? player?.number : undefined, back: role === 'kicker', skin, hair,
  };
}

export function Pitch3D({ stage, move, taker, goalie, wall, onSwipe, aim, onTap, onDone, label, children }: {
  stage: Stage;
  /** El tiro en marcha; sin él, todos esperan */
  move?: Move;
  taker: Who;
  goalie: Who;
  wall?: Who;
  /** Lanzar: el gesto y el ancho del lienzo */
  onSwipe?: (swipe: Swipe, width: number) => void;
  /** Adónde iría el balón si se soltara ya: se marca con un aro mientras se dibuja */
  aim?: (swipe: Swipe, width: number) => V3;
  /** Parar: el punto de la portería que se ha tocado */
  onTap?: (point: { x: number; y: number }) => void;
  /** Cuando el tiro ya se ha visto entero */
  onDone?: () => void;
  label: string;
  /** Marcador y rótulos encima */
  children?: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [settings] = useSettings();
  const quiet = useReducedMotion() || settings.saver;
  const path = useRef<Touch[]>([]);
  const looks = useRef<{ taker: Look; goalie: Look; wall: Look }>(undefined);
  looks.current = { taker: lookOf(taker, 'kicker'), goalie: lookOf(goalie, 'keeper'), wall: lookOf(wall ?? goalie, 'wall') };
  const latest = useRef({ stage, move, onDone, aim, ready: !!onSwipe });
  latest.current = { stage, move, onDone, aim, ready: !!onSwipe };
  const started = useRef<{ move?: Move; at: number; done: boolean }>({ at: 0, done: false });

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext('2d')!;
    const back = document.createElement('canvas');
    const ghost = document.createElement('canvas');
    let painted = '';
    let frame = 0;
    let fonts = 0;
    let drawn = 0;
    void document.fonts?.ready.then(() => (fonts = 1));

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const { stage, move, onDone, aim, ready } = latest.current;
      // Con ahorro de batería o sin animaciones, esperando no hace falta redibujar a cada fotograma
      if (quiet && !move && !path.current.length && now - drawn < 250) return;
      drawn = now;
      // Al cerrar la pantalla puede quedar un fotograma pendiente
      const width = box.current?.clientWidth;
      if (!width) return;
      const height = Math.round(width * TALL);
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      if (el.width !== Math.round(width * ratio)) {
        el.width = Math.round(width * ratio);
        el.height = Math.round(height * ratio);
      }
      const { cam, goalZ } = stage;
      const colors = [looks.current!.taker.shirt, looks.current!.goalie.shirt];
      const key = `${el.width}|${Object.values(cam).join()}|${goalZ}|${colors.join()}|${fonts}`;
      if (key !== painted) {
        painted = key;
        back.width = el.width;
        back.height = el.height;
        const b = back.getContext('2d')!;
        b.setTransform(ratio, 0, 0, ratio, 0, 0);
        drawStadium(b, cam, width, height, goalZ, colors);
      }

      if (started.current.move !== move) started.current = { move, at: now, done: false };
      const since = move ? (now - started.current.at) / 1000 : 0;
      const run = move ? since / RUN : 0;
      /** Segundos desde el golpeo */
      const tau = move ? since - RUN : -1;
      const hit = move ? impactTime(move.flight) : 0;
      const scored = !!move && (move.flight.result === 'gol' || move.flight.result === 'diana');
      const clock = quiet ? 0 : now / 1000;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const jolt = scored && tau > hit && tau < hit + 0.4 && !quiet ? Math.sin((tau - hit) * 70) * 7 * ratio * (1 - (tau - hit) / 0.4) : 0;
      ctx.drawImage(back, jolt, 0);
      ctx.setTransform(ratio, 0, 0, ratio, jolt, 0);
      // Al marcar, la grada se llena de destellos
      if (scored && tau > hit && !quiet) {
        const top = project(cam, width, { x: 0, y: 0, z: goalZ + 7 }).y;
        ctx.fillStyle = '#fff';
        for (let i = 0; i < 26; i++) {
          const n = Math.floor(now / 70) * 31 + i * 97;
          ctx.globalAlpha = 0.9;
          ctx.fillRect(((n * 53) % 997) / 997 * width, top - ((n * 29) % 991) / 991 * width * 0.28, 2.4, 2.4);
        }
        ctx.globalAlpha = 1;
      }

      const ball = move && tau >= 0 ? ballAt(move.flight, tau) : stage.ball;
      drawNet(ctx, cam, width, goalZ, scored && tau > hit ? { x: move.flight.to.x, y: move.flight.to.y, age: tau - hit } : undefined);

      /** Lo que se pinta de lejos a cerca */
      const things: { depth: number; paint: () => void }[] = [];
      const depthOf = (p: V3) => project(cam, width, p).depth;
      things.push({ depth: depthOf({ x: 0, y: 1, z: goalZ }), paint: () => drawPosts(ctx, cam, width, goalZ) });

      const keeperZ = goalZ - 0.35;
      let dive = 0;
      let hands: { x: number; y: number } | undefined;
      if (move && tau > move.keeper.wait) {
        dive = clamp((tau - move.keeper.wait) / Math.max(0.22, hit - move.keeper.wait));
        // Después del vuelo cae al suelo
        const fall = clamp((tau - hit - 0.15) / 0.45);
        hands = { x: move.keeper.x, y: move.keeper.y + (Math.min(0.35, move.keeper.y) - move.keeper.y) * fall * fall };
      }
      const goalkeeper = keeper(stage.keeperX, keeperZ, hands, dive, clock);
      things.push({
        depth: depthOf({ x: goalkeeper.pelvis.x, y: 1, z: keeperZ }),
        paint: () => {
          drawShadow(ctx, cam, width, goalkeeper.pelvis, 0.55, 0.38);
          drawPlayer(ctx, cam, width, goalkeeper, looks.current!.goalie);
        },
      });

      const line = move?.wall && tau > 0.04 ? move.wall : stage.wall;
      if (line) {
        const jump = move?.wall?.jumps && tau > 0.02 ? Math.sin(Math.PI * clamp((tau - 0.02) / 0.75)) * (WALL.jump + 0.04) : 0;
        const k = clamp(tau / 0.25);
        line.xs.forEach((x, i) => {
          const from = stage.wall!;
          const at = { x: from.xs[i] + (x - from.xs[i]) * k, y: 0, z: from.z + (line.z - from.z) * k };
          things.push({
            depth: depthOf({ ...at, y: 1 }) + i * 0.001,
            paint: () => {
              drawShadow(ctx, cam, width, at, 0.34, 0.4 - jump * 0.4);
              drawPlayer(ctx, cam, width, waller(at, jump, clock), { ...looks.current!.wall, style: i });
            },
          });
        });
      }

      // Quien lanza, a la izquierda y por detrás del balón, mirando a la portería
      const ahead = { x: Math.sin(cam.yaw), z: Math.cos(cam.yaw) };
      const beside = (side: number, along: number): V3 => ({ x: stage.ball.x + ahead.z * side + ahead.x * along, y: 0, z: stage.ball.z - ahead.x * side + ahead.z * along });
      // Tan a un lado como quepa en la pantalla, según lo cerrada que esté la cámara
      const aside = Math.min(1.05, (0.33 * (project(cam, width, stage.ball).depth - 0.45)) / cam.focal);
      const body = kicker(beside(-aside, -0.45), beside(-0.34, -0.2), run, Math.max(0, tau), clock);
      things.push({
        depth: depthOf(body.pelvis),
        paint: () => {
          // Una vez golpeado, se transparenta (entero, no trozo a trozo) para que se vea la portería
          const solid = 1 - clamp(tau / 0.2) * 0.7;
          const target = solid < 1 ? ghost.getContext('2d')! : ctx;
          if (target !== ctx) {
            if (ghost.width !== el.width || ghost.height !== el.height) {
              ghost.width = el.width;
              ghost.height = el.height;
            }
            target.setTransform(1, 0, 0, 1, 0, 0);
            target.clearRect(0, 0, ghost.width, ghost.height);
            target.setTransform(ctx.getTransform());
          }
          drawShadow(target, cam, width, body.pelvis, 0.36, 0.45);
          drawPlayer(target, cam, width, body, looks.current!.taker);
          if (target === ctx) return;
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.globalAlpha = solid;
          ctx.drawImage(ghost, 0, 0);
          ctx.restore();
        },
      });

      const spin = move && tau > 0 ? -tau * (tau < hit ? 17 : 7) : 0.5;
      const twist = move && tau > 0 ? move.flight.bend * tau * 7 : 0.3;
      things.push({
        depth: depthOf(ball) - 0.05,
        paint: () => {
          drawShadow(ctx, cam, width, ball, 0.17, Math.max(0.12, 0.55 - ball.y * 0.2));
          // La estela
          if (move && tau > 0.05 && tau < hit) {
            for (const ghost of [3, 2, 1]) drawBall(ctx, cam, width, ballAt(move.flight, tau - ghost * 0.022), spin, twist, 0.22 - ghost * 0.05);
          }
          drawBall(ctx, cam, width, ball, spin, twist);
        },
      });
      things.sort((a, b) => b.depth - a.depth).forEach((x) => x.paint());

      // Mientras no se chuta, un aro invita a deslizar desde el balón
      if (!move && ready) {
        const p = project(cam, width, stage.ball);
        if (!path.current.length) {
          const pulse = quiet ? 0.4 : (now / 1300) % 1;
          ctx.strokeStyle = `rgb(0 245 140 / ${1 - pulse})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.k * 0.18 + pulse * width * 0.07, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      // El trazo del dedo
      if (path.current.length > 1) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (const [color, lw] of [['rgb(0 245 140 / 0.28)', width * 0.04], ['#00f58c', width * 0.012]] as const) {
          ctx.strokeStyle = color;
          ctx.lineWidth = lw;
          ctx.beginPath();
          path.current.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
          ctx.stroke();
        }
      }
      // Y el sitio al que va
      const swipe = aim && ready && !move && path.current.length > 1 ? readSwipe(strokeOf(path.current), width) : undefined;
      if (swipe) {
        const p = project(cam, width, aim!(swipe, width));
        for (const [color, lw] of [['rgb(0 0 0 / 0.55)', 5], ['#f5b73b', 2.5]] as const) {
          ctx.strokeStyle = color;
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.arc(p.x, p.y, width * 0.035, 0, Math.PI * 2);
          ctx.moveTo(p.x - width * 0.055, p.y);
          ctx.lineTo(p.x + width * 0.055, p.y);
          ctx.moveTo(p.x, p.y - width * 0.055);
          ctx.lineTo(p.x, p.y + width * 0.055);
          ctx.stroke();
        }
      }
      if (scored && tau > hit && tau < hit + 0.3) {
        ctx.fillStyle = `rgb(255 255 255 / ${0.4 * (1 - (tau - hit) / 0.3)})`;
        ctx.fillRect(-10, 0, width + 20, height);
      }

      if (move && !started.current.done && tau > hit + AFTER) {
        started.current.done = true;
        onDone?.();
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [quiet]);

  const at = (e: PointerEvent): Touch => {
    const area = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - area.left, y: e.clientY - area.top, t: e.timeStamp };
  };
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    if (move) return;
    if (onTap) return onTap(onPlane(stage.cam, box.current!.clientWidth, at(e), stage.goalZ));
    if (!onSwipe) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    path.current = [at(e)];
  };
  const drag = (e: PointerEvent) => {
    if (path.current.length) path.current = [...path.current, at(e)];
  };
  const up = (e: PointerEvent) => {
    if (!path.current.length) return;
    const width = box.current!.clientWidth;
    const stroke = strokeOf([...path.current, at(e)]);
    path.current = [];
    const swipe = e.type === 'pointerup' ? readSwipe(stroke, width) : undefined;
    if (swipe) onSwipe?.(swipe, width);
  };

  return (
    // Que quepa entero: en el móvil hay barra abajo; en el ordenador, más cabecera arriba
    <div ref={box} className="card relative mx-auto w-[min(100%,calc((100dvh-15.5rem)/1.28))] min-w-[min(100%,17rem)] overflow-hidden !rounded-3xl !p-0 pc:w-[min(100%,calc((100dvh-17.75rem)/1.28))]" style={{ aspectRatio: `1 / ${TALL}` }}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        onPointerDown={down}
        onPointerMove={drag}
        onPointerUp={up}
        onPointerCancel={up}
        className={`absolute inset-0 size-full select-none ${move ? '' : 'touch-none'} ${onTap ? 'cursor-crosshair' : 'cursor-grab'}`}
      />
      {children}
    </div>
  );
}
