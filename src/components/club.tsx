/* Identidad de los clubes: escudo, camiseta, retrato de jugador y bandera. */
import { useRef, useState } from 'react';
import { REAL_ART } from '../config';
import ownShirts from '../data/camisetas-propias.json';
import { cutoutOf, colourBackdrop, eraBox, hiddenFace, shotOf, teamArt, useCutout } from '../data/live/portraits';
import facesFrame from '../data/faces-frame.json';
import { headOf, uncut, useCutPhoto } from '../lib/cutout';
import { headCrop } from '../logic/crop';
import { isCloseUp, photoKey, placeCloseUp, placeHead, type HeadBox } from '../logic/head';
import { useClubs } from '../data/live/store';
import { teamById } from '../data/teams';
import { t } from '../i18n';
import { isoOf } from '../i18n/countries';
import { countryEs } from '../data/countries';
import { specialOf } from '../logic/special';
import { SpecialBadge } from './badges';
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
    <span className="grid aspect-square shrink-0 place-items-center" style={{ width: size, height: size, padding: Math.min(2, size * 0.05) }} aria-hidden>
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
        <Crest team={teamById(team)} size={size * 0.84} />
      )}
    </span>
  );
}

/** El escudo que acompaña a un jugador: el de su club, salvo leyendas e ídolos, que tienen el propio. */
export function PlayerCrest({ player, size = 40 }: { player: { id: string; team: string; idol?: number }; size?: number }) {
  const kind = specialOf(player);
  return kind ? <SpecialBadge kind={kind} size={size} /> : <TeamCrest team={player.team} size={size} />;
}

/* ---------------------------------------------------------------- Camisetas */

/** Las fotos de camiseta llevan en el nombre cuándo se subieron: de antes de mayo de 2026 son de otra temporada. */
const isOld = (url: string) => {
  const stamp = Number(/(\d{10})(?:\.\w+)?$/.exec(url)?.[1]);
  return !!stamp && stamp * 1000 < Date.UTC(2026, 4, 1);
};

/** La foto de la equipación de casa que haya: la puesta a mano o la de la fuente. */
const shirtOf = (team: string): string | undefined =>
  REAL_ART ? (ownShirts as Record<string, string>)[team] ?? teamArt(team)?.jersey : undefined;

/** La foto es de antes de esta temporada. */
export const isOldShirt = (team: string) => {
  const url = shirtOf(team);
  return !!url && url.includes('thesportsdb') && isOld(url);
};

