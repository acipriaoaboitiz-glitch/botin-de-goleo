/* Falta directa: apuntas, das comba y eliges fuerza para salvar la barrera. */
import { animate, motion } from 'framer-motion';
import { useRef, useState, type PointerEvent } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PowerMeter } from '../../components/arcade';
import { PlayerPortrait } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { BallArt, Figure, place, Stadium, VIEW, VIEWBOX, type Pose } from '../../components/SetPiece';
import { teamById } from '../../data/teams';
import { Button } from '../../components/ui';
import { castFrom, fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { famous, type GamePlayer } from '../../data/pools';
import { shuffle } from '../../lib/core';
import { useStored } from '../../lib/storage';
import { play } from '../../lib/audio';
import { celebrate } from '../../lib/fx';
import { useArt } from '../../lib/fantasy';
import { flight, freeKick, KICK_POINTS, swipeShot, WALL, type KickResult, type Shot } from '../../logic/arcade';
import { m, t } from '../../i18n';

const SHOTS = 5;
/** Altura del balón antes de chutar, en el dibujo */
const SPOT = 25;

export function Falta({ go }: ScreenProps) {
  return (
    <GameShell title={t('Falta directa')} kicker={t('Cinco disparos')} go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const any = (list: GamePlayer[]) => list[Math.floor(Math.random() * list.length)];
const cast = (list: GamePlayer[]) => {
  const taker = any(fresh(famous(list.filter((p) => p.position !== 'POR'), 200)));
  const keeper = any(fresh(famous(list.filter((p) => p.position === 'POR' && p.team !== taker?.team), 100), 12));
  // En la barrera, tres compañeros del portero
  const mates = shuffle(famous(list.filter((p) => p.team === keeper?.team && p.position !== 'POR'), 60)).slice(0, 3);
  markSeen([taker?.id, keeper?.id]);
  return { taker, keeper, mates };
};
const wallSide = () => (Math.random() < 0.5 ? -12 : 12);
/** El primer disparo sin viento; luego, cada vez más y hacia cualquier lado. */
const WIND = [0, 4, 7, 10, 13];
const gust = (shot: number) => WIND[Math.min(shot, WIND.length - 1)] * (Math.random() < 0.5 ? -1 : 1);

const TEXT: Record<KickResult, string> = {
  diana: m('¡Por la escuadra!'), gol: m('¡Golazo!'), parada: m('La saca el portero'), barrera: m('En la barrera'), fuera: m('Fuera'),
};

/** El balón en el dibujo: avanza hacia la portería y sube. */
const onScreen = (shot: Shot, t: number, wind: number) => {
  const p = flight(shot, t, wind);
  return { x: p.x, y: SPOT * (1 - t) - p.y };
};

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [players, setPlayers] = useState(() => cast(castFrom(data)));
  const [aim, setAim] = useState(0.55);
  const [curve, setCurve] = useState(0);
  const [wallX, setWallX] = useState(wallSide);
  const [wind, setWind] = useState(0);
  const [ball, setBall] = useState({ x: 0, y: SPOT, r: 4.6 });
  const [keeperX, setKeeperX] = useState<number>();
  const [result, setResult] = useState<KickResult>();
  const [flying, setFlying] = useState(false);
  const [taken, setTaken] = useState<KickResult[]>([]);
  const [buttons, setButtons] = useStored<boolean>('falta-botones', false);
  const [swipe, setSwipe] = useState<{ x: number; y: number }[]>([]);
  /** Por dónde acaba de pasar el balón */
  const [trail, setTrail] = useState<{ x: number; y: number; r: number }[]>([]);
  const path = useRef<{ x: number; y: number }[]>([]);
  const svg = useRef<SVGSVGElement>(null);
  const [, offerBest] = useBest('falta');
  const { award } = useRewards();
  const art = useArt();
  const { taker, keeper, mates } = players;

  if (!taker || !keeper) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores con foto.')}</p>;

  const points = taken.reduce((a, r) => a + KICK_POINTS[r], 0);
  const over = taken.length === SHOTS && !result && !flying;
  const home = wallX < 0 ? 16 : -16;
  const ready = !flying && !result && !over;

  const kick = (shot: Shot) => {
    const outcome = freeKick(shot, wallX, wind);
    // En la barrera el balón se queda a medio camino
    const end = outcome.result === 'barrera' ? WALL.at : 1;
    setFlying(true);
    setTrail([]);
    play('rumble');
    animate(0, end, {
      duration: 0.95 * end,
      ease: 'easeOut',
      onUpdate: (at) => {
        const now = { ...onScreen(shot, at, wind), r: 4.6 - 2 * at };
        setBall(now);
        setTrail((old) => [...old.slice(-11), now]);
        setKeeperX(home + (outcome.keeperX - home) * Math.min(1, at * 1.15));
      },
      onComplete: () => {
        const next = [...taken, outcome.result];
        setTaken(next);
        setResult(outcome.result);
        setFlying(false);
        const won = KICK_POINTS[outcome.result];
        if (won) {
          award(won / 10);
          celebrate('goal', outcome.result === 'diana');
        } else play('wrong');
        if (next.length === SHOTS) offerBest(next.reduce((a, r) => a + KICK_POINTS[r], 0));
      },
    });
  };
  const resume = () => {
    setTrail([]);
    setResult(undefined);
    setBall({ x: 0, y: SPOT, r: 4.6 });
    setKeeperX(undefined);
    setWallX(wallSide());
    setWind(gust(taken.length));
  };
  const again = () => {
    setPlayers(cast(castFrom(data)));
    setTaken([]);
    resume();
    setWind(0);
  };
  /** Dedo o rat\u00f3n, en las unidades del dibujo. */
  const at = (e: PointerEvent<SVGSVGElement>) => {
    const box = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * VIEW.w + VIEW.x, y: ((e.clientY - box.top) / box.height) * VIEW.h + VIEW.y };
  };
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (!ready) return;
    if (buttons) {
      // Con botones, tocar el dibujo mueve la mira a lo ancho
      setAim(Math.max(-1, Math.min(1, at(e).x / 62)));
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    path.current = [at(e)];
    setSwipe(path.current);
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (!path.current.length) return;
    path.current = [...path.current, at(e)];
    setSwipe(path.current);
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    // El punto donde se levanta el dedo también cuenta: un gesto rápido casi no avisa por el camino
    const shot = path.current.length && e.type === 'pointerup' ? swipeShot([...path.current, at(e)]) : undefined;
    path.current = [];
    setSwipe([]);
    if (shot && ready) {
      play('tap');
      kick(shot);
    }
  };

  // Primer tramo de la trayectoria, como pista de la comba
  const guide = Array.from({ length: 8 }, (_, i) => {
    const step = (i / 7) * WALL.at;
    const p = flight({ aim, curve, power: 75 }, step);
    return `${p.x},${SPOT * (1 - step) - p.y}`;
  }).join(' ');
  const standing = keeperX ?? home;
  const stretch = standing - home;
  const pose: Pose = keeperX === undefined || Math.abs(stretch) < 6 ? 'ready' : stretch < 0 ? 'left' : 'right';
  const lean = pose === 'ready' ? 0 : Math.max(-62, Math.min(62, stretch * 1.8));

  return (
    <div className="space-y-3">
      <div className="card !p-3" style={{ backgroundImage: `linear-gradient(100deg, ${teamById(taker.team).colors[0]}77, #0b0f19 55%)` }}>
        <div className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2">
            <PlayerPortrait player={art(taker)} size={56} bare />
            <span className="min-w-0">
              <span className="display block truncate text-xl uppercase italic">{taker.name}</span>
              <span className="block text-[10px] font-bold uppercase tracking-widest text-muted">{t('Disparo {n} de {total}', { n: Math.min(taken.length + (result ? 0 : 1), SHOTS), total: SHOTS })}</span>
            </span>
          </span>
          <span className="display text-5xl italic text-gold drop-shadow-[0_0_14px_rgb(245_183_59/0.6)]">{points}<span className="text-sm not-italic text-muted"> {t('pts')}</span></span>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          {/* Cómo ha ido cada disparo */}
          <span aria-hidden className="flex gap-1.5">
            {Array.from({ length: SHOTS }, (_, i) => {
              const r = taken[i];
              return <span key={i} className={`grid size-6 place-items-center rounded-full border text-[11px] ${r === 'diana' ? 'border-gold bg-gold/25' : r === 'gol' ? 'border-volt bg-volt/25' : r ? 'border-crimson bg-crimson/25' : i === taken.length ? 'animate-pulse border-white/70' : 'border-white/20'}`}>{r === 'diana' ? '🎯' : r === 'gol' ? '⚽' : r ? '✕' : ''}</span>;
            })}
          </span>
          {/* El viento: cuanto más sopla, más flechas */}
          <span className="flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-muted">
            {t('Viento')}
            <b className={`display text-lg ${wind ? 'text-gold' : 'text-ink'}`}>{wind === 0 ? '0' : Math.abs(wind)}</b>
            {wind !== 0 && (
              <span aria-label={wind < 0 ? '←' : '→'} className="flex text-gold">
                {Array.from({ length: Math.ceil(Math.abs(wind) / 5) }, (_, i) => (
                  <motion.span key={i} animate={{ x: wind < 0 ? [3, -3] : [-3, 3], opacity: [0.2, 1, 0.2] }} transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.18 }}>{wind < 0 ? '‹' : '›'}</motion.span>
                ))}
              </span>
            )}
          </span>
        </div>
      </div>

      <Stadium colors={[teamById(taker.team).colors[0], teamById(keeper.team).colors[0]]} zoom={result && KICK_POINTS[result] ? { x: ball.x, y: ball.y } : undefined}>
        {/* El portero */}
        <div className="pointer-events-none absolute" style={place(standing, pose === 'ready' ? 1 : -4, 18)}>
          <motion.span className="block" animate={ready ? { y: [0, -3, 0], x: ['-6%', '6%', '-6%'], rotate: 0 } : { y: 0, x: 0, rotate: lean }} transition={ready ? { y: { duration: 0.5, repeat: Infinity }, x: { duration: 2, repeat: Infinity } } : { duration: 0.15 }}>
            <Figure team={keeper.team} player={keeper} pose={pose} keeper />
          </motion.span>
        </div>
        {/* La barrera salta cuando se golpea */}
        {[0, 1, 2].map((i) => (
          <div key={i} className="pointer-events-none absolute z-10" style={place(wallX + (i - 1) * 8, SPOT * (1 - WALL.at) + 2.5, 12.5)}>
            <motion.span className="block" animate={flying ? { y: ['0%', '-22%', '0%'] } : result === 'barrera' ? { rotate: [0, (i - 1) * 9, 0] } : { y: ['0%', '-1.5%', '0%'] }} transition={flying ? { duration: 0.65, delay: 0.06 + i * 0.03 } : result ? { duration: 0.4 } : { duration: 1.1, repeat: Infinity, delay: i * 0.2 }}>
              <Figure team={keeper.team} player={mates[i]} pose={flying ? 'up' : 'wall'} />
            </motion.span>
          </div>
        ))}
        {/* Quien lanza */}
        <motion.div className="pointer-events-none absolute z-10" initial={false} animate={ready ? place(-24, 43, 22) : place(-9, 34, 19)} transition={{ duration: 0.24, ease: 'easeIn' }}>
          <motion.span className="block" animate={ready ? { y: [0, -4, 0] } : { rotate: [0, -6, 12, 4] }} transition={ready ? { duration: 1.3, repeat: Infinity } : { duration: 0.45 }}>
            <Figure team={taker.team} player={taker} pose={ready ? 'ready' : 'run'} />
          </motion.span>
        </motion.div>
        <svg ref={svg} viewBox={VIEWBOX} className="absolute inset-0 z-20 size-full touch-none select-none overflow-visible" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="img" aria-label={t('Portería, barrera y balón')}>
          {/* Las dos escuadras iluminadas */}
          {[-41.5, 41.5].map((x) => (
            <g key={x} transform={`translate(${x} -32.5)`} pointerEvents="none">
              <motion.circle r="7" fill="#f5b73b" fillOpacity="0.16" stroke="#f5b73b" strokeWidth="0.6" animate={{ r: [6.4, 7.6, 6.4], opacity: [0.75, 1, 0.75] }} transition={{ duration: 1.4, repeat: Infinity }} />
              <circle r="4.2" fill="none" stroke="#fff1cc" strokeWidth="0.45" />
              <text y="1.5" textAnchor="middle" fontSize="4.2" fontWeight="800" fontFamily="'Barlow Condensed', sans-serif" fill="#fff1cc">200</text>
            </g>
          ))}
          {swipe.length > 1 && (
            <>
              <polyline points={swipe.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#00f58c" strokeOpacity="0.3" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
              <polyline points={swipe.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#00f58c" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </>
          )}
          {ready && buttons && (
            <>
              <polyline points={guide} fill="none" stroke="#00f58c" strokeWidth="0.9" strokeDasharray="2 2" />
              <g transform={`translate(${aim * 62} -20)`} stroke="#00f58c" strokeWidth="0.9" fill="none">
                <circle r="4" />
                <path d="M-6 0h12M0-6v12" />
              </g>
            </>
          )}
          {/* La estela del tiro */}
          {trail.slice(0, -1).map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={p.r * (0.25 + (i / trail.length) * 0.6)} fill="#fff" opacity={0.05 + (i / trail.length) * 0.28} pointerEvents="none" />)}
          {/* Al marcar, los puntos saltan desde la red */}
          {result && KICK_POINTS[result] > 0 && (
            <g pointerEvents="none">
              {[0, 1, 2].map((i) => <motion.circle key={i} cx={ball.x} cy={ball.y} fill="none" stroke={result === 'diana' ? '#f5b73b' : '#fff'} strokeWidth="0.6" initial={{ r: 2, opacity: 0 }} animate={{ r: 17, opacity: [0, 1, 0] }} transition={{ delay: i * 0.13, duration: 0.65 }} />)}
              {Array.from({ length: 12 }, (_, i) => <motion.circle key={`s${i}`} r="0.9" fill={result === 'diana' ? '#f5b73b' : '#00f58c'} initial={{ cx: ball.x, cy: ball.y, opacity: 1 }} animate={{ cx: ball.x + Math.cos(i * 0.524) * 17, cy: ball.y + Math.sin(i * 0.524) * 17 + 6, opacity: 0 }} transition={{ duration: 0.8, ease: 'easeOut' }} />)}
              <motion.text x={Math.max(-40, Math.min(40, ball.x))} textAnchor="middle" fontSize="9" fontWeight="800" fontFamily="'Barlow Condensed', sans-serif" fill={result === 'diana' ? '#f5b73b' : '#00f58c'} stroke="#05070b" strokeWidth="1.4" paintOrder="stroke" initial={{ y: ball.y, opacity: 0 }} animate={{ y: ball.y - 8, opacity: 1 }} transition={{ delay: 0.15 }}>+{KICK_POINTS[result]}</motion.text>
            </g>
          )}
          {/* Mientras no se chuta, un aro invita a tocar el balón */}
          {ready && !buttons && !swipe.length && (
            <motion.circle cx="0" cy={SPOT} fill="none" stroke="#00f58c" strokeWidth="0.7" initial={{ r: 4, opacity: 1 }} animate={{ r: 10, opacity: 0 }} transition={{ duration: 1.3, repeat: Infinity }} />
          )}
          <ellipse cx={ball.x} cy={Math.min(SPOT + ball.r, Math.max(ball.y + ball.r, SPOT + ball.r - 26 * (1 - ball.r / 4.4)))} rx={ball.r * 0.9} ry={ball.r * 0.26} fill="#000" opacity="0.35" />
          <g transform={`translate(${ball.x} ${ball.y}) rotate(${ball.x * 11 + ball.y * 17})`}>
            <BallArt r={ball.r * 1.05} />
          </g>
        </svg>
      </Stadium>

      {result && (
        <motion.p role="status" initial={{ scale: 2.6, opacity: 0, rotate: -8 }} animate={{ scale: 1, opacity: 1, rotate: -2 }} transition={{ type: 'spring', stiffness: 320, damping: 18 }} className={`display mx-auto w-fit rounded-2xl border-[3px] bg-night/90 px-6 py-1 text-center text-4xl uppercase italic ${KICK_POINTS[result] ? (result === 'diana' ? 'border-gold text-gold shadow-[0_0_40px_rgb(245_183_59/0.7)]' : 'border-volt text-volt shadow-[0_0_40px_rgb(0_245_140/0.65)]') : 'border-crimson text-crimson shadow-[0_0_30px_rgb(255_46_76/0.55)]'}`}>
          {t(TEXT[result])}{KICK_POINTS[result] ? ` +${KICK_POINTS[result]}` : ''}
        </motion.p>
      )}

      {over ? (
        <ResultCard
          title={t('{n} puntos', { n: points })}
          good={points >= 300}
          stars={points >= 700 ? 3 : points >= 400 ? 2 : points >= 100 ? 1 : 0}
          coins={points / 10}
          share={`${t('Falta directa')}: ${t('{n} puntos', { n: points })}\n${taken.map((k) => (k === 'diana' ? '🎯' : k === 'gol' ? '⚽' : '❌')).join('')}`}
          again={again}
          againLabel={t('Otra ronda')}
        />
      ) : result ? (
        <Button className="w-full" onClick={resume}>{taken.length === SHOTS ? t('Ver el resultado') : t('Siguiente falta')}</Button>
      ) : !buttons ? (
        <p className="text-center text-sm font-bold">
          {t('Desliza el dedo desde el balón hacia la portería.')}
          <span className="mt-1 block text-[11px] font-normal text-muted">{t('Cuanto más largo, más fuerte; si lo arqueas, el balón coge comba.')}</span>
        </p>
      ) : (
        <>
          <label className="block text-[11px] font-extrabold uppercase tracking-widest text-muted">
            {t('Puntería')}
            <input type="range" min={-100} max={100} value={Math.round(aim * 100)} disabled={flying} onChange={(e) => setAim(Number(e.target.value) / 100)} className="mt-1 block w-full accent-[#00f58c]" />
          </label>
          <label className="block text-[11px] font-extrabold uppercase tracking-widest text-muted">
            {t('Comba')} {curve === 0 ? t('(recta)') : curve < 0 ? t('(a la izquierda)') : t('(a la derecha)')}
            <input type="range" min={-100} max={100} value={Math.round(curve * 100)} disabled={flying} onChange={(e) => setCurve(Number(e.target.value) / 100)} className="mt-1 block w-full accent-[#f5b73b]" />
          </label>
          <PowerMeter onStop={(power) => kick({ aim, curve, power })} disabled={flying} />
          <p className="text-center text-[11px] text-muted">{t('Más fuerza, más alto. Para las escuadras doradas, quédate en el tramo marcado.')}</p>
        </>
      )}
      {!over && !result && (
        <Button variant="ghost" className="w-full" disabled={flying} onClick={() => setButtons(!buttons)}>
          {buttons ? t('Chutar deslizando el dedo') : t('Prefiero chutar con botones')}
        </Button>
      )}
    </div>
  );
}
