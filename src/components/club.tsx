/* Identidad de los clubes: escudo, camiseta, retrato de jugador y bandera. */
import { useId, useState } from 'react';
import { REAL_ART } from '../config';
import type { Kit } from '../data/live/league';
import { teamArt, useCutout } from '../data/live/portraits';
import { useClubs } from '../data/live/store';
import { teamById } from '../data/teams';
import { Crest } from './ui';

/** Escudo oficial en un hueco cuadrado; si no carga, el escudo propio. */
export function TeamCrest({ team, size = 40 }: { team: string; size?: number }) {
  const official = useClubs().data?.[team]?.crest ?? teamArt(team)?.badge;
  const [failed, setFailed] = useState<string>();
  const url = REAL_ART && official !== failed ? official : undefined;
  return (
    <span className="grid aspect-square shrink-0 place-items-center" style={{ width: size, height: size }} aria-hidden>
      {url ? (
        <img
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(url)}
          className="aspect-square size-full min-h-0 object-contain drop-shadow-[0_4px_12px_rgb(0_0_0/0.5)]"
        />
      ) : (
        <Crest team={teamById(team)} size={size * 0.88} />
      )}
    </span>
  );
}

/* ---------------------------------------------------------------- Camisetas */

const SHAPE = 'M31 5 43 3.500Q50 10 57 3.500L69 5 89 24 78.500 39 69 32.500V59H31V32.500L21.500 39 11 24Z';

/** Camiseta dibujada: patrón del club, cuello, pliegues, tejido y dorsal. */
export function AuthenticKit({ kit, size = 48, number }: { kit: Kit; size?: number; number?: number }) {
  const id = useId();
  const pieces = [
    { x: 0, width: 31, color: kit.left, image: kit.la },
    { x: 31, width: 38, color: kit.body, image: kit.b },
    { x: 69, width: 31, color: kit.right, image: kit.ra },
  ];
  return (
    <svg width={size} height={size * 0.78} viewBox="9 0 82 62" aria-hidden className="shrink-0 overflow-visible drop-shadow-[0_6px_8px_rgb(0_0_0/0.55)]">
      <clipPath id={`${id}c`}>
        <path d={SHAPE} />
      </clipPath>
      <linearGradient id={`${id}s`} x1="0" x2="1">
        <stop offset="0" stopColor="#000" stopOpacity="0.35" />
        <stop offset="0.28" stopColor="#fff" stopOpacity="0.14" />
        <stop offset="0.55" stopColor="#000" stopOpacity="0" />
        <stop offset="0.76" stopColor="#fff" stopOpacity="0.08" />
        <stop offset="1" stopColor="#000" stopOpacity="0.38" />
      </linearGradient>
      <pattern id={`${id}t`} width="1.600" height="1.600" patternUnits="userSpaceOnUse">
        <circle cx="0.400" cy="0.400" r="0.350" fill="#fff" opacity="0.12" />
        <circle cx="1.200" cy="1.200" r="0.350" fill="#000" opacity="0.14" />
      </pattern>
      <g clipPath={`url(#${id}c)`}>
        {pieces.map((p) => (
          <g key={p.x}>
            <rect x={p.x} width={p.width} height="59" fill={p.color} />
            {p.image && <image href={p.image} x={p.x} y="0" width={p.width} height="59" preserveAspectRatio="none" />}
          </g>
        ))}
        <rect x="9" width="82" height="62" fill={`url(#${id}t)`} />
        <rect x="9" width="82" height="62" fill={`url(#${id}s)`} />
        {/* costuras de las mangas */}
        <path d="M31 8V33M69 8V33" stroke="#000" strokeOpacity="0.25" strokeWidth="0.700" />
      </g>
      <path d="M43 3.500Q50 10 57 3.500" fill="none" stroke={kit.right} strokeWidth="2.600" strokeLinecap="round" />
      <path d="M43 3.500Q50 10 57 3.500" fill="none" stroke="#000" strokeOpacity="0.3" strokeWidth="0.800" />
      <path d={SHAPE} fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth="0.700" />
      {number !== undefined && (
        <text x="50" y="39" textAnchor="middle" fontSize="22" fontWeight="800" fontFamily="'Barlow Condensed', sans-serif" fill="#fff" stroke="#05070b" strokeWidth="3" paintOrder="stroke">
          {number}
        </text>
      )}
    </svg>
  );
}

/** Equipación real de la temporada; si no está, la dibujada. */
export function TeamShirt({ team, size = 48, number }: { team: string; size?: number; number?: number }) {
  const club = useClubs().data?.[team];
  const jersey = REAL_ART ? teamArt(team)?.jersey : undefined;
  const [failed, setFailed] = useState<string>();

  if (!jersey || failed === jersey) {
    const [a] = teamById(team).colors;
    return <AuthenticKit kit={club?.kit ?? { left: a, body: a, right: a }} size={size} number={number} />;
  }
  return (
    <span className="relative grid aspect-square shrink-0 place-items-center" style={{ width: size, height: size }} aria-hidden>
      <img
        src={`${jersey}/small`}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(jersey)}
        className="size-full min-h-0 object-contain drop-shadow-[0_6px_10px_rgb(0_0_0/0.6)]"
      />
      {number !== undefined && (
        <span
          className="display absolute inset-x-0 bottom-[16%] text-center text-white [text-shadow:0_1px_4px_#000,0_0_2px_#000]"
          style={{ fontSize: size * 0.3 }}
        >
          {number}
        </span>
      )}
    </span>
  );
}

/* ---------------------------------------------------------------- Retratos */

export interface PortraitPlayer {
  id: string;
  name: string;
  team: string;
  no?: number;
}

