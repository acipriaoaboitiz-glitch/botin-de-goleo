/* Falta directa: apuntas, das comba y eliges fuerza para salvar la barrera. */
import { animate } from 'framer-motion';
import { useRef, useState, type PointerEvent } from 'react';
import type { ScreenProps } from '../../App';
import { GameShell, PowerMeter } from '../../components/arcade';
import { PlayerPortrait } from '../../components/club';
import { Button } from '../../components/ui';
import { useBest, useRewards, type useGamePlayers } from '../../lib/arcade';
import { teamById } from '../../data/teams';
import { useArt, type FPlayer } from '../../lib/fantasy';
import { flight, freeKick, GOAL, KICK_POINTS, WALL, type KickResult, type Shot } from '../../logic/arcade';

const SHOTS = 5;
/** Altura del balón antes de chutar, en el dibujo */
const SPOT = 25;

export function Falta({ go }: ScreenProps) {
  return (
    <GameShell title="Falta directa" kicker="Cinco disparos" go={go}>
      {(data) => <Play data={data} />}
    </GameShell>
  );
}

const any = (list: FPlayer[]) => list[Math.floor(Math.random() * list.length)];
const cast = (faces: FPlayer[]) => {
  const top = [...faces].sort((a, b) => b.value - a.value);
  const taker = any(top.filter((p) => p.position !== 'POR').slice(0, 40));
  return { taker, keeper: any(top.filter((p) => p.position === 'POR' && p.team !== taker?.team).slice(0, 20)) };
};
const wallSide = () => (Math.random() < 0.5 ? -12 : 12);

const TEXT: Record<KickResult, string> = {
  diana: '¡Por la escuadra!', gol: '¡Golazo!', parada: 'La saca el portero', barrera: 'En la barrera', fuera: 'Fuera',
};

/** El balón en el dibujo: avanza hacia la portería y sube. */
const onScreen = (shot: Shot, t: number) => {
  const p = flight(shot, t);
  return { x: p.x, y: SPOT * (1 - t) - p.y };
};

function Play({ data }: { data: ReturnType<typeof useGamePlayers> }) {
  const [players, setPlayers] = useState(() => cast(data.faces));
  const [aim, setAim] = useState(0.55);
  const [curve, setCurve] = useState(0);
  const [wallX, setWallX] = useState(wallSide);
  const [ball, setBall] = useState({ x: 0, y: SPOT, r: 4 });
  const [keeperX, setKeeperX] = useState<number>();
  const [result, setResult] = useState<KickResult>();
  const [flying, setFlying] = useState(false);
  const [taken, setTaken] = useState<KickResult[]>([]);
  const svg = useRef<SVGSVGElement>(null);
  const [, offerBest] = useBest('falta');
  const { award } = useRewards();
  const art = useArt();
  const { taker, keeper } = players;

  if (!taker || !keeper) return <p className="card p-5 text-center text-sm text-muted">Todavía no hay suficientes jugadores con foto.</p>;

  const points = taken.reduce((a, r) => a + KICK_POINTS[r], 0);
  const over = taken.length === SHOTS && !result && !flying;
  const home = wallX < 0 ? 16 : -16;
  const ready = !flying && !result && !over;

  const kick = (power: number) => {
    const shot: Shot = { aim, curve, power };
    const outcome = freeKick(shot, wallX);
    // En la barrera el balón se queda a medio camino
    const end = outcome.result === 'barrera' ? WALL.at : 1;
    setFlying(true);
    animate(0, end, {
      duration: 0.95 * end,
      ease: 'easeOut',
      onUpdate: (t) => {
        setBall({ ...onScreen(shot, t), r: 4 - 1.8 * t });
        setKeeperX(home + (outcome.keeperX - home) * Math.min(1, t * 1.15));
      },
      onComplete: () => {
        const next = [...taken, outcome.result];
        setTaken(next);
        setResult(outcome.result);
        setFlying(false);
        const won = KICK_POINTS[outcome.result];
        if (won) award(won / 10);
        if (next.length === SHOTS) offerBest(next.reduce((a, r) => a + KICK_POINTS[r], 0));
      },
    });
  };
  const resume = () => {
    setResult(undefined);
    setBall({ x: 0, y: SPOT, r: 4 });
    setKeeperX(undefined);
    setWallX(wallSide());
  };
  const again = () => {
    setPlayers(cast(data.faces));
    setTaken([]);
    resume();
  };
  /** Tocar el dibujo mueve la mira a lo ancho. */
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box || !ready) return;
    const x = ((e.clientX - box.left) / box.width) * 120 - 60;
    setAim(Math.max(-1, Math.min(1, x / 62)));
  };

  // Primer tramo de la trayectoria, como pista de la comba
  const guide = Array.from({ length: 8 }, (_, i) => {
    const t = (i / 7) * WALL.at;
    return `${flight({ aim, curve, power: 75 }, t).x},${SPOT * (1 - t) - flight({ aim, curve, power: 75 }, t).y}`;
  }).join(' ');
  const color = teamById(keeper.team).colors[0];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2">
          <PlayerPortrait player={art(taker)} size={48} />
          <span className="min-w-0">
            <span className="display block truncate text-lg">{taker.name}</span>
            <span className="block text-[10px] font-bold text-muted">Disparo {Math.min(taken.length + (result ? 0 : 1), SHOTS)} de {SHOTS}</span>
          </span>
        </span>
        <span className="display text-4xl text-gold">{points}<span className="text-sm text-muted"> pts</span></span>
      </div>

      <div className="card">
        <svg ref={svg} viewBox="-60 -50 120 84" className="block w-full touch-none select-none" onPointerDown={point} role="img" aria-label="Portería, barrera y balón">
          <rect x="-60" y="-50" width="120" height="50" fill="#0b1524" />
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
          {ready && (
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
          {TEXT[result]}{KICK_POINTS[result] ? ` +${KICK_POINTS[result]}` : ''}
        </p>
      )}

      {over ? (
        <div className="card p-4 text-center">
          <p className="display text-4xl text-gold">{points} puntos</p>
          <p className="text-sm text-muted">+{points / 10} monedas</p>
          <Button className="mt-3 w-full" onClick={again}>Otra ronda</Button>
        </div>
      ) : result ? (
        <Button className="w-full" onClick={resume}>{taken.length === SHOTS ? 'Ver el resultado' : 'Siguiente falta'}</Button>
      ) : (
        <>
          <label className="block text-[11px] font-extrabold uppercase tracking-widest text-muted">
            Puntería
            <input type="range" min={-100} max={100} value={Math.round(aim * 100)} disabled={flying} onChange={(e) => setAim(Number(e.target.value) / 100)} className="mt-1 block w-full accent-[#00f58c]" />
          </label>
          <label className="block text-[11px] font-extrabold uppercase tracking-widest text-muted">
            Comba {curve === 0 ? '(recta)' : curve < 0 ? '(a la izquierda)' : '(a la derecha)'}
            <input type="range" min={-100} max={100} value={Math.round(curve * 100)} disabled={flying} onChange={(e) => setCurve(Number(e.target.value) / 100)} className="mt-1 block w-full accent-[#f5b73b]" />
          </label>
          <PowerMeter onStop={kick} disabled={flying} />
          <p className="text-center text-[11px] text-muted">Más fuerza, más alto. Para las escuadras doradas, quédate en el tramo marcado.</p>
        </>
      )}
    </div>
  );
}
