/*
 * Las medias del draft. Los jugadores conocidos llevan una puesta a mano, aproximada a la de los
 * juegos de fútbol; los demás se calculan comparándolos con los de su liga y su puesto (lo que
 * juegan, lo que marcan o lo que valen), con un empujón para los de clubes grandes.
 */
import { promoActive, promoRating, type Promo } from '../data/promo';
import { fame, groupOf, isTopCard, type GamePlayer } from '../data/pools';
import { normalize, shuffle, type Rng } from '../lib/core';
import { personId } from './promo';

/** «media Nombre, Nombre»; «Nombre|MED» cuando dos se llaman igual y juegan en puestos distintos */
const STARS = `
91 Kylian Mbappé, Lamine Yamal, Mohamed Salah
90 Rodri|MED, Erling Haaland, Jude Bellingham, Ousmane Dembélé, Virgil van Dijk
89 Vinícius Júnior, Raphinha, Pedri, Harry Kane, Achraf Hakimi, Vitinha|MED, Gianluigi Donnarumma, Alisson, Alisson Becker, Thibaut Courtois, Joshua Kimmich, Florian Wirtz
88 Bukayo Saka, Jamal Musiala, Lautaro Martínez, Federico Valverde, Jan Oblak, Gabriel Magalhães, Khvicha Kvaratskhelia, Alexander Isak, Robert Lewandowski, Martin Ødegaard, Michael Olise
87 William Saliba, Declan Rice, Julián Álvarez, Nuno Mendes, João Neves, Rúben Dias, Alessandro Bastoni, Cole Palmer, Mike Maignan, Yann Sommer, Marquinhos|DEF, Frenkie de Jong, Antonio Rüdiger, Trent Alexander-Arnold, Kevin De Bruyne, Bruno Fernandes, Nicolò Barella, Victor Osimhen, Gregor Kobel, David Raya
86 Phil Foden, Rodrygo, Luis Díaz, Alexis Mac Allister, Désiré Doué, Fabián Ruiz, Bradley Barcola, Dani Olmo, Jules Koundé, Pau Cubarsí, Marc-André ter Stegen, Joško Gvardiol, Ibrahima Konaté, Hakan Çalhanoğlu, Emiliano Martínez, Manuel Neuer, Marcus Thuram, Ryan Gravenberch, Bernardo Silva, Alphonso Davies, Jonathan Tah, Viktor Gyökeres, Omar Marmoush, Serhou Guirassy, Scott McTominay, Dayot Upamecano, Moisés Caicedo, Alejandro Grimaldo
85 Rafael Leão, Aurélien Tchouaméni, Joan García, Unai Simón, Nico Williams, Martín Zubimendi, Nico Schlotterbeck, Antoine Griezmann, Paulo Dybala, Bruno Guimarães, Son Heung-min, Heung-Min Son, Federico Dimarco, Mile Svilar, Ederson|POR, Diogo Costa, Gleison Bremer, Bremer, Dominik Szoboszlai, Willian Pacho, Luka Modrić, Cristiano Ronaldo, Mikel Oyarzabal
84 Theo Hernández, Arda Güler, Ronald Araújo, Álex Baena, Enzo Fernández, Granit Xhaka, Christian Pulisic, Ademola Lookman, Sandro Tonali, Ollie Watkins, Bryan Mbeumo, Jordan Pickford, Lucas Chevalier, Marc Cucurella, Cristian Romero, Micky van de Ven, Íñigo Martínez, Éder Militão, Isco, Denzel Dumfries, David de Gea, Tijjani Reijnders, Yassine Bounou, Sergej Milinković-Savić, Neymar
83 Eduardo Camavinga, Kai Havertz, Mikel Merino, Matheus Cunha, Jeremie Frimpong, Kenan Yildiz, Nico Paz, Reece James, Guglielmo Vicario, James Maddison, Dejan Kulusevski, Andrew Robertson, Andy Robertson, Hugo Ekitike, Jérémy Doku, John Stones, Gabriel Martinelli, Jurriën Timber, Eberechi Eze, Anthony Gordon, Youri Tielemans, Marc Guéhi, Jarrod Bowen, Xavi Simons, Pedro Porro, Alejandro Balde, Fermín López, Dani Carvajal, Marcos Llorente, Oihan Sancet, Dani Vivian, Álex Remiro, Frank Anguissa, Alex Meret, Stanislav Lobotka, Adrien Rabiot, Marco Carnesecchi, Kim Min-jae, Min-Jae Kim, Mason Greenwood, Karim Benzema, N'Golo Kanté, Rúben Neves, João Cancelo, Aymeric Laporte, Kingsley Coman, Leroy Sané, Amir Rrahmani
82 Savinho, Nathan Aké, Mateo Kovačić, Matthijs de Ligt, Lisandro Martínez, Leandro Trossard, Ben White, Nick Pope, Sven Botman, Antoine Semenyo, Ezri Konsa, Morgan Gibbs-White, Murillo, Nikola Milenković, Dean Henderson, Elliot Anderson, Pedro Neto, João Pedro, Gavi, Ferran Torres, Marcus Rashford, Wojciech Szczęsny, Dean Huijsen, Álvaro Carreras, Pablo Barrios, Robin Le Normand, Dávid Hancko, Alexander Sørloth, Iñaki Williams, Antony, Takefusa Kubo, Yan Diomande, Benjamin Pavard, Romelu Lukaku, Giovanni Di Lorenzo, Michele Di Gregorio, Éderson|MED, Manu Koné, Evan Ndicka, Moise Kean, Riccardo Orsolini, Serge Gnabry, Julian Brandt, Exequiel Palacios, Edmond Tapsoba, Patrik Schick, David Raum, Angelo Stiller, Oliver Baumann, Pierre-Emile Højbjerg, Francisco Trincão, Sadio Mané, Riyad Mahrez, Ivan Toney, Édouard Mendy, Marcelo Brozović, İlkay Gündoğan, Marco Asensio, Milan Škriniar, Dušan Vlahović
81 Jack Grealish, Amad Diallo, Riccardo Calafiori, Kaoru Mitoma, Morgan Rogers, Pau Torres, Joelinton, Lucas Paquetá, Mohammed Kudus, Bernd Leno, Jarrad Branthwaite, Iliman Ndiaye, Benjamin Šeško, Casemiro, Eric García, Ferland Mendy, Brahim Díaz, Conor Gallagher, Koke, Giuliano Simeone, Giovani Lo Celso, Gerard Moreno, Ante Budimir, David Soria, Jonathan David, Francesco Acerbi, Henrikh Mkhitaryan, Piotr Zieliński, Matteo Politano, Fikayo Tomori, Manuel Locatelli, Andrea Cambiaso, Charles De Ketelaere, Gianluca Mancini, Mattia Zaccagni, Ivan Provedel, Aleksandar Pavlović, Konrad Laimer, Waldemar Anton, Willi Orbán, Péter Gulácsi, Castello Lukeba, Deniz Undav, Alexander Nübel, Jonathan Burkardt, Andrej Kramarić, Nadiem Amiri, Warren Zaïre-Emery, Illia Zabarnyi, Leonardo Balerdi, Corentin Tolisso, Brice Samba, João Félix, Moussa Diaby, Mateo Retegui, Kalidou Koulibaly, Mauro Icardi, Talisca, Lucas Torreira, Orkun Kökçü
80 Matheus Nunes, Noni Madueke, Chris Wood, James Tarkowski, Yoane Wissa, Caoimhin Kelleher, Bart Verbruggen, Carlos Baleba, Dominic Solanke, Destiny Udogie, Estêvão, Malo Gusto, Wesley Fofana, Levi Colwill, Trevoh Chalobah, Diogo Dalot, André Onana, Marc Casadó, Andreas Christensen, Andriy Lunin, Johnny Cardoso, Nahuel Molina, Thiago Almada, Yuri Berchiche, Álex Berenguer, Pablo Fornals, Álvaro Valles, Brais Méndez, Ayoze Pérez, Nicolas Pépé, Luiz Júnior, Juan Foyth, Dani Parejo, Iago Aspas, Sergio Canales, Lee Kang-In, Gabriel Jesus, Khéphren Thuram, Francisco Conceição, Teun Koopmeiners, Matías Soulé, Donyell Malen, Isak Hien, Karim Adeyemi, Felix Nmecha, Marcel Sabitzer, Mark Flekken, Malik Tillman, Xaver Schlager, Christoph Baumgartner, Maximilian Mittelstädt, Vincenzo Grifo, Matthias Ginter, Frederik Rønnow, Amine Gouiri, Gerónimo Rulli, Denis Zakaria, Maghnes Akliouche, Gonçalo Ramos, Florian Thauvin, Darwin Núñez, Steven Bergwijn, Fabinho, Predrag Rajković, Malcom, Franck Kessié, Roger Ibañez, Galeno, Yannick Carrasco, Fred, Kerem Aktürkoğlu, Davinson Sánchez, Ugurcan Çakir, Gabriel Sara, Wilfred Ndidi, Rafa Silva, Youssef En-Nesyri
79 Conor Bradley, Leny Yoro, Kobbie Mainoo, Richarlison, Robert Sánchez, Harry Maguire, Luke Shaw, Robin Roefs, David Alaba, Clément Lenglet, Aitor Paredes, Mikel Jauregizar, Sofyan Amrabat, Natan, Alberto Moleiro, Santi Comesaña, Georges Mikautadze, Loïc Badé, Borja Iglesias, Mauro Arambarri, Augusto Batalla, Isi Palazón, Florian Lejeune, Javi Puado, Javier Puado, Rasmus Højlund, Santiago Giménez, Strahinja Pavlović, Giorgio Scalvini, Lorenzo Pellegrini, Josip Stanišić, Nicolas Jackson, Julian Ryerson, Maximilian Beier, Antonio Nusa, Ritsu Doan, Robin Zentner, Lucas Beraldo, Nicolás Tagliafico, Jonathan Clauss, Aleksandr Golovin, Enzo Millot, Merih Demiral, Nacho Fernández, Alexandre Lacazette, Salem Al-Dawsari, Edson Álvarez, Jhon Durán, Nélson Semedo, Wilfried Singo, Baris Alper Yilmaz, Vedat Muriqi
`;

