/* Identidad de los clubes: escudo, camiseta, retrato de jugador y bandera. */
import { useId, useState } from 'react';
import { REAL_ART } from '../config';
import { competitionByCode, leagueLogo } from '../data/competitions';
import { KITS, type KitDesign } from '../data/kits';
import wikiKits from '../data/kits-2627.json';
import { retroOf } from '../data/retro';
import type { Kit } from '../data/live/league';
import { primeOf, teamArt, useCutout } from '../data/live/portraits';
import { headCrop } from '../logic/crop';
import { useClubs } from '../data/live/store';
import { teamById } from '../data/teams';
import { t } from '../i18n';
import { Crest } from './ui';

/** La primera imagen de la lista que no haya fallado. */
function useFirstImage(sources: (string | undefined)[]) {
  const [failed, setFailed] = useState<string[]>([]);
  const url = REAL_ART ? sources.find((s): s is string => !!s && !failed.includes(s)) : undefined;
  return [url, () => url && setFailed((list) => [...list, url])] as const;
}

/** De dónde puede salir el escudo de un club, por orden. */
function useCrestSources(team: string): (string | undefined)[] {
  // El de otras ligas tiene una versión para fondos oscuros; no todos, así que se prueba y se sigue
  const logo = teamById(team).logo;
  return [useClubs().data?.[team]?.crest, teamArt(team)?.badge, logo?.replace('/500/', '/500-dark/'), logo];
}

/** Escudo oficial en un hueco cuadrado; si no carga, el escudo propio. */
export function TeamCrest({ team, size = 40 }: { team: string; size?: number }) {
  const [url, fail] = useFirstImage(useCrestSources(team));
  return (
    <span className="grid aspect-square shrink-0 place-items-center p-0.5" style={{ width: size, height: size }} aria-hidden>
      {url ? (
        <img
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={fail}
          className="aspect-square size-full min-h-0 object-contain drop-shadow-[0_2px_8px_rgb(0_0_0/0.5)]"
        />
      ) : (
        <Crest team={teamById(team)} size={size * 0.88} />
      )}
    </span>
  );
}

/* ---------------------------------------------------------------- Camisetas */

const SHAPE = 'M31 5 43 3.500Q50 10 57 3.500L69 5 89 24 78.500 39 69 32.500V59H31V32.500L21.500 39 11 24Z';
const COLLARS = {
  crew: 'M43 3.500Q50 10 57 3.500',
  v: 'M43 3.500 50 12 57 3.500',
  polo: 'M43 3.500 45 11 50 7.500 55 11 57 3.500',
};

/** Colores de las mangas y dibujo del tronco según el patrón del club. */
function Pattern({ design: { style, a, b } }: { design: KitDesign }) {
  const [left, right] = style === 'sleeves' ? [b, b] : style === 'halves' ? [b, a] : [a, a];
  return (
    <>
      <rect width="31" height="59" fill={left} />
      <rect x="69" width="31" height="59" fill={right} />
      <rect x="31" width="38" height="59" fill={a} />
      {style === 'stripes' && [34, 44.600, 55.200].map((x) => <rect key={x} x={x} width="5.300" height="59" fill={b} />)}
      {style === 'halves' && <rect x="50" width="19" height="59" fill={b} />}
      {style === 'band' && <rect x="43" width="14" height="59" fill={b} />}
      {style === 'chest' && <rect x="31" y="22" width="38" height="10" fill={b} />}
      {style === 'diagonal' && <path d="M69 3V59H31Z" fill={b} />}
    </>
  );
}

