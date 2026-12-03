/* Falta directa: eliges lanzador y golpeo, miras qué hace la barrera y chutas. */
import { animate, motion } from 'framer-motion';
import { useMemo, useRef, useState, type PointerEvent } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PowerMeter } from '../../components/arcade';
import { TeamCrest } from '../../components/club';
import { ResultCard } from '../../components/gamekit';
import { BallArt, Figure, place, ScoreBug, Stadium, VIEW, VIEWBOX, type Pose } from '../../components/SetPiece';
import { teamById } from '../../data/teams';
import { Button, Segmented } from '../../components/ui';
import { castFrom, fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { famous, type GamePlayer } from '../../data/pools';
import { shuffle } from '../../lib/core';
import { useStored } from '../../lib/storage';
import { play } from '../../lib/audio';
import { celebrate } from '../../lib/fx';
import { flight, freeKick, KICK_POINTS, strikeShot, swipeShot, WALL, wallAt, type KickResult, type Shot, type StrikeKind, type WallMove } from '../../logic/arcade';
import { cardName, ratingsFor } from '../../logic/ratings';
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

const any = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
const cast = (list: GamePlayer[]) => {
  // Tres lanzadores para elegir
  const takers = shuffle(fresh(famous(list.filter((p) => p.position !== 'POR'), 200))).slice(0, 3);
  const mine = new Set(takers.map((p) => p.team));
  const keeper = any(fresh(famous(list.filter((p) => p.position === 'POR' && !mine.has(p.team)), 100), 12));
  // En la barrera, tres compañeros del portero
  const mates = shuffle(famous(list.filter((p) => p.team === keeper?.team && p.position !== 'POR'), 60)).slice(0, 3);
  markSeen([...takers.map((p) => p.id), keeper?.id]);
  return { takers, keeper, mates };
};

const KINDS: StrikeKind[] = ['rosca', 'potente', 'raro'];
const KIND_NAME: Record<StrikeKind, string> = { rosca: m('Con rosca'), potente: m('Potente'), raro: m('Efecto raro') };
/** Lo mismo, en corto, para la ficha del lanzador */
const KIND_SHORT: Record<StrikeKind, string> = { rosca: m('Rosca'), potente: m('Potente'), raro: m('Efecto') };
/** El golpeo que mejor se le da a cada uno: siempre el mismo para el mismo jugador */
const specialty = (p: GamePlayer) => KINDS[[...p.id].reduce((a, c) => a + c.charCodeAt(0), 0) % KINDS.length];

const MOVES: WallMove[] = ['firme', 'salta', 'adelanta'];
const TELL: Record<WallMove, string> = {
  firme: m('La barrera suele aguantar quieta'),
  salta: m('La barrera suele saltar: un raso puede colarse'),
  adelanta: m('La barrera suele adelantarse: rodéala con comba'),
};
/** Lo que se ve venir y lo que hará de verdad: casi siempre coinciden */
const wallPlan = () => {
  const tell = any(MOVES);
  return { tell, move: Math.random() < 0.75 ? tell : any(MOVES) };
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
  const [who, setWho] = useState(0);
  const [kind, setKind] = useState<StrikeKind>('rosca');
  const [plan, setPlan] = useState(wallPlan);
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
  const { takers, keeper, mates } = players;
  const taker = takers[who] ?? takers[0];
  const ratings = useMemo(() => ratingsFor(data.all, (team) => teamById(team).name), [data.all]);
  const ratingFor = (p: GamePlayer) => ratings.get(p.id) ?? 70;

  if (!taker || !keeper) return <p className="card p-5 text-center text-sm text-muted">{t('Todavía no hay suficientes jugadores con foto.')}</p>;

  const points = taken.reduce((a, r) => a + KICK_POINTS[r], 0);
  const over = taken.length === SHOTS && !result && !flying;
  const home = wallX < 0 ? 16 : -16;
  const ready = !flying && !result && !over;

  const kick = (drawn: Shot) => {
    // En su especialidad, quien lanza afina más
    const shot = strikeShot(drawn, kind, ratingFor(taker) + (specialty(taker) === kind ? 8 : 0));
    const outcome = freeKick(shot, wallX, wind, plan.move);
    // En la barrera el balón se queda a medio camino
    const end = outcome.result === 'barrera' ? wallAt(wallX, plan.move).at : 1;
    setFlying(true);
    setTrail([]);
    play('kick');
    animate(0, end, {
      duration: (shot.kind === 'potente' ? 0.68 : shot.kind === 'raro' ? 1 : 0.95) * end,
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
        } else play(outcome.result === 'parada' ? 'save' : 'miss');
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
    setPlan(wallPlan());
    setWind(gust(taken.length));
  };
  const again = () => {
    setPlayers(cast(castFrom(data)));
    setWho(0);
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
      <Stadium
        colors={[teamById(taker.team).colors[0], teamById(keeper.team).colors[0]]}
        zoom={result && KICK_POINTS[result] ? { x: ball.x, y: ball.y } : undefined}
        shake={!!result && KICK_POINTS[result] > 0}
        hud={
          <div className="flex items-start justify-between gap-2">
            <ScoreBug
              left={<><TeamCrest team={taker.team} size={18} /><span className="max-w-[6.5rem] truncate">{taker.name.split(' ').at(-1)}</span></>}
              middle={<>{points}</>}
              right={
                <span className="flex gap-[3px]">
                  {Array.from({ length: SHOTS }, (_, i) => {
                    const r = taken[i];
                    return <span key={i} className={`size-2 rounded-full ${r === 'diana' ? 'bg-gold shadow-[0_0_6px_rgb(245_183_59/0.9)]' : r === 'gol' ? 'bg-volt' : r ? 'bg-crimson' : i === taken.length ? 'animate-pulse bg-white/70' : 'bg-white/25'}`} />;
                  })}
                </span>
              }
            />
            {/* El viento: cuanto más sopla, más flechas */}
            <span className="flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-[#05070b]/85 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-muted">
              {t('Viento')}
              <b className={`display text-sm ${wind ? 'text-gold' : 'text-ink'}`}>{Math.abs(wind)}</b>
              {wind !== 0 && (
                <span aria-label={wind < 0 ? '←' : '→'} className="flex text-gold">
                  {Array.from({ length: Math.ceil(Math.abs(wind) / 5) }, (_, i) => (
                    <motion.span key={i} animate={{ x: wind < 0 ? [2, -2] : [-2, 2], opacity: [0.2, 1, 0.2] }} transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.18 }}>{wind < 0 ? '‹' : '›'}</motion.span>
                  ))}
                </span>
              )}
            </span>
          </div>
        }
        overlay={result && (
          <motion.div role="status" initial={{ scale: 2.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 18, delay: 0.15 }} className="pointer-events-none absolute inset-x-0 bottom-[8%] z-40 flex justify-center px-3">
            <span className={`display rounded-xl border-2 bg-night/90 px-4 py-0.5 text-center text-[clamp(1.4rem,7vw,2.3rem)] uppercase italic ${KICK_POINTS[result] ? (result === 'diana' ? 'border-gold text-gold shadow-[0_0_30px_rgb(245_183_59/0.6)]' : 'border-volt text-volt shadow-[0_0_30px_rgb(0_245_140/0.55)]') : 'border-crimson text-crimson shadow-[0_0_26px_rgb(255_46_76/0.5)]'}`}>
              {t(TEXT[result])}{KICK_POINTS[result] ? ` +${KICK_POINTS[result]}` : ''}
            </span>
          </motion.div>
        )}
      >
        {/* El portero */}
        <div className="pointer-events-none absolute" style={place(standing, pose === 'ready' ? 0.5 : -4, 18)}>
          <motion.span className="block" animate={ready ? { y: [0, -3, 0], x: ['-6%', '6%', '-6%'], rotate: 0 } : { y: 0, x: 0, rotate: lean }} transition={ready ? { y: { duration: 0.5, repeat: Infinity }, x: { duration: 2, repeat: Infinity } } : { duration: 0.15 }}>
            <Figure team={keeper.team} player={keeper} pose={pose} keeper />
          </motion.span>
        </div>
        {/* La barrera salta cuando se golpea */}
        {[0, 1, 2].map((i) => (
          <div key={i} className="pointer-events-none absolute z-10" style={place(wallX + (i - 1) * 7, SPOT * (1 - WALL.at) + 2.5, 11.5)}>
            <motion.span
              className="block"
              animate={flying
                ? plan.move === 'salta' ? { y: ['0%', '-42%', '-34%', '0%'] } : plan.move === 'adelanta' ? { x: `${-Math.sign(wallX) * 20}%`, y: '12%', scale: 1.12 } : { y: ['0%', '-5%', '0%'] }
                : result === 'barrera' ? { rotate: [0, (i - 1) * 9, 0] } : { x: '0%', y: ['0%', '-1.5%', '0%'], scale: 1 }}
              transition={flying ? { duration: plan.move === 'adelanta' ? 0.28 : 0.7, delay: 0.04 + i * 0.02 } : result ? { duration: 0.4 } : { y: { duration: 1.1, repeat: Infinity, delay: i * 0.2 } }}
            >
              <Figure team={keeper.team} player={mates[i]} pose={flying && plan.move === 'salta' ? 'up' : 'wall'} />
            </motion.span>
          </div>
        ))}
        {/* Quien lanza */}
        <motion.div className="pointer-events-none absolute z-10" initial={false} animate={ready ? place(-14, 39, 22) : place(-6, 32, 19)} transition={{ duration: 0.24, ease: 'easeIn' }}>
          <motion.span className="block" animate={ready ? { y: [0, -4, 0] } : { rotate: [0, -6, 12, 4] }} transition={ready ? { duration: 1.3, repeat: Infinity } : { duration: 0.45 }}>
            <Figure team={taker.team} player={taker} pose={ready ? 'ready' : 'run'} back />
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
      ) : null}

      {!over && !result && (
        <div className="space-y-2">
          <p role="status" className={`rounded-xl border px-3 py-1.5 text-center text-xs font-bold ${plan.tell === 'firme' ? 'border-white/10 text-muted' : 'border-gold/30 bg-gold/10 text-gold'}`}>{t(TELL[plan.tell])}</p>
          {/* Quién la tira */}
          <div role="group" aria-label={t('Quién la tira')} className="grid grid-cols-3 gap-1.5">
            {takers.map((p, i) => (
              <button key={p.id} type="button" aria-pressed={p.id === taker.id} disabled={flying} onClick={() => { setWho(i); play('tap'); }} className={`flex min-w-0 items-center gap-1.5 rounded-xl border px-2 py-1.5 text-left ${p.id === taker.id ? 'border-volt bg-volt/10' : 'border-white/10 bg-surface/70'}`}>
                <span className={`display text-2xl leading-none ${p.id === taker.id ? 'text-volt' : 'text-ink'}`}>{ratingFor(p)}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[11px] font-extrabold">{cardName(p.name)}</span>
                  <span className="block truncate text-[9px] font-bold uppercase tracking-wide text-gold">★ {t(KIND_SHORT[specialty(p)])}</span>
                </span>
              </button>
            ))}
          </div>
          <Segmented label={t('Golpeo')} value={kind} onChange={setKind} options={KINDS.map((k) => ({ id: k, label: t(KIND_NAME[k]) }))} />
        </div>
      )}

      {over || result ? null : !buttons ? (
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