/** Ninguna leyenda baja de aquí */
export const LEGEND_MIN = 95;
/** Ni la más grande pasa de aquí */
export const LEGEND_MAX = 99;
/** Las más grandes, por encima del mínimo */
const ICONS: Record<string, number> = {
  pele: 99, maradona: 99, messi: 99, cristiano: 99,
  cruyff: 98, zidane: 98, ronaldo: 98, beckenbauer: 98, distefano: 98, puskas: 98, eusebio: 98,
  maldini: 97, ronaldinho: 97, vanbasten: 97, platini: 97, garrincha: 97, yashin: 97, gerdmuller: 97, baresi: 97, matthaus: 97,
  zico: 97, romario: 97, henry: 97, iniesta: 97, xavi: 97, charlton: 97, buffon: 97, casillas: 97, gullit: 97,
  kaka: 96, rivaldo: 96, figo: 96, raul: 96, ramos: 96, robertocarlos: 96, cafu: 96, lahm: 96, pirlo: 96, totti: 96, kahn: 96,
  nedved: 96, batistuta: 96, rummenigge: 96, moore: 96, socrates: 96, cannavaro: 96, zlatan: 96, baggio: 96, bergkamp: 96,
  shevchenko: 96, thuram: 96, puyol: 96, gerrard: 96, lampard: 96, rijkaard: 96, delpiero: 96, vandersar: 96, schmeichel: 96,
  dalglish: 96, laudrup: 96, zoff: 96, kopa: 96, gento: 96, stoichkov: 96, weah: 96, cantona: 96, etoo: 96, drogba: 96,
  vieira: 96, nesta: 96, desailly: 96, hierro: 96, zanetti: 96, klose: 96, scholes: 96, rooney: 96, keane: 96, seedorf: 96,
  busquets: 96, alves: 96,
};

