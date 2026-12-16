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
    <span ref={ref} className="card-font block overflow-hidden whitespace-nowrap px-0.5 font-bold leading-[12.5px] tracking-[-0.01em]" style={{ color, fontSize: nameSize(name), textShadow: light ? '0 0.5px 0 rgb(255 255 255 / 0.6)' : '0 1px 2px rgb(0 0 0 / 0.7)' }}>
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
/** El hexágono de los otros puestos */
const HEX = 'polygon(20% 0, 80% 0, 100% 50%, 80% 100%, 20% 100%, 0 50%)';

/** El color de la luz de una carta, como el destello de los sobres del EA FC: bronce, plata, oro, ídolo, leyenda… */
export function cardFlare(player: GamePlayer, rating: number) {
  const metal = isTopCard(player) ? 'legend' : player.idol ? 'idol' : player.promo ? PROMO_SKINS[player.promo].metal : levelOf(rating);
  return metal === 'silver' ? '#dfe8f7' : metal === 'bronze' ? '#d0874a' : metal === 'gold' ? '#f2b630' : metal === 'legend' ? '#fff0c2' : LOOKS[metal].rim[1];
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
  return (
    <CardShell
      metal={metal}
      showcase={showcase}
      plate={false}
      special={(metal === 'gold' && rating >= 86) || idol || legend || !!player.promo}
      // Los otros puestos que juega: hexágonos del metal de la carta, asomando por el borde derecho para no tapar la cara
      outside={others.length > 0 && (
          <span className="absolute flex flex-col gap-[2px]" style={{ right: -4.6, top: 22 }}>
            {others.map((spot) => (
              <b key={spot} className="relative grid h-[11px] w-[17.5px] place-items-center" style={{ filter: 'drop-shadow(0 0.6px 0.8px rgb(0 0 0 / 0.55))' }}>
                {/* El canto, del metal de la carta, y dentro el hexágono claro con la letra oscura: se lee en cualquier carta */}
                <span aria-hidden className="absolute inset-0" style={{ clipPath: HEX, background: `linear-gradient(180deg, ${look.rim[1]}, ${look.rim[1]}cc)` }} />
                <span aria-hidden className="absolute inset-[0.8px]" style={{ clipPath: HEX, background: 'linear-gradient(180deg, #fffdf6, #efe3c4)' }} />
                <span className="card-font relative text-[6.2px] font-bold uppercase leading-none tracking-[-0.03em] text-[#1a1206]">{t(SPOT_LABEL[spot])}</span>
              </b>
            ))}
          </span>
      )}
    >
      {/* La cara, fundida por abajo bajo el nombre (leyendas e ídolos, como en el EA FC: sin difuminar, cortada en seco justo encima de la placa del nombre). Ningún dato va encima: a su izquierda la media y, por debajo de la barbilla, el resto */}
      <span className={`absolute block ${legend ? 'mix-blend-multiply ' : ''}${legend || idol ? '[clip-path:inset(0_0_9.2%_0)]' : '[mask-image:linear-gradient(to_bottom,black_76%,transparent_96%)]'}`} style={{ left: FACE.x, top: FACE.y, width: FACE.size, height: FACE.size }}>
        {/* Las leyendas, como los Iconos: la foto en blanco y negro; los ídolos, más actuales, en color */}
        <span className={`relative block ${legend ? '[filter:grayscale(1)_contrast(1.18)_brightness(1.13)]' : ''}`}>
          <PlayerPortrait player={art(player)} size={FACE.size} bare studio />
        </span>
      </span>

      {/* La media grande y, justo debajo, su puesto */}
      <span className="absolute flex w-[21px] flex-col items-center leading-none" style={{ left: 5.6, top: 11.6, color: look.ink, textShadow: look.dark ? '0 0.5px 0 rgb(255 255 255 / 0.7)' : '0 1px 2px rgb(0 0 0 / 0.65)' }}>
        <b className="card-font text-[19.5px] font-bold leading-[0.92] tracking-[-0.05em]">{rating}</b>
        <b className="card-font mt-[1px] text-[8.4px] font-semibold uppercase leading-none tracking-wide">{t(SPOT_LABEL[positions.main])}</b>
      </span>


      {/* El nombre, limpio, justo bajo la cara */}
      <span className="absolute inset-x-[6px] block text-center" style={{ top: 55 }}>
        <Name name={name} color={look.ink} light={look.dark} />
      </span>

      {/* Las seis estadísticas. En SVG, que no tiene tamaño mínimo de letra */}
      <svg className="absolute" style={{ left: 6.5, top: 67.4, width: 51, height: 9 }} viewBox="0 0 51 9" role="img" aria-label={stats.labels.map((l, i) => `${t(l)} ${stats.values[i]}`).join(', ')}>
        {/* La sigla encima y el número grueso debajo */}
        {stats.values.map((value, i) => (
          <g key={i} fill={look.ink} textAnchor="middle" style={{ fontFamily: 'var(--font-card)' }}>
            <text x={4.25 + i * 8.5} y={3.1} fontSize={3} fontWeight={500} opacity={0.85} letterSpacing={0.05}>{t(stats.labels[i])}</text>
            <text x={4.25 + i * 8.5} y={8.3} fontSize={5.2} fontWeight={700} letterSpacing={-0.15} style={{ paintOrder: 'stroke' }} stroke={look.dark ? 'rgb(255 255 255 / 0.35)' : 'rgb(0 0 0 / 0.3)'} strokeWidth={0.3}>{value}</text>
          </g>
        ))}
      </svg>

      {/* País, liga y club, pequeños y juntos en el centro: lejos de los lados del pico, que se estrecha. Leyendas e ídolos, el país y su escudo propio */}
      <span aria-hidden className="absolute flex items-center justify-center gap-[2.2px]" style={{ left: 16, right: 16, top: 77.2, height: 8 }}>
        {nation && <Flag nation={nation} size={9.5} />}
        {legend || idol ? (
          <PlayerCrest player={player} size={9} />
        ) : (
          <>
            {league && <LeagueLogo competition={competitionByCode(groupOf(player))} size={7.4} />}
            <PlayerCrest player={player} size={8} />
          </>
        )}
      </span>
    </CardShell>
  );
}