/** Camiseta dibujada: patrón del club, cuello, escudo, parche en la manga, tejido y dorsal. */
export function AuthenticKit({ kit, design, crests = [], patches = [], size = 48, number }: {
  /** Equipación tal como la describe Wikipedia (LaLiga) */
  kit?: Kit;
  /** Patrón y colores del club, si no hay lo anterior */
  design?: KitDesign;
  /** Escudo en el pecho: se usa el primero que cargue */
  crests?: (string | undefined)[];
  /** Parche de la liga en la manga, igual */
  patches?: (string | undefined)[];
  size?: number;
  number?: number;
}) {
  const id = useId();
  const [crest, crestFailed] = useFirstImage(crests);
  const [patch, patchFailed] = useFirstImage(patches);
  const plan: KitDesign = design ?? { style: 'plain', a: '#334155', b: '#64748b' };
  const collar = COLLARS[plan.collar ?? 'crew'];
  const trim = kit ? kit.right : (plan.trim ?? plan.b);
  const pieces = kit && [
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
        {pieces ? (
          pieces.map((p) => (
            <g key={p.x}>
              <rect x={p.x} width={p.width} height="59" fill={p.color} />
              {p.image && <image href={p.image} x={p.x} y="0" width={p.width} height="59" preserveAspectRatio="none" />}
            </g>
          ))
        ) : (
          <Pattern design={plan} />
        )}
        <rect x="9" width="82" height="62" fill={`url(#${id}t)`} />
        <rect x="9" width="82" height="62" fill={`url(#${id}s)`} />
        {/* costuras, puños y bajo */}
        <path d="M31 8V33M69 8V33" stroke="#000" strokeOpacity="0.25" strokeWidth="0.700" />
        <path d="M11 24 21.500 39M89 24 78.500 39" stroke={trim} strokeWidth="4" />
        <path d="M31 57.500H69" stroke="#000" strokeOpacity="0.3" strokeWidth="0.600" />
        {/* pliegues */}
        <path d="M34 30Q40 42 36 58M66 34Q60 46 64 58" fill="none" stroke="#000" strokeOpacity="0.18" strokeWidth="1.400" />
      </g>
      <path d={collar} fill="none" stroke={trim} strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" />
      <path d={collar} fill="none" stroke="#000" strokeOpacity="0.3" strokeWidth="0.800" />
      <path d={SHAPE} fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth="0.700" />
      {/* Halo claro y sombra: que el escudo se vea aunque sea del color de la camiseta */}
      <filter id={`${id}h`} x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="0" stdDeviation="0.55" floodColor="#fff" floodOpacity="0.95" />
        <feDropShadow dx="0" dy="0.3" stdDeviation="0.6" floodColor="#000" floodOpacity="0.6" />
      </filter>
      {crest && <image key={crest} href={crest} onError={crestFailed} filter={`url(#${id}h)`} x="53.500" y="11.500" width="14" height="14" preserveAspectRatio="xMidYMid meet" />}
      {patch && (
        <>
          <rect x="72.500" y="16" width="10" height="10" rx="2" fill="#fff" />
          <image key={patch} href={patch} onError={patchFailed} x="73.100" y="16.600" width="8.800" height="8.800" preserveAspectRatio="xMidYMid meet" />
        </>
      )}
      {number !== undefined && (
        <text x="50" y="45" textAnchor="middle" fontSize="21" fontWeight="800" fontFamily="'Barlow Condensed', sans-serif" fill="#fff" stroke="#05070b" strokeWidth="3" paintOrder="stroke">
          {number}
        </text>
      )}
    </svg>
  );
}

type Side = 'home' | 'away';
const WIKI_KITS = wikiKits as Record<string, Partial<Record<Side, Kit>>>;

/** Equipación de la temporada según Wikipedia: LaLiga se lee en directo; las demás vienen guardadas. */
export function useKit(team: string, side: Side): Kit | undefined {
  const club = useClubs().data?.[team];
  return (side === 'home' ? club?.kit : club?.awayKit) ?? WIKI_KITS[team]?.[side];
}

/** Las fotos de camiseta llevan en el nombre cuándo se subieron: de antes de mayo de 2026 son de otra temporada. */
const isOld = (url: string) => {
  const stamp = Number(/(\d{10})(?:\.\w+)?$/.exec(url)?.[1]);
  return !!stamp && stamp * 1000 < Date.UTC(2026, 4, 1);
};

/** Camiseta dibujada de un club, con su escudo y el parche de su liga. */
export function DrawnShirt({ team, side = 'home', size, number }: { team: string; side?: Side; size: number; number?: number }) {
  const kit = useKit(team, side);
  const [a, b] = teamById(team).colors;
  // Sobre la tela van los escudos con sus colores; la versión para fondos oscuros, la última
  const [own, badge, dark, plain] = useCrestSources(team);
  const crests = [own, badge, plain, dark];
  const code = team.startsWith('club:') || team.startsWith('leg:') ? undefined : team.includes(':') ? team.split(':')[0] : 'esp.1';
  const league = code ? competitionByCode(code) : undefined;
  // La visitante no se inventa: sin datos, se dice
  if (side === 'away' && !kit) return <span className="text-xs text-faint">{t('Sin datos')}</span>;
  return (
    <AuthenticKit
      kit={kit}
      design={KITS[team] ?? { style: 'plain', a, b: b === a ? '#f8fafc' : b }}
      crests={crests}
      // Si el logo de la liga no carga, la bandera del país
      patches={league ? [leagueLogo(league).replace('500-dark', '500'), flagUrl(league.nation)] : []}
      size={size}
      number={number}
    />
  );
}