/** Media de una leyenda por su identificador (sin «leg:») */
export const iconRating = (id: string) => ICONS[id] ?? LEGEND_MIN;

/** La i turca sin punto no tiene tilde que quitar */
const plain = (name: string) => normalize(name.replace(/ı/g, 'i'));

const KNOWN = new Map<string, number>();
for (const line of STARS.trim().split('\n')) {
  const rating = Number(line.slice(0, 2));
  for (const entry of line.slice(3).split(', ')) {
    const [name, position] = entry.split('|');
    KNOWN.set(position ? `${plain(name)}|${position}` : plain(name), rating);
  }
}

/** La media puesta a mano, si el jugador está en la lista. */
export const knownRating = (name: string, position: string) => KNOWN.get(`${plain(name)}|${position}`) ?? KNOWN.get(plain(name));

/** De dónde parte cada liga */
const BASE: Record<string, number> = { 'eng.1': 65, 'esp.1': 64, 'ita.1': 63, 'ger.1': 63, 'fra.1': 62, 'tur.1': 60, 'ksa.1': 59 };
/** Lo que suma jugar en un club grande */
const CLUBS: [number, string[]][] = [
  [6, ['real madrid', 'barcelona', 'man city', 'arsenal', 'liverpool', 'psg', 'bayern munich']],
  [4, ['atletico', 'atletico madrid', 'chelsea', 'man utd', 'internazionale', 'napoli', 'dortmund']],
  [2, ['athletic', 'athletic club', 'villarreal', 'betis', 'real betis', 'real sociedad', 'spurs', 'newcastle', 'aston villa', 'ac milan', 'juventus', 'as roma', 'atalanta', 'leverkusen', 'rb leipzig', 'marseille', 'as monaco', 'galatasaray', 'fenerbahce', 'al hilal', 'al nassr', 'al ahli', 'al ittihad']],
];
export const clubBonus = (club: string) => CLUBS.find(([, names]) => names.includes(normalize(club)))?.[0] ?? 0;