/** Solo fotos de camisetas reales. Sin foto se ve el escudo: nunca una camiseta dibujada. */
export function TeamShirt({ team, size = 48, number }: { team: string; size?: number; number?: number }) {
  const jersey = shirtOf(team);
  const [failed, setFailed] = useState<string>();
  const [loaded, setLoaded] = useState<string>();
  const shown = !!jersey && failed !== jersey && loaded === jersey;
  return (
    <span className="relative grid aspect-square shrink-0 place-items-center" style={{ width: size, height: size }} aria-hidden>
      {!shown && <TeamCrest team={team} size={size * 0.62} />}
      {jersey && failed !== jersey && (
        <img
          // La fuente sirve tamaños; las puestas a mano, tal cual
          src={jersey.includes('thesportsdb') ? `${jersey}/small` : jersey}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(jersey)}
          onError={() => setFailed(jersey)}
          className={`absolute inset-0 size-full min-h-0 object-contain drop-shadow-[0_6px_10px_rgb(0_0_0/0.6)] ${shown ? '' : 'opacity-0'}`}
        />
      )}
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

/** La camiseta de casa en grande, para la ficha del club. */
export function KitPair({ team, size = 96 }: { team: string; size?: number }) {
  return (
    <figure className="flex flex-col items-center gap-2 text-center">
      <TeamShirt team={team} size={size * 1.4} />
      <figcaption className="text-[10px] font-extrabold uppercase tracking-widest text-muted">
        {isOldShirt(team) ? t('Camiseta de una temporada anterior') : t('Local')}
      </figcaption>
    </figure>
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
  /** Carta de ídolo: sin foto enseña su escudo */
  idol?: number;
  /** Leyendas e ídolos retirados: con la fecha de nacimiento se busca su foto */
  legend?: { born?: string };
}

/** Dónde está la cabeza en cada foto (`npm run encuadres`) */
const FRAMES = facesFrame as unknown as Record<string, HeadBox>;

/**
 * Una medida de cabeza enorme en la foto de un jugador de ahora es que el pelo o el cuerpo
 * engañaron a la medida: con ella la foto se alejaba y el jugador salía de pie, de cuerpo entero.
 * Esas se ignoran y la foto se encuadra con el ajuste de su web (cabeza y hombros).
 */
const trusted = (id: string, box: HeadBox | undefined) => (box && box[2] > 0.42 && !/^(leg|ido):/.test(id) ? undefined : box);

/** Para las que no están medidas, cada fuente con su ajuste: se deja en cabeza y hombros. */
const frame = (url: string) => {
  if (url.includes('thesportsdb')) return 'left-[-30%] top-[-1%] w-[160%]';
  // Las de la UEFA son de cabeza y hombros
  if (url.includes('img.uefa.com')) return 'left-[3%] top-0 w-[94%]';
  if (url.includes('premierleague')) return 'left-[-22%] top-0 w-[144%]';
  // Las webs de los clubes: medidas para que la cara salga igual de grande que en las demás
  if (url.includes('fcbarcelona')) return 'left-[-27%] top-[4%] w-[154%]';
  if (url.includes('valenciacf')) return 'left-[-7%] top-[2%] w-[114%]';
  if (url.includes('osasuna')) return 'left-[-17%] top-[4%] w-[134%]';
  if (url.includes('realsociedad')) return 'left-[-25%] top-[7%] w-[150%]';
  if (url.includes('/elc/images/')) return 'left-[-49%] top-[1%] w-[192%]';
  if (url.includes('/lev/images/')) return 'left-[0%] top-[5%] w-[100%]';
  if (url.includes('rccelta')) return 'left-[8%] top-[3%] w-[84%]';
  return 'inset-0 size-full object-bottom';
};

/** Lo que se acercan las caras recortadas en las cartas */
const ZOOM = 0.88;

/** Busto de carta: recorte de frente que se funde por abajo; sin foto, su camiseta oficial. */
export function PlayerPortrait({ player, size = 52, bare, faceOnly, quiet, studio }: {
  player: PortraitPlayer;
  size?: number;
  /** Sin escudo en la esquina (en las cartas ya va aparte) */
  bare?: boolean;
  /** Donde la camiseta delataría la respuesta: sin foto, solo su inicial */
  faceOnly?: boolean;
  /** Mientras no llega la foto no se pinta nada: debajo ya hay un dibujo */
  quiet?: boolean;
  /** En las leyendas, el retrato recortado antes que la foto de época: la cara queda centrada */
  studio?: boolean;
}) {
  const found = useCutout(player.id || player.espn ? player : undefined);
  const cutout = (studio && player.id ? cutoutOf(player.id) : undefined) ?? found;
  const [failed, setFailed] = useState<string>();
  const url = REAL_ART && cutout !== failed && !hiddenFace(player.id) ? cutout : undefined;
  const frameRef = useRef<HTMLSpanElement>(null);
  const src = useCutPhoto(url, () => setFailed(url), frameRef);
  const plain = uncut(url);
  // Las de época son fotos enteras, no recortes: se encuadran por la cabeza
  // Los de ahora con foto de época propia la tienen por su número de ESPN
  const era = url ? shotOf(player.id) ?? (player.espn ? shotOf(player.espn) : undefined) : undefined;
  const shot = era?.src === url ? era : undefined;
  const crop = shot && headCrop(shot);
  // En la carta, las caras recortadas un poco más cerca, como en el EA FC (la cabeza sigue arriba y el pecho llega abajo)
  const box = crop && studio && shot.frame ? { side: crop.side * ZOOM, x: crop.x + (crop.side * (1 - ZOOM)) / 2, y: crop.y + crop.side * (1 - ZOOM) * 0.18 } : crop;
  // Hay fotos tan cerradas que no dan para abrir el plano: en la carta se encoge el óvalo entero
  const shrink = studio && shot && box && !shot.cut ? Math.max(0.8, Math.min(1, 0.58 / (shot.at[2] / box.side))) : 1;
  // La foto medida se coloca con la cabeza centrada y del mismo tamaño que las demás
  // La tabla general no distingue temporadas de la UEFA: los retratos de época llevan lo suyo
  const measured = url && !shot ? (colourBackdrop(url) ? eraBox(url) ?? headOf(url) : trusted(player.id, FRAMES[photoKey(url)]) ?? headOf(url)) : undefined;
  const closeUp = !!studio && !!measured && isCloseUp(measured);
  const place = measured && (closeUp ? placeCloseUp : placeHead)(measured);
  // Hasta que llega la imagen se ve la camiseta, no un hueco
  const [loaded, setLoaded] = useState<string>();
  const color = teamById(player.team).colors[0];

  return (
    <span ref={frameRef} aria-hidden className="relative block shrink-0" style={{ width: size, height: size }}>
      {!quiet && (
        <span
          className="absolute inset-0 rounded-full"
          style={{ background: `radial-gradient(circle at 50% 38%, ${color}73, ${color}1f 48%, transparent 70%)` }}
        />
      )}
      {url && src && (
        <span
          style={shrink < 1 ? { transform: `scale(${shrink})`, transformOrigin: '50% 35%' } : undefined}
          className={`absolute inset-0 overflow-hidden ${shot
            // Las caras ya sin fondo solo se funden por abajo, como los recortes de ahora
            ? shot.cut
              // En la carta, como en el EA FC: el busto entero, cortado en seco por abajo (lo corta la carta) y sin
              // borde recto a los lados (los hombros se pierden poco a poco); fuera de la carta, fundido por abajo
              ? studio
                ? '[mask-image:linear-gradient(to_right,transparent,black_9%,black_91%,transparent)]'
                : '[mask-image:linear-gradient(to_bottom,black_80%,transparent_100%)]'
              : studio
              // En la carta, el óvalo se cierra antes para que no se vea el borde de la foto
              ? '[mask-image:radial-gradient(ellipse_49%_58%_at_50%_44%,black_60%,transparent_100%)]'
              : '[mask-image:radial-gradient(ellipse_56%_62%_at_50%_42%,black_72%,transparent_100%)]'
            : plain
              // Sin recortar trae su fondo blanco: un óvalo que se funde con la carta
              ? 'rounded-full [mask-image:radial-gradient(ellipse_50%_54%_at_50%_46%,black_62%,transparent_100%)]'
              : '[mask-image:linear-gradient(to_bottom,black_78%,transparent_100%)]'}`}
        >
          <img
            // TheSportsDB sirve tamaños; otras fuentes, solo el original
            src={url.includes('thesportsdb') ? `${url}/${size > 90 || shot ? 'medium' : 'small'}` : src}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setFailed(url)}
            onLoad={() => setLoaded(url)}
            // La imagen llega de cintura para arriba: se encuadra cabeza y hombros
            className={`absolute max-w-none ${box ? (shot?.cut && !studio ? 'drop-shadow-[0_6px_12px_rgb(0_0_0/0.6)]' : '') : `object-contain ${studio ? '' : 'drop-shadow-[0_8px_16px_rgb(0_0_0/0.65)]'} ${place ? 'h-auto' : frame(url)}`} ${closeUp ? '[mask-image:linear-gradient(to_bottom,black_72%,transparent_98%)]' : ''}`}
            // Con su proporción ya puesta: sin alto, una foto que empieza por encima del cuadro no llega a pedirse nunca
            style={place ? { width: `${place.width}%`, left: `${place.left}%`, top: `${place.top}%`, aspectRatio: measured![3] } : box && shot ? {
              height: `${100 / box.side}%`,
              width: `${(100 * shot.ratio) / box.side}%`,
              left: `${(-100 * box.x) / box.side}%`,
              top: `${(-100 * box.y) / box.side}%`,
            } : { aspectRatio: 'auto 1' }}
          />
        </span>
      )}
      {!quiet && (!url || loaded !== url) && (faceOnly
        ? <span className="display absolute inset-0 grid place-items-center uppercase text-muted" style={{ fontSize: size * 0.42 }}>{(player as { name: string }).name.slice(0, 1)}</span>
        : <NoPhoto player={player} size={size} bare={bare} />)}
    </span>
  );
}

function NoPhoto({ player, size, bare }: { player: PortraitPlayer; size: number; bare?: boolean }) {
  return (
    <span className="absolute inset-0 grid place-items-center">
      {/* La camiseta de esta temporada no es la de una leyenda: de ella, su escudo */}
      {specialOf(player)
        ? <PlayerCrest player={player} size={size * 0.6} />
        : <TeamShirt team={player.team} number={player.no} size={size * 0.84} />}
      {!bare && !specialOf(player) && (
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
  Albania: 'Albania', Angola: 'Angola', Australia: 'Australia', Bolivia: 'Bolivia', 'Cabo Verde': 'Cape Verde', Chequia: 'the Czech Republic', Checoslovaquia: 'the Czech Republic',
  Finlandia: 'Finland', Gabón: 'Gabon', Grecia: 'Greece', Guadalupe: 'France', Guinea: 'Guinea', 'Guinea-Bisáu': 'Guinea-Bissau',
  Indonesia: 'Indonesia', Islandia: 'Iceland', Israel: 'Israel', Kenia: 'Kenya', Malasia: 'Malaysia', Mali: 'Mali', 'Macedonia del Norte': 'North Macedonia',
  'RD Congo': 'the Democratic Republic of the Congo', 'Arabia Saudí': 'Saudi Arabia',
  'Kosovo': 'Kosovo', 'Bosnia y Herzegovina': 'Bosnia and Herzegovina', 'Gambia': 'The Gambia', 'Túnez': 'Tunisia', 'Congo': 'the Republic of the Congo', 'Surinam': 'Suriname', 'Burkina Faso': 'Burkina Faso', 'Montenegro': 'Montenegro', 'Jamaica': 'Jamaica', 'Uzbekistán': 'Uzbekistan', 'Zambia': 'Zambia', 'Lituania': 'Lithuania', 'Mauritania': 'Mauritania', 'Benín': 'Benin', 'República Centroafricana': 'the Central African Republic', 'Jordania': 'Jordan', 'Curazao': 'Curaçao', 'Haití': 'Haiti', 'Armenia': 'Armenia', 'Guinea Ecuatorial': 'Equatorial Guinea', 'Luxemburgo': 'Luxembourg', 'Tanzania': 'Tanzania', 'Panamá': 'Panama', 'Emiratos Árabes': 'the United Arab Emirates', 'Liberia': 'Liberia', 'Azerbaiyán': 'Azerbaijan', 'Nueva Zelanda': 'New Zealand', 'Mozambique': 'Mozambique', 'Níger': 'Niger', 'Letonia': 'Latvia', 'Estonia': 'Estonia', 'Filipinas': 'the Philippines', 'Tailandia': 'Thailand', 'Sierra Leona': 'Sierra Leone', 'Burundi': 'Burundi', 'Martinica': 'France', 'Madagascar': 'Madagascar', 'Honduras': 'Honduras', 'Irak': 'Iraq', 'Nueva Caledonia': 'New Caledonia', 'Ruanda': 'Rwanda', 'Guayana Francesa': 'France', 'República Dominicana': 'the Dominican Republic', Togo: 'Togo', 'País Vasco': 'the Basque Country',
};

const HOME_NATIONS: Record<string, string> = { Inglaterra: 'gb-eng', Escocia: 'gb-sct', Gales: 'gb-wls', 'Irlanda del Norte': 'gb-nir', URSS: 'ru', 'Unión Soviética': 'ru' };

const flagUrl = (given: string) => {
  // Vale con el nombre en español o tal como viene de los datos (en inglés)
  const nation = isoOf(given) || HOME_NATIONS[given] || FLAGS[given] ? given : countryEs(given);
  const code = HOME_NATIONS[nation] ?? isoOf(nation)?.toLowerCase();
  if (code) return `https://flagcdn.com/w80/${code}.png`;
  return FLAGS[nation] && `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(`Flag of ${FLAGS[nation]}.svg`)}?width=120`;
};

/** Bandera del país (dominio público, desde Wikimedia Commons). */
export function Flag({ nation, size = 34 }: { nation: string; size?: number }) {
  const name = flagUrl(nation);
  const [failed, setFailed] = useState(false);
  if (!name || failed) {
    // Pequeña, solo una pastilla: las letras no caben y se montan sobre lo de al lado
    return (
      <span aria-hidden className="display grid shrink-0 place-items-center overflow-hidden rounded-[3px] border border-white/20 bg-white/10 leading-none" style={{ width: size, height: size * 0.66, fontSize: size * 0.3 }}>
        {size >= 22 && nation.slice(0, 3).toUpperCase()}
      </span>
    );
  }
  return (
    <img
      src={flagUrl(nation)}
      alt=""
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="shrink-0 rounded-md border border-white/15 object-cover shadow-[0_6px_10px_-4px_rgb(0_0_0/0.8)]"
      style={{ width: size, height: size * 0.66 }}
    />
  );
}
