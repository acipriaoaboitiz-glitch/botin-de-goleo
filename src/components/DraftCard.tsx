/*
 * La carta del draft: el metal según su nivel (fuego si es un ídolo, violeta si es una leyenda, hielo y
 * nieve si es de Navidad y el suyo cada promo: ver promoSkins.ts), la media grande, la cara centrada, el nombre y abajo país, liga y club.
 */
import { useLayoutEffect, useRef } from 'react';
import { competitionByCode, COMPETITIONS } from '../data/competitions';
import { SPOT_LABEL } from '../data/formations';
import { countryEs } from '../data/countries';
import { groupOf, isTopCard, type GamePlayer } from '../data/pools';
import { t } from '../i18n';
import { useArt } from '../lib/fantasy';
import { positionsOf, sideSpots } from '../logic/positions';
import { cardName } from '../logic/ratings';
import { statsOf } from '../logic/cardStats';
import { levelOf } from '../logic/tiers';
import { CardShell, LOOKS } from './CardShell';
import { Flag, PlayerCrest, PlayerPortrait } from './club';
import { LeagueLogo } from './LeagueCarousel';
import { PROMO_SKINS } from './promoSkins';

/** El tamaño de la letra para que el nombre quepa entero */
export const nameSize = (name: string) => (name.length > 13 ? 6 : name.length > 10 ? 7 : name.length > 8 ? 8.2 : 9.2);

/** El nombre, encogido lo justo si aún así se sale: nunca con puntos suspensivos */
export function Name({ name, color, light }: { name: string; color: string; /** Tinta oscura: sombra clara */ light?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const fit = () => {
      const el = ref.current;
      if (!el) return;
      el.style.fontSize = `${nameSize(name)}px`;
      const over = el.scrollWidth / el.clientWidth;
      if (over > 1) el.style.fontSize = `${(nameSize(name) / over) * 0.97}px`;
    };
    fit();
    // Hasta que llega la letra de la app, el ancho es otro
    void document.fonts?.ready.then(fit);
  }, [name]);
  return (
    <span ref={ref} className="card-font block overflow-hidden whitespace-nowrap px-0.5 font-semibold uppercase leading-[12.5px] tracking-[0.02em]" style={{ color, fontSize: nameSize(name), textShadow: light ? '0 0.5px 0 rgb(255 255 255 / 0.6)' : '0 1px 2px rgb(0 0 0 / 0.7)' }}>
      {name}
    </span>
  );
}

/** Los puestos de un jugador: el suyo delante y los otros que también juega */
export function CardSpots({ player, center }: { player: GamePlayer; center?: boolean }) {
  const { natural, other } = positionsOf(player);
  return (
    <span className={`mt-2 flex flex-wrap gap-1 ${center ? 'justify-center' : ''}`}>
      {[...natural, ...other].map((spot) => (
        <b key={spot} className={`display rounded px-1.5 text-[13px] leading-5 ${natural.includes(spot) ? 'bg-volt text-night' : 'bg-white/10 text-ink'}`}>{t(SPOT_LABEL[spot])}</b>
      ))}
    </span>
  );
}

/** La silueta de la carta, para el reverso */
const BACK_SHAPE = 'polygon(50% 1%, 66% 4%, 75% 3%, 83% 7%, 100% 8%, 100% 78%, 86% 88%, 66% 93%, 50% 100%, 34% 93%, 14% 88%, 0 78%, 0 8%, 17% 7%, 25% 3%, 34% 4%)';

/** El reverso de una carta sin abrir. */
export function CardBack() {
  return (
    <div
      className="relative grid w-full place-items-center overflow-hidden"
      style={{ aspectRatio: '64 / 92', background: 'linear-gradient(160deg, #2b4274, #0b1020 55%, #26406e)', clipPath: BACK_SHAPE }}
    >
      <span aria-hidden className="absolute inset-0 opacity-30" style={{ backgroundImage: 'repeating-linear-gradient(45deg, #ffffff22 0 5px, transparent 5px 11px)' }} />
      <img src="./icon.svg" alt="" className="relative w-[55%] rounded-lg opacity-90" />
      <span aria-hidden className="shine absolute inset-0" />
    </div>
  );
}

/** Dónde va la cara: grande, como en el FIFA, con los hombros hasta el nombre y el centro de la cabeza donde la aureola del fondo */
const FACE = { x: 12.5, y: 3.5, size: 53 };

/** El color de la luz de una carta, como el destello de los sobres del EA FC: bronce, plata, oro, ídolo, leyenda… */
export function cardFlare(player: GamePlayer, rating: number) {
  const metal = isTopCard(player) ? 'legend' : player.idol ? 'idol' : player.promo ? PROMO_SKINS[player.promo].metal : levelOf(rating);
  return metal === 'silver' ? '#dfe8f7' : metal === 'bronze' ? '#d0874a' : metal === 'gold' ? '#f2b630' : metal === 'legend' ? LOOKS.legend.shine : LOOKS[metal].rim[1];
}

