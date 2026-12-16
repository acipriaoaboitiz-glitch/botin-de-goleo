/*
 * Los puestos del draft, como en el juego: cada jugador tiene el suyo (el que sale en la carta)
 * y a veces alguno más, que la carta enseña al costado. En cualquiera de los suyos va en verde; en otro
 * de su línea, en naranja; fuera de su línea, en rojo. El portero solo es portero.
 * Los datos salen de `npm run posiciones`; las leyendas van puestas a mano.
 */
import data from '../data/positions.json';
import { LINE_OF, type Role, type Spot } from '../data/formations';
import { isLegend } from '../data/pools';
import { personId } from './promo';

/** El puesto de quien no se sabe más que la línea */
const PLAIN: Record<Role, Spot> = { POR: 'POR', DEF: 'DFC', MED: 'MC', DEL: 'DC' };

export interface Positions {
  /** El de la carta */
  main: Spot;
  /** Con los que sale en los sobres de un puesto: casi siempre solo el principal; los dos lados si no se distingue */
  natural: Spot[];
  /** Otros que también juega */
  other: Spot[];
}

const LEGENDS: Record<string, string> = {
  cristiano: 'DC,EI', messi: 'ED,DC,MCO', zidane: 'MCO,MC', ronaldinho: 'EI,MCO', ronaldo: 'DC', pele: 'DC,MCO',
  maradona: 'MCO,DC', cruyff: 'DC,MCO,EI', henry: 'DC,EI', iniesta: 'MC,MCO,EI', xavi: 'MC,MCO', ramos: 'DFC,LD',
  maldini: 'DFC,LI', robertocarlos: 'LI', beckham: 'MD,MC', kaka: 'MCO,MC', casillas: 'POR', buffon: 'POR', zlatan: 'DC',
  drogba: 'DC', robben: 'ED,MD', ozil: 'MCO,MC', baggio: 'MCO,DC', matthaus: 'MC,DFC,MCD', rivaldo: 'MCO,EI', figo: 'MD,ED', raul: 'DC,MCO', puyol: 'DFC,LD', pique: 'DFC',
  pirlo: 'MC,MCD', totti: 'MCO,DC', delpiero: 'DC,MCO', seedorf: 'MC,MCO', cafu: 'LD,MD', etoo: 'DC,EI', rooney: 'DC,MCO',
  gerrard: 'MC,MCO', lampard: 'MC,MCO', rijkaard: 'MCD,DFC,MC', vieira: 'MCD,MC', vanbasten: 'DC', gullit: 'MCO,DC', beckenbauer: 'DFC,MCD',
  distefano: 'DC,MCO', kahn: 'POR', torres: 'DC', villa: 'DC,EI', cantona: 'DC,MCO',
  bergkamp: 'DC,MCO', nesta: 'DFC', ribery: 'EI,MI', hazard: 'EI,MCO', aguero: 'DC', davidsilva: 'MCO,MD,MI',
  lahm: 'LD/LI,MCD', vandersar: 'POR', zanetti: 'LD,MCD,MC,LI', vannistelrooy: 'DC', bale: 'ED,EI', xabialonso: 'MCD,MC',
  schweinsteiger: 'MC,MCD,MD', marcelo: 'LI', vanpersie: 'DC', ferdinand: 'DFC', yayatoure: 'MC,MCD', klose: 'DC',
  owen: 'DC', essien: 'MCD,MC', vidic: 'DFC', ashleycole: 'LI', crespo: 'DC',
  cech: 'POR', hierro: 'DFC,MCD',
  // Las que faltaban, como en el FC
  thuram: 'DFC,LD', charlton: 'MCO,MC,DC', davids: 'MC,MCD', dalglish: 'DC,MCO', garrincha: 'ED,MD', gento: 'EI,MI',
  hagi: 'MCO,MC', keane: 'MC,MCD', koeman: 'DFC,MCD', kopa: 'MCO,DC', laudrup: 'MCO,MC', platini: 'MCO,MC',
  puskas: 'DC,MCO', ruicosta: 'MCO,MC', rummenigge: 'DC,ED', scholes: 'MC,MCO', socrates: 'MCO,MC', stoichkov: 'DC,EI',
  zico: 'MCO,MC', desailly: 'DFC,MCD', eusebio: 'DC', weah: 'DC,EI', baresi: 'DFC', moore: 'DFC',
};