/** Busto de carta: recorte de frente que se funde por abajo, o silueta con dorsal y escudo. */
export function PlayerPortrait({ player, size = 52, bare }: {
  player: PortraitPlayer;
  size?: number;
  /** Sin dorsal ni escudo en la silueta (en el campo ya van en la camiseta) */
  bare?: boolean;
}) {
  const cutout = useCutout(player.id ? player : undefined);
  const [failed, setFailed] = useState<string>();
  const url = REAL_ART && cutout !== failed ? cutout : undefined;
  // Hasta que llega la imagen se ve la silueta, no un hueco
  const [loaded, setLoaded] = useState<string>();
  const color = teamById(player.team).colors[0];

  return (
    <span aria-hidden className="relative block shrink-0" style={{ width: size, height: size }}>
      <span
        className="absolute inset-0 rounded-full"
        style={{ background: `radial-gradient(circle at 50% 38%, ${color}73, ${color}1f 48%, transparent 70%)` }}
      />
      {url && (
        <span className="absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_74%,transparent_100%)]">
          <img
            src={`${url}/${size > 90 ? 'medium' : 'small'}`}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailed(url)}
            onLoad={() => setLoaded(url)}
            // La imagen llega de cintura para arriba: se encuadra cabeza y hombros
            className="absolute left-[-30%] top-[-1%] w-[160%] max-w-none object-contain drop-shadow-[0_8px_16px_rgb(0_0_0/0.65)]"
          />
        </span>
      )}
      {(!url || loaded !== url) && <Silhouette player={player} size={size} bare={bare} />}
    </span>
  );
}

function Silhouette({ player, size, bare }: { player: PortraitPlayer; size: number; bare?: boolean }) {
  const id = useId();
  return (
    <>
      <svg viewBox="0 0 64 64" className="absolute inset-0 size-full drop-shadow-[0_8px_12px_rgb(0_0_0/0.65)]">
        <radialGradient id={`${id}h`} cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#46546f" />
          <stop offset="0.6" stopColor="#1c2537" />
          <stop offset="1" stopColor="#0c111b" />
        </radialGradient>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0.72" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={`${id}m`}>
          <rect width="64" height="64" fill={`url(#${id}f)`} />
        </mask>
        <g fill={`url(#${id}h)`} mask={`url(#${id}m)`}>
          <path d="M32 5c8 0 13 6 13 14.500S39.500 36 32 36s-13-8-13-16.500S24 5 32 5Z" />
          <path d="M25 33h14l1.500 6C52 41 59 48 60 64H4c1-16 8-23 19.500-25Z" />
        </g>
      </svg>
      {!bare && player.no !== undefined && (
        <span className="display absolute inset-x-0 bottom-[10%] text-center text-white/90" style={{ fontSize: size * 0.3 }}>
          {player.no}
        </span>
      )}
      {!bare && (
        <span className="absolute -bottom-0.5 -right-0.5">
          <TeamCrest team={player.team} size={Math.max(13, size * 0.3)} />
        </span>
      )}
    </>
  );
}

/* ---------------------------------------------------------------- Banderas */

const FLAGS: Record<string, string> = {
  Alemania: 'Germany', 'Alemania Federal': 'Germany', Argelia: 'Algeria', Argentina: 'Argentina', Austria: 'Austria',
  Bélgica: 'Belgium', Brasil: 'Brazil', Bulgaria: 'Bulgaria', Camerún: 'Cameroon', Canadá: 'Canada', Chile: 'Chile',
  Colombia: 'Colombia', 'Corea del Sur': 'South Korea', 'Costa de Marfil': "Côte d'Ivoire", 'Costa Rica': 'Costa Rica',
  Croacia: 'Croatia', Dinamarca: 'Denmark', Ecuador: 'Ecuador', Egipto: 'Egypt', Escocia: 'Scotland',
  Eslovaquia: 'Slovakia', Eslovenia: 'Slovenia', España: 'Spain', 'Estados Unidos': 'the United States',
  Francia: 'France', Gales: 'Wales', Georgia: 'Georgia', Ghana: 'Ghana', Hungría: 'Hungary', Inglaterra: 'England',
  Irlanda: 'Ireland', Italia: 'Italy', Japón: 'Japan', Marruecos: 'Morocco', México: 'Mexico', Nigeria: 'Nigeria',
  Noruega: 'Norway', 'Países Bajos': 'the Netherlands', Paraguay: 'Paraguay', Perú: 'Peru', Polonia: 'Poland',
  Portugal: 'Portugal', 'República Checa': 'the Czech Republic', Rumanía: 'Romania', Senegal: 'Senegal',
  Serbia: 'Serbia', Suecia: 'Sweden', Suiza: 'Switzerland', Turquía: 'Turkey', Ucrania: 'Ukraine', Uruguay: 'Uruguay',
  Venezuela: 'Venezuela', URSS: 'the Soviet Union', 'Unión Soviética': 'the Soviet Union', Rusia: 'Russia',
};

/** Bandera del país (dominio público, desde Wikimedia Commons). */
export function Flag({ nation, size = 34 }: { nation: string; size?: number }) {
  const name = FLAGS[nation];
  const [failed, setFailed] = useState(false);
  if (!name || failed) {
    return <span aria-hidden className="display grid shrink-0 place-items-center rounded-md bg-white/10 text-[11px]" style={{ width: size, height: size * 0.66 }}>{nation.slice(0, 3).toUpperCase()}</span>;
  }
  return (
    <img
      src={`https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(`Flag of ${name}.svg`)}?width=120`}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="shrink-0 rounded-md border border-white/15 object-cover shadow-[0_6px_10px_-4px_rgb(0_0_0/0.8)]"
      style={{ width: size, height: size * 0.66 }}
    />
  );
}