/** La dibujada al instante y, cuando llega, encima la foto de la equipación de casa si la hay. */
export function TeamShirt({ team, size = 48, number }: { team: string; size?: number; number?: number }) {
  const drawn = useKit(team, 'home');
  const photo = REAL_ART ? teamArt(team)?.jersey : undefined;
  // Una foto de otra temporada solo cede ante un dibujo que sí sea de esta (lo dice el nombre del patrón)
  const jersey = photo && !(/2627/.test(drawn?.b ?? '') && isOld(photo)) ? photo : undefined;
  const [failed, setFailed] = useState<string>();
  const [loaded, setLoaded] = useState<string>();

  if (!jersey || failed === jersey) return <DrawnShirt team={team} size={size} number={number} />;
  const shown = loaded === jersey;
  return (
    <span className="relative grid aspect-square shrink-0 place-items-center" style={{ width: size, height: size }} aria-hidden>
      {!shown && <DrawnShirt team={team} size={size} number={number} />}
      <img
        src={`${jersey}/small`}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(jersey)}
        onError={() => setFailed(jersey)}
        className={`absolute inset-0 size-full min-h-0 object-contain drop-shadow-[0_6px_10px_rgb(0_0_0/0.6)] ${shown ? '' : 'opacity-0'}`}
      />
      {shown && number !== undefined && (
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

/** Casa y visitante una al lado de la otra. Si de la visitante no hay datos, se dice. */
export function KitPair({ team, size = 96 }: { team: string; size?: number }) {
  const label = 'text-[10px] font-extrabold uppercase tracking-widest text-muted';
  return (
    <div className="grid grid-cols-2 gap-3 text-center">
      <figure className="flex min-w-0 flex-col items-center justify-between gap-2">
        <span className="grid place-items-center" style={{ height: size }}><TeamShirt team={team} size={size} /></span>
        <figcaption className={label}>{t('Local')}</figcaption>
      </figure>
      <figure className="flex min-w-0 flex-col items-center justify-between gap-2">
        <span className="grid place-items-center" style={{ height: size }}>
          <DrawnShirt team={team} side="away" size={size} />
        </span>
        <figcaption className={label}>{t('Visitante')}</figcaption>
      </figure>
    </div>
  );
}

/* ---------------------------------------------------------------- Retratos */

export interface PortraitPlayer {
  id: string;
  name: string;
  team: string;
  no?: number;
  /** Número de ESPN, si se sabe: localiza el retrato sin depender del nombre */
  espn?: string;
}

/** Cada fuente encuadra distinto: aquí se deja en cabeza y hombros. */
const frame = (url: string) => {
  if (url.includes('thesportsdb')) return 'left-[-30%] top-[-1%] w-[160%]';
  if (url.includes('premierleague')) return 'left-[-22%] top-0 w-[144%]';
  return 'inset-0 size-full object-bottom';
};

/** Busto de carta: recorte de frente que se funde por abajo; sin foto, su camiseta oficial. */
export function PlayerPortrait({ player, size = 52, bare }: {
  player: PortraitPlayer;
  size?: number;
  /** Sin escudo en la esquina (en las cartas ya va aparte) */
  bare?: boolean;
}) {
  const cutout = useCutout(player.id || player.espn ? player : undefined);
  const [failed, setFailed] = useState<string>();
  const url = REAL_ART && cutout !== failed ? cutout : undefined;
  // Las de época son fotos enteras, no recortes: se encuadran por la cabeza
  const shot = url ? primeOf(player.id) : undefined;
  const box = shot && headCrop(shot);
  // Hasta que llega la imagen se ve la camiseta, no un hueco
  const [loaded, setLoaded] = useState<string>();
  const color = teamById(player.team).colors[0];

  return (
    <span aria-hidden className="relative block shrink-0" style={{ width: size, height: size }}>
      <span
        className="absolute inset-0 rounded-full"
        style={{ background: `radial-gradient(circle at 50% 38%, ${color}73, ${color}1f 48%, transparent 70%)` }}
      />
      {url && (
        <span
          className={`absolute inset-0 overflow-hidden ${shot
            ? '[mask-image:radial-gradient(ellipse_56%_62%_at_50%_42%,black_72%,transparent_100%)]'
            : '[mask-image:linear-gradient(to_bottom,black_78%,transparent_100%)]'}`}
        >
          <img
            // TheSportsDB sirve tamaños; otras fuentes, solo el original
            src={url.includes('thesportsdb') ? `${url}/${size > 90 ? 'medium' : 'small'}` : url}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailed(url)}
            onLoad={() => setLoaded(url)}
            // La imagen llega de cintura para arriba: se encuadra cabeza y hombros
            className={`absolute max-w-none ${box ? '' : `object-contain drop-shadow-[0_8px_16px_rgb(0_0_0/0.65)] ${frame(url)}`}`}
            style={box && shot ? {
              height: `${100 / box.side}%`,
              width: `${(100 * shot.ratio) / box.side}%`,
              left: `${(-100 * box.x) / box.side}%`,
              top: `${(-100 * box.y) / box.side}%`,
            } : undefined}
          />
        </span>
      )}
      {(!url || loaded !== url) && <NoPhoto player={player} size={size} bare={bare} />}
    </span>
  );
}

function NoPhoto({ player, size, bare }: { player: PortraitPlayer; size: number; bare?: boolean }) {
  const [a] = teamById(player.team).colors;
  return (
    <span className="absolute inset-0 grid place-items-center">
      {/* La camiseta de esta temporada no es la de una leyenda: se dibuja con los colores del club */}
      {player.id.startsWith('leg:')
        ? <AuthenticKit design={retroOf(player.id)?.design ?? { style: 'plain', a, b: '#f8fafc' }} size={size * 0.84} />
        : <TeamShirt team={player.team} number={player.no} size={size * 0.84} />}
      {!bare && (
        <span className="absolute -bottom-0.5 -right-0.5">
          <TeamCrest team={player.team} size={Math.max(13, size * 0.3)} />
        </span>
      )}
    </span>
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
  Albania: 'Albania', Angola: 'Angola', Australia: 'Australia', Bolivia: 'Bolivia', 'Cabo Verde': 'Cape Verde', Chequia: 'the Czech Republic',
  Finlandia: 'Finland', Gabón: 'Gabon', Grecia: 'Greece', Guadalupe: 'France', Guinea: 'Guinea', 'Guinea-Bisáu': 'Guinea-Bissau',
  Indonesia: 'Indonesia', Islandia: 'Iceland', Israel: 'Israel', Kenia: 'Kenya', Malasia: 'Malaysia', Mali: 'Mali', 'Macedonia del Norte': 'North Macedonia',
  'RD Congo': 'the Democratic Republic of the Congo', 'Arabia Saudí': 'Saudi Arabia',
  'Kosovo': 'Kosovo', 'Bosnia y Herzegovina': 'Bosnia and Herzegovina', 'Gambia': 'The Gambia', 'Túnez': 'Tunisia', 'Congo': 'the Republic of the Congo', 'Surinam': 'Suriname', 'Burkina Faso': 'Burkina Faso', 'Montenegro': 'Montenegro', 'Jamaica': 'Jamaica', 'Uzbekistán': 'Uzbekistan', 'Zambia': 'Zambia', 'Lituania': 'Lithuania', 'Mauritania': 'Mauritania', 'Benín': 'Benin', 'República Centroafricana': 'the Central African Republic', 'Jordania': 'Jordan', 'Curazao': 'Curaçao', 'Haití': 'Haiti', 'Armenia': 'Armenia', 'Guinea Ecuatorial': 'Equatorial Guinea', 'Luxemburgo': 'Luxembourg', 'Tanzania': 'Tanzania', 'Panamá': 'Panama', 'Emiratos Árabes': 'the United Arab Emirates', 'Liberia': 'Liberia', 'Azerbaiyán': 'Azerbaijan', 'Nueva Zelanda': 'New Zealand', 'Mozambique': 'Mozambique', 'Níger': 'Niger', 'Letonia': 'Latvia', 'Estonia': 'Estonia', 'Filipinas': 'the Philippines', 'Tailandia': 'Thailand', 'Sierra Leona': 'Sierra Leone', 'Burundi': 'Burundi', 'Martinica': 'France', 'Madagascar': 'Madagascar', 'Honduras': 'Honduras', 'Irak': 'Iraq', 'Nueva Caledonia': 'New Caledonia', 'Ruanda': 'Rwanda', 'Guayana Francesa': 'France', 'República Dominicana': 'the Dominican Republic', Togo: 'Togo', 'País Vasco': 'the Basque Country',
};

const flagUrl = (nation: string) =>
  FLAGS[nation] && `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(`Flag of ${FLAGS[nation]}.svg`)}?width=120`;

/** Bandera del país (dominio público, desde Wikimedia Commons). */
export function Flag({ nation, size = 34 }: { nation: string; size?: number }) {
  const name = FLAGS[nation];
  const [failed, setFailed] = useState(false);
  if (!name || failed) {
    return <span aria-hidden className="display grid shrink-0 place-items-center rounded-md bg-white/10 text-[11px]" style={{ width: size, height: size * 0.66 }}>{nation.slice(0, 3).toUpperCase()}</span>;
  }
  return (
    <img
      src={flagUrl(nation)}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="shrink-0 rounded-md border border-white/15 object-cover shadow-[0_6px_10px_-4px_rgb(0_0_0/0.8)]"
      style={{ width: size, height: size * 0.66 }}
    />
  );
}