/** Los ídolos retirados, también a mano */
const IDOLS: Record<string, string> = {
  godin: 'DFC', pires: 'MI,MD', guti: 'MCO,MC', joaquin: 'MD,ED', morientes: 'DC', ginola: 'MI,EI', kohler: 'DFC',
  abedipele: 'MCO,MI', vialli: 'DC', voller: 'DC', litmanen: 'MCO,DC', zola: 'DC,MCO', larsson: 'DC,EI',
  kluivert: 'DC', suker: 'DC', veron: 'MC,MCO', nedved: 'MI,MCO', batistuta: 'DC', riquelme: 'MCO,MC',
  busquets: 'MCD', sneijder: 'MCO,MC', alves: 'LD,MD', ballack: 'MC,MCO', terry: 'DFC', fabregas: 'MC,MCO',
  tevez: 'DC,MCO', trezeguet: 'DC', makelele: 'MCD', cazorla: 'MC,MCO', forlan: 'DC,MCO',
  okocha: 'MCO,MC', park: 'MI/MD,MC', aimar: 'MCO,MC', mandzukic: 'DC', alowairan: 'DC,MCO', dimaria: 'ED,EI,MCO',
  cambiasso: 'MCD,MC', deco: 'MCO,MC', gascoigne: 'MCO,MC', gattuso: 'MCD,MC', juninho: 'MC,MCO', ljungberg: 'MI,MC',
  mendieta: 'MC,MD', overmars: 'EI,MI', redondo: 'MCD,MC', senna: 'MCD,MC', valderrama: 'MCO,MC', valeron: 'MCO,MC',
  marquez: 'DFC,MCD', kanu: 'DC,MCO', saviola: 'DC,MCO', ayala: 'DFC',
};

/** Los que ninguna de las dos listas pone bien */
const FIXED: Record<string, string> = {
  '257390': 'EI,DC', // Luis Díaz
  '231388': 'DC,EI', // Mbappé: delantero centro que también juega de extremo izquierdo
  '238262': 'MCD,MC', // Declan Rice: mediocentro defensivo que también juega de MC
  '252107': 'EI,MI,DC', // Vinícius: extremo izquierdo que también juega de interior izquierdo y de delantero centro
  // Las secundarias del FC que los datos no traen
  '203669': 'MCO,MC', // Ødegaard
  '214596': 'MCD,MC', // Fabián Ruiz
  '199833': 'MCO,MC,ED', // Bernardo Silva
  '223532': 'LD,MC', // Alexander-Arnold
  '231692': 'LD,DFC', // Koundé
  '219022': 'MC,MCD', // Frenkie de Jong
  '323703': 'LI,MI', // Balde
  '228402': 'DFC,LD', // Militão
  '194748': 'LI,MI', // Dimarco
  '134947': 'MCO,MC', // De Bruyne
  '190161': 'MCD,LD,MC', // Kimmich
  '303821': 'MCO,EI,MC', // Musiala
  '140791': 'MC,MCD', // Koke
  '267804': 'ED,EI,DC', // Rodrygo
  '235818': 'MC,LD,MD', // Valverde
  '285150': 'MC,MCD,LI', // Camavinga
  '250465': 'MC,MCO', // Pedri
  '323702': 'MC,MCO', // Gavi
  '231050': 'EI,ED,DC', // Raphinha
  '354334': 'MCO,MC,EI', // Fermín
  '287266': 'MCD,MC', // Zubimendi
  '289877': 'MCD,MC,LD', // Caicedo
  '296395': 'MCO,ED,MC', // Palmer
  '257206': 'MC,MCO,ED', // Szoboszlai
  '328238': 'EI,DC', // Barcola
  '274632': 'MCD,MC', // Gravenberch
  '298008': 'MCO,ED', // Cherki
  '266696': 'MC,MCD', // Gallagher
  '229744': 'DC,ED', // Dembélé
  '240233': 'LD,MD', // Hakimi
  '288897': 'MC,MCD', // Vitinha
  '355061': 'MC,MCD', // João Neves
  '124091': 'MCO,MC', // Bruno Fernandes
  '303748': 'MCO,MC,EI', // Wirtz
  '249299': 'MC,MCD', // Mac Allister
  '258917': 'EI,DC', // Leão
  '204441': 'MC,MCO', // Barella
  '250787': 'MCO,MC,ED', // Foden
  '285450': 'MC,MCD,MCO', // Enzo Fernández
  '76762': 'MC,MCO', // Modrić
  '345581': 'MC,LD', // Zaïre-Emery
  '312146': 'EI,ED', // Nico Williams
  '277206': 'DC,MCO', // Julián Álvarez
  '217331': 'DC,EI', // Marcus Thuram
  '268782': 'EI,DC', // Anthony Gordon
  '176203': 'MC,MCD', // Rabiot
  '261328': 'MC,MCO', // Reijnders
  '166396': 'LI,MI', // Grimaldo
  '206474': 'LD,MC,MD', // Llorente
  '286831': 'ED,MCO', // Olise
  '281119': 'LD,MD,ED', // Frimpong
  '265919': 'MCD,DFC,MC', // Tchouaméni
  '310452': 'MCO,ED,MC', // Arda Güler
  '291281': 'MCO,MC', // Bellingham
};