export function DraftCard({ player, rating, showcase }: { player: GamePlayer; rating: number; /** En grande y sola: con la luz viva */ showcase?: boolean }) {
  const positions = positionsOf(player);
  const others = sideSpots(positions);
  const legend = isTopCard(player);
  const idol = !!player.idol;
  const metal = legend ? 'legend' : idol ? 'idol' : player.promo ? PROMO_SKINS[player.promo].metal : levelOf(rating);
  const league = COMPETITIONS.some((c) => c.code === groupOf(player));
  const look = LOOKS[metal];
  const art = useArt();
  const name = cardName(player.name);
  const nation = player.nation ? countryEs(player.nation) : undefined;
  const stats = statsOf(player, positions.main, rating);
  const line = { background: `linear-gradient(90deg, transparent, ${look.rim[2]}, transparent)` };
  return (
    <CardShell metal={metal} showcase={showcase} special={(metal === 'gold' && rating >= 86) || idol || legend || !!player.promo}>
      {/* La cara, fundida por abajo bajo el nombre. Ningún dato va encima: a su izquierda la media y, por debajo de la barbilla, el resto */}
      <span className="absolute block [mask-image:linear-gradient(to_bottom,black_76%,transparent_96%)]" style={{ left: FACE.x, top: FACE.y, width: FACE.size, height: FACE.size }}>
        {/* Algunas fotos antiguas acaban en un corte recto: los lados se funden */}
        <span className={`relative block ${legend || idol ? '[mask-image:linear-gradient(to_right,transparent,black_14%,black_86%,transparent)]' : ''}`}>
          <PlayerPortrait player={art(player)} size={FACE.size} bare studio />
          {/* Leyendas e ídolos, como los Iconos: la camiseta en negro, sin equipo. La misma foto, ennegrecida solo de los hombros para abajo */}
          {(legend || idol) && (
            <span className="absolute inset-0 block [filter:grayscale(1)_brightness(0.16)_contrast(1.3)] [mask-image:linear-gradient(to_bottom,transparent_60%,black_68%)]">
              <PlayerPortrait player={art(player)} size={FACE.size} bare studio quiet />
            </span>
          )}
        </span>
      </span>

      <span className="absolute flex w-[20px] flex-col items-center leading-none" style={{ left: 6.2, top: 12.6, color: look.ink, textShadow: look.dark ? '0 0.5px 0 rgb(255 255 255 / 0.7)' : '0 1px 2px rgb(0 0 0 / 0.65)' }}>
        <b className="card-font text-[19px] leading-[0.95] tracking-[-0.03em]">{rating}</b>
        <span aria-hidden className="my-[2px] h-px w-[12px]" style={{ background: look.rim[2] }} />
        <b className="card-font text-[8px] font-semibold uppercase leading-none tracking-wide">{t(SPOT_LABEL[positions.main])}</b>
      </span>

      {/* Los otros puestos que juega, en columna abajo a la derecha, justo encima del nombre, para no tapar la cara: en cualquiera de ellos va en verde */}
      {others.length > 0 && (
        <span className="absolute z-10 flex flex-col gap-[1.5px]" style={{ right: 1.8, bottom: 41.5 }}>
          {others.map((spot) => (
            <b key={spot} className="card-font block min-w-[13px] rounded-[2.5px] border font-bold bg-[#04060a]/85 px-px text-center text-[7px] uppercase leading-[8.5px] text-white" style={{ borderColor: look.rim[2] }}>{t(SPOT_LABEL[spot])}</b>
          ))}
        </span>
      )}

      {/* El nombre, entre dos filetes */}
      <span className="absolute inset-x-[6px] block text-center" style={{ top: 51.5 }}>
        <span aria-hidden className="mx-auto block h-px w-[46px]" style={line} />
        <Name name={name} color={look.ink} light={look.dark} />
        <span aria-hidden className="mx-auto block h-px w-[46px]" style={line} />
      </span>

      {/* Las seis estadísticas. En SVG, que no tiene tamaño mínimo de letra */}
      <svg className="absolute" style={{ left: 6.5, top: 67.4, width: 51, height: 9 }} viewBox="0 0 51 9" role="img" aria-label={stats.labels.map((l, i) => `${t(l)} ${stats.values[i]}`).join(', ')}>
        {/* Como en el EA FC: la sigla fina encima, el número grueso debajo y finas rayas entre columnas */}
        {stats.values.slice(1).map((_, i) => <path key={i} d={`M${8.5 * (i + 1)} 1.2V8.2`} stroke={look.rim[2]} strokeWidth={0.15} opacity={0.35} />)}
        {stats.values.map((value, i) => (
          <g key={i} fill={look.ink} textAnchor="middle" style={{ fontFamily: 'var(--font-card)' }}>
            <text x={4.25 + i * 8.5} y={3} fontSize={2.4} fontWeight={500} opacity={0.72} letterSpacing={0.18}>{t(stats.labels[i])}</text>
            <text x={4.25 + i * 8.5} y={8.3} fontSize={5.4} fontWeight={600} letterSpacing={-0.1} style={{ paintOrder: 'stroke' }} stroke={look.dark ? 'rgb(255 255 255 / 0.35)' : 'rgb(0 0 0 / 0.3)'} strokeWidth={0.3}>{value}</text>
          </g>
        ))}
      </svg>

      {/* País, liga y club, pequeños y juntos en el centro: lejos de los lados del pico, que se estrecha. Leyendas e ídolos, el país y su escudo propio */}
      <span aria-hidden className="absolute flex items-center justify-center gap-[1.6px]" style={{ left: 20, right: 20, top: 77, height: 6.5 }}>
        {nation && <Flag nation={nation} size={8} />}
        {legend || idol ? (
          <PlayerCrest player={player} size={8.2} />
        ) : (
          <>
            {league && <LeagueLogo competition={competitionByCode(groupOf(player))} size={6.2} />}
            <PlayerCrest player={player} size={6.8} />
          </>
        )}
      </span>
    </CardShell>
  );
}
