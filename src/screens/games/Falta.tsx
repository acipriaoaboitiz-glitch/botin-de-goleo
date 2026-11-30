/* Falta directa: apuntas, das comba y eliges fuerza para salvar la barrera. */
import { animate } from 'framer-motion';
import { useRef, useState, type PointerEvent } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PowerMeter } from '../../components/arcade';
import { PlayerPortrait } from '../../components/club';
import { Crowd, ResultCard } from '../../components/gamekit';
import { Button } from '../../components/ui';
import { castFrom, fresh, markSeen, useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { famous, type GamePlayer } from '../../data/pools';
import { useStored } from '../../lib/storage';
import { play } from '../../lib/audio';
import { celebrate } from '../../lib/fx';
import { teamById } from '../../data/teams';
import { useArt } from '../../lib/fantasy';
import { flight, freeKick, GOAL, KICK_POINTS, swipeShot, WALL, type KickResult, type Shot } from '../../logic/arcade';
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
  markSeen([taker?.id, keeper?.id]);
  return { taker, keeper };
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
  const [ball, setBall] = useState({ x: 0, y: SPOT, r: 4 });
  const [keeperX, setKeeperX] = useState<number>();
  const [result, setResult] = useState<KickResult>();
  const [flying, setFlying] = useState(false);
  const [taken, setTaken] = useState<KickResult[]>([]);
  const [buttons, setButtons] = useStored<boolean>('falta-botones', false);
  const [swipe, setSwipe] = useState<{ x: number; y: number }[]>([]);
  const path = useRef<{ x: number; y: number }[]>([]);
  const svg = useRef<SVGSVGElement>(null);
  const [, offerBest] = useBest('falta');
  const { award } = useRewards();
  const art = useArt();
  const { taker, keeper } = players;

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
    animate(0, end, {
      duration: 0.95 * end,
      ease: 'easeOut',
      onUpdate: (at) => {
        setBall({ ...onScreen(shot, at, wind), r: 4 - 1.8 * at });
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
    setResult(undefined);
    setBall({ x: 0, y: SPOT, r: 4 });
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
    return { x: ((e.clientX - box.left) / box.width) * 120 - 60, y: ((e.clientY - box.top) / box.height) * 84 - 50 };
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
  const color = teamById(keeper.team).colors[0];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2">
          <PlayerPortrait player={art(taker)} size={48} />
          <span className="min-w-0">
            <span className="display block truncate text-lg">{taker.name}</span>
            <span className="block text-[10px] font-bold text-muted">{t('Disparo {n} de {total}', { n: Math.min(taken.length + (result ? 0 : 1), SHOTS), total: SHOTS })}</span>
          </span>
        </span>
        <span className="display text-4xl text-gold">{points}<span className="text-sm text-muted"> {t('pts')}</span></span>
      </div>

      <p className="text-center text-xs font-extrabold uppercase tracking-widest text-muted">
        {t('Viento')}: <span className={wind ? 'text-gold' : ''}>{wind === 0 ? '0' : wind < 0 ? `← ${-wind}` : `${wind} →`}</span>
      </p>

      <div className="card">
        <svg ref={svg} viewBox="-60 -50 120 84" className="block w-full touch-none select-none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="img" aria-label={t('Portería, barrera y balón')}>
          <Crowd x={-60} y={-50} width={120} height={50} />
          <rect x="-60" y="0" width="120" height="34" fill="#0d2417" />
          <path d="M-60 12h120" stroke="#fff" strokeOpacity="0.15" strokeWidth="0.5" />
          {/* red y palos */}
          {Array.from({ length: 19 }, (_, i) => <path key={`v${i}`} d={`M${-45 + i * 5} ${-GOAL.height}V0`} stroke="#fff" strokeOpacity="0.1" strokeWidth="0.3" />)}
          {Array.from({ length: 7 }, (_, i) => <path key={`h${i}`} d={`M-50 ${-5 - i * 5}h100`} stroke="#fff" strokeOpacity="0.1" strokeWidth="0.3" />)}
          <path d={`M-50 0V${-GOAL.height}H50V0`} fill="none" stroke="#f8fafc" strokeWidth="1.6" />
          {[-50, 34].map((x) => (
            <rect key={x} x={x} y={-GOAL.height} width="16" height="13" fill="#f5b73b" fillOpacity="0.22" stroke="#f5b73b" strokeWidth="0.6" strokeDasharray="2 1.5" />
          ))}
          {[-42, 42].map((x) => <text key={x} x={x} y={-GOAL.height + 8} textAnchor="middle" fontSize="5" fontWeight="800" fill="#f5b73b">200</text>)}
          {/* portero */}
          <g transform={`translate(${keeperX ?? home} 0)`}>
            <path d="M-4 0v-8h8v8M-6-8l-1-11 4-2h6l4 2-1 11z" fill={color} stroke="#fff" strokeOpacity="0.4" strokeWidth="0.5" />
            <circle cx="0" cy="-24" r="3.4" fill="#d9a57b" />
            <path d="M-7-19l-6-4M7-19l6-4" stroke={color} strokeWidth="2.6" strokeLinecap="round" />
          </g>
          {/* barrera */}
          <g transform={`translate(${wallX} ${SPOT * (1 - WALL.at)})`}>
            {[-8, 0, 8].map((x) => (
              <g key={x} transform={`translate(${x} 0)`}>
                <path d={`M-3.6 0v-${WALL.height - 6}q3.600-3 7.200 0V0z`} fill="#334155" stroke="#fff" strokeOpacity="0.25" strokeWidth="0.5" />
                <circle cx="0" cy={-WALL.height + 3} r="2.8" fill="#64748b" />
              </g>
            ))}
          </g>
          {swipe.length > 1 && (
            <polyline points={swipe.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#00f58c" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          )}
          {ready && buttons && (
            <>
              <polyline points={guide} fill="none" stroke="#00f58c" strokeWidth="0.8" strokeDasharray="2 2" />
              <g transform={`translate(${aim * 62} -20)`} stroke="#00f58c" strokeWidth="0.8" fill="none">
                <circle r="4" />
                <path d="M-6 0h12M0-6v12" />
              </g>
            </>
          )}
          <circle cx={ball.x} cy={ball.y} r={ball.r} fill="#f8fafc" stroke="#05070b" strokeWidth="0.6" />
          <circle cx={ball.x} cy={ball.y} r={ball.r * 0.4} fill="#05070b" />
        </svg>
      </div>

      {result && (
        <p role="status" className={`display text-center text-4xl uppercase ${KICK_POINTS[result] ? (result === 'diana' ? 'text-gold' : 'text-volt') : 'text-crimson'}`}>
          {t(TEXT[result])}{KICK_POINTS[result] ? ` +${KICK_POINTS[result]}` : ''}
        </p>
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