/** El extremo y el interior de una misma banda: quien juega en uno juega también en el otro */
const FLANK_PAIR: Partial<Record<Spot, Spot>> = { EI: 'MI', MI: 'EI', ED: 'MD', MD: 'ED' };

/** Como en el FIFA: un EI lleva también MI de segunda posición (y al revés), y lo mismo en la derecha;
 *  y un mediocentro defensivo, MC */
export function sameFlank(found: Positions): Positions {
  const all = [...found.natural, ...found.other];
  const extra = all.flatMap((s) => {
    const pair = FLANK_PAIR[s];
    return pair && !all.includes(pair) ? [pair] : [];
  });
  if (found.natural.includes('MCD') && !all.includes('MC')) extra.push('MC');
  return extra.length ? { ...found, other: [...new Set([...found.other, ...extra])] } : found;
}

/** Cartas que juegan en un puesto distinto al de la de siempre: Mbappé, de extremo en el Once del Año */
const CARDS: Record<string, string> = {
  'onc:231388': 'EI,DC',
};

/** Un delantero no lleva en la carta un puesto de más atrás: ese queda como uno que también juega */
export function upFront(found: Positions, line: Role): Positions {
  if (line !== 'DEL' || LINE_OF[found.main] === 'DEL') return found;
  const all = [...found.natural, ...found.other];
  const front = all.find((s) => LINE_OF[s] === 'DEL') ?? 'DC';
  return { main: front, natural: [front], other: all.filter((s) => s !== front) };
}

/** «LD,MC» o «ED/EI,MCO» a puestos: el primero es el suyo, los demás los que también juega. */
export function parsePositions(text: string): Positions {
  const [first, ...rest] = text.split(',').map((group) => group.split('/') as Spot[]);
  return { main: first[0], natural: first, other: [...new Set(rest.flat())].filter((s) => !first.includes(s)) };
}

const cache = new Map<string, Positions>();

export function positionsOf(player: { id: string; position: Role }): Positions {
  let found = cache.get(player.id);
  if (!found) {
    const id = personId(player.id);
    const legend = isLegend(id);
    const past = id.startsWith('ido:');
    const text = CARDS[player.id] ?? (past ? IDOLS[id.slice(4)] : legend ? LEGENDS[id.slice(4)] : FIXED[id] ?? (data as Record<string, string>)[id]);
    found = parsePositions(text ?? PLAIN[player.position]);
    if (!legend && !past) found = upFront(found, player.position);
    found = sameFlank(found);
    cache.set(player.id, found);
  }
  return found;
}

/** Si vale para un sobre: de un puesto concreto (en verde) o de una línea entera */
export const answers = (positions: Positions, want: Spot | Role) =>
  want in LINE_OF ? positions.natural.includes(want as Spot) : LINE_OF[positions.main] === want;

export type Fit = 'green' | 'orange' | 'red';

/** La banda y su extremo se parecen aunque sean de líneas distintas */
const SAME_FLANK: Partial<Record<Spot, Spot>> = { MD: 'ED', ED: 'MD', MI: 'EI', EI: 'MI' };
/** Puestos de líneas distintas que se parecen: un central de mediocentro defensivo (o al revés) rinde a medias (el puesto, y quién vale para él) */
const NEAR: Partial<Record<Spot, Spot>> = { MCD: 'DFC', DFC: 'MCD' };

export function fitOf(positions: Positions, spot: Spot): Fit {
  if (positions.natural.includes(spot) || positions.other.includes(spot)) return 'green';
  if (spot === 'POR' || positions.main === 'POR') return 'red';
  const flank = SAME_FLANK[spot];
  const near = NEAR[spot];
  if (LINE_OF[spot] === LINE_OF[positions.main] || (flank && positions.natural.includes(flank)) || (near && positions.natural.includes(near))) return 'orange';
  return 'red';
}

/** Los puestos que van al costado de la carta: los que juega además del suyo, hasta tres */
export const sideSpots = ({ main, natural, other }: Positions): Spot[] => [...natural, ...other].filter((s) => s !== main).slice(0, 3);

export const FIT_COLOR: Record<Fit, string> = { green: '#00f58c', orange: '#f59e0b', red: '#ff2e4c' };