/** Nadie fuera de la lista pasa de aquí */
export const UNKNOWN_MAX = 83;

/** La media de uno que no está en la lista: `p` va de 0 (el que menos de su liga y puesto) a 1. */
export const computedRating = (p: number, group: string, club: string) =>
  Math.min(UNKNOWN_MAX, Math.round((BASE[group] ?? 62) + 9 * p + 3 * p ** 6 + clubBonus(club)));

/** La media de todos, de una vez: hace falta compararlos entre sí. */
export function ratingsFor(players: GamePlayer[], clubName: (team: string) => string): Map<string, number> {
  const out = new Map<string, number>();
  const groups = new Map<string, GamePlayer[]>();
  for (const p of players) {
    if (p.promoOvr) {
      out.set(p.id, p.promoOvr);
      continue;
    }
    if (isTopCard(p)) {
      out.set(p.id, iconRating(p.id.slice(4)));
      continue;
    }
    if (p.idol) {
      out.set(p.id, p.idol);
      continue;
    }
    // Las de Navidad salen de la media del jugador, al final
    if (p.promo) continue;
    const key = `${groupOf(p)}|${p.position}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  for (const list of groups.values()) {
    const most = Math.max(1, ...list.map((p) => p.played));
    // Porteros y defensas se miden por lo que juegan; los demás, también por lo que marcan. Con valor de mercado, cuenta además
    const output = (p: GamePlayer) => (p.position === 'POR' || p.position === 'DEF' ? p.played : p.goals * 3 + p.played);
    const place = (value: (p: GamePlayer) => number) => {
      const sorted = list.map(value).sort((a, b) => a - b);
      return (p: GamePlayer) => (sorted.length > 1 ? sorted.indexOf(value(p)) / (sorted.length - 1) : 0.5);
    };
    const played = place(output);
    const worth = list.some((p) => p.value > 0) ? place(fame) : undefined;
    for (const p of list) {
      const share = worth ? (worth(p) + played(p) + p.played / most) / 3 : (played(p) + p.played / most) / 2;
      out.set(p.id, knownRating(p.name, p.position) ?? computedRating(share, groupOf(p), clubName(p.team)));
    }
  }
  for (const p of players) {
    const base = p.promo === 'xmas' ? out.get(personId(p.id)) : undefined;
    if (base) out.set(p.id, promoRating(base));
  }
  return out;
}

/** Las partículas que forman parte del apellido */
const PARTICLES = new Set(['de', 'del', 'di', 'da', 'dos', 'das', 'van', 'von', 'der', 'den', 'ter', 'le', 'la', 'el', 'al', 'mac', 'san']);

/** El nombre que va en la carta: el apellido con sus partículas; los «Júnior», por el nombre. */
/** Los que se conocen por otro nombre, o cuyo apellido no cabe en la carta */
const CARD_NAMES: Record<string, string> = {
  'trent alexander-arnold': 'Trent', 'khvicha kvaratskhelia': 'Kvara', 'cristiano ronaldo': 'Ronaldo',
  'ronaldo nazario': 'R. Nazário', 'roberto carlos': 'R. Carlos', 'raul gonzalez': 'Raúl', 'xavi hernandez': 'Xavi',
  'son heung-min': 'Son', 'heung-min son': 'Son', 'kim min-jae': 'Kim', 'min-jae kim': 'Kim', 'lee kang-in': 'Kang-In',
  'gabriel magalhaes': 'Gabriel', 'pierre-emerick aubameyang': 'Aubameyang', 'park ji-sung': 'Park Ji-sung',
  'abedi pele': 'Abedi Pelé', 'joaquin sanchez': 'Joaquín', 'juninho pernambucano': 'Juninho',
};
const SHORT = new Map(Object.entries(CARD_NAMES).map(([name, short]) => [plain(name), short]));
/** Cuántas letras entran en la carta sin encoger demasiado */
const CARD_LETTERS = 12;

export function cardName(name: string): string {
  const known = SHORT.get(plain(name.trim()));
  if (known) return known;
  const short = surname(name);
  // Un apellido compuesto que no cabe se queda en su primera parte
  return short.length > CARD_LETTERS && short.includes('-') ? short.split('-')[0] : short;
}

function surname(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return words[0] ?? '';
  if (/^(jr\.?|j[uú]nior)$/i.test(words.at(-1)!)) return `${words[0]} Jr`;
  let from = words.length - 1;
  while (from > 0 && PARTICLES.has(words[from - 1].toLowerCase())) from--;
  return words.slice(from).join(' ');
}

/* ---------------------------------------------------------------- Sobres */

/** Con qué probabilidad sale cada tramo: [media mínima, peso] de mayor a menor */
export type Odds = [number, number][];
export const PACK_ODDS: Odds = [[86, 0.1], [80, 0.28], [74, 0.37], [0, 0.25]];
/** El sobre del capitán: solo figuras */
export const CAPTAIN_MIN = 85;

export const CAPTAIN_ODDS: Odds = [[88, 0.45], [CAPTAIN_MIN, 0.55]];

/**
 * El Once del Año es de 95 para arriba: fuera de su sobre, solo una de cada diez veces que toca
 * carta de promo puede ser de él.
 */
export const ONCE_CHANCE = 0.1;

/** Mientras dura la promo, la probabilidad de que una carta de un sobre sea de Navidad */
export const PROMO_CHANCE = 0.2;

/**
 * Un sobre: una carta por puesto pedido, de un tramo sorteado, sin repetir y sin cartas especiales;
 * con `legend` de probabilidad, una se cambia por una leyenda, con `idol`, otra por un ídolo, y con
 * `promo`, otra por una de las promos de lista fija. La de Navidad entra sola mientras dura.
 * Nadie sale dos veces, ni con cartas distintas.
 */
export function drawPack<T extends { id: string; position: string; idol?: number; promo?: Promo }>(
  pool: T[], rating: (p: T) => number, roles: string[], used: Set<string>, odds: Odds = PACK_ODDS, legend = 0, rng: Rng = Math.random,
  match: (p: T, role: string) => boolean = (p, role) => p.position === role,
  idol = 0, promo = 0,
): T[] {
  // Un jugador y sus cartas de promo son el mismo: nunca salen dos
  const taken = new Set([...used].map(personId));
  const kindOf = (p: T) => (isTopCard(p) ? 'legend' : p.idol ? 'idol' : p.promo ? 'promo' : 'normal');
  const free = (role: string, kind: ReturnType<typeof kindOf>) => pool.filter((p) => !taken.has(personId(p.id)) && kindOf(p) === kind && match(p, role));
  const cards: T[] = [];
  /** Lo que se pidió para cada carta que ha salido */
  const wanted: string[] = [];
  for (const role of roles) {
    const options = free(role, 'normal');
    if (!options.length) continue;
    let roll = rng() * odds.reduce((a, [, w]) => a + w, 0);
    const found = odds.findIndex(([, w]) => (roll -= w) < 0);
    const at = found < 0 ? odds.length - 1 : found;
    const within = options.filter((p) => rating(p) >= odds[at][0] && (at === 0 || rating(p) < odds[at - 1][0]));
    // Si en ese tramo no queda nadie, el mejor puñado de lo que haya
    const card = shuffle(within.length ? within : [...options].sort((a, b) => rating(b) - rating(a)).slice(0, 15), rng)[0];
    taken.add(personId(card.id));
    cards.push(card);
    wanted.push(role);
  }
  if (cards.length && rng() < legend) {
    const at = Math.floor(rng() * cards.length);
    const icon = shuffle(free(wanted[at], 'legend'), rng)[0];
    if (icon) {
      taken.add(personId(icon.id));
      cards[at] = icon;
    }
  }
  // De ídolos y de promo no hay en todos los puestos: se prueba hueco por hueco, sin pisar otra especial
  const slip = (kind: 'idol' | 'promo', chance: number) => {
    if (!chance || !cards.length || rng() >= chance) return;
    // En su propio sobre no hay otra promo; mezclado con las demás, el Once se hace de rogar
    const listed = (p: T) => !!p.promo && p.promo !== 'xmas';
    const once = kind === 'promo' && pool.some((p) => listed(p) && p.promo !== 'once') ? rng() < ONCE_CHANCE : undefined;
    for (const at of shuffle(cards.map((_, i) => i), rng)) {
      if (kindOf(cards[at]) !== 'normal') continue;
      const all = free(wanted[at], kind).filter((p) => kind !== 'promo' || listed(p));
      const elite = all.filter((p) => p.promo === 'once');
      // Si le toca al Once pero en ese hueco no hay nadie de él, sale otra promo
      const from = once === undefined ? all : once && elite.length ? elite : all.filter((p) => p.promo !== 'once');
      const found = shuffle(from, rng)[0];
      if (found) {
        taken.add(personId(found.id));
        cards[at] = found;
        break;
      }
    }
  };
  slip('idol', idol);
  slip('promo', promo);
  // Sin cartas de Navidad no se sortea: así no cambia nada en los demás sorteos
  if (promoActive() && cards.length && pool.some((p) => p.promo === 'xmas') && rng() < PROMO_CHANCE) {
    for (const at of shuffle(cards.map((_, i) => i), rng)) {
      if (kindOf(cards[at]) !== 'normal') continue;
      const found = shuffle(free(wanted[at], 'promo').filter((p) => p.promo === 'xmas'), rng)[0];
      if (found) {
        taken.add(personId(found.id));
        cards[at] = found;
        break;
      }
    }
  }
  return cards;
}
