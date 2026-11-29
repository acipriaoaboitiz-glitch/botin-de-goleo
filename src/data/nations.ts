import { normalize } from '../lib/core';
import type { Role } from './formations';
import { SQUADS } from './worldcups';

export interface NationPlayer {
  name: string;
  nation: string;
  role: Role;
}

/** País -> "Nombre:rol" (G portero, D defensa, M medio, F delantero). */
const EXTRA: Record<string, string> = {
  Argentina: 'Javier Zanetti:D, Juan Román Riquelme:M, Gabriel Batistuta:F, Sergio Agüero:F, Javier Mascherano:M, Alfredo Di Stéfano:F',
  Brasil: 'Alisson Becker:G, Marcelo:D, Thiago Silva:D, Kaká:M, Casemiro:M, Neymar:F, Vinícius Júnior:F, Zico:M, Romário:F',
  España: 'David de Gea:G, Jordi Alba:D, Fernando Hierro:D, Pedri:M, Rodri:M, Raúl González:F, Fernando Torres:F, Lamine Yamal:F',
  Francia: 'Michel Platini:M, Thierry Henry:F, Karim Benzema:F, Ousmane Dembélé:F, Patrick Vieira:M',
  Italia: 'Paolo Maldini:D, Franco Baresi:D, Gianluigi Donnarumma:G, Roberto Baggio:F, Alessandro Del Piero:F',
  Alemania: 'Oliver Kahn:G, Joshua Kimmich:M, Michael Ballack:M, Jamal Musiala:M, Lothar Matthäus:M',
  Inglaterra: 'David Beckham:M, Steven Gerrard:M, Frank Lampard:M, Wayne Rooney:F, Harry Kane:F, Jude Bellingham:M, Rio Ferdinand:D, John Terry:D, Peter Shilton:G',
  'Países Bajos': 'Edwin van der Sar:G, Virgil van Dijk:D, Ruud Gullit:M, Marco van Basten:F, Dennis Bergkamp:F, Arjen Robben:F, Frenkie de Jong:M, Clarence Seedorf:M',
  Portugal: 'Rui Patrício:G, Pepe:D, Rúben Dias:D, Luís Figo:M, Bruno Fernandes:M, Deco:M, Cristiano Ronaldo:F, Eusébio:F, Bernardo Silva:M',
  Uruguay: 'Enzo Francescoli:M, Federico Valverde:M, Ronald Araújo:D, Darwin Núñez:F',
  Croacia: 'Davor Šuker:F, Mateo Kovačić:M, Joško Gvardiol:D',
  Bélgica: 'Thibaut Courtois:G, Vincent Kompany:D, Jan Vertonghen:D, Kevin De Bruyne:M, Eden Hazard:F, Romelu Lukaku:F',
  Colombia: 'René Higuita:G, Carlos Valderrama:M, Radamel Falcao:F, Luis Díaz:F, Iván Córdoba:D',
  México: 'Guillermo Ochoa:G, Rafael Márquez:D, Andrés Guardado:M, Hugo Sánchez:F, Javier Hernández:F, Edson Álvarez:M',
  Chile: 'Claudio Bravo:G, Gary Medel:D, Arturo Vidal:M, Alexis Sánchez:F, Iván Zamorano:F, Marcelo Salas:F',
  'Estados Unidos': 'Tim Howard:G, Landon Donovan:M, Christian Pulisic:F, Clint Dempsey:F, Weston McKennie:M',
  Japón: 'Hidetoshi Nakata:M, Shunsuke Nakamura:M, Takefusa Kubo:F, Kaoru Mitoma:F, Wataru Endo:M',
  'Corea del Sur': 'Son Heung-min:F, Park Ji-sung:M, Kim Min-jae:D, Lee Kang-in:M',
  Marruecos: 'Brahim Díaz:M, Medhi Benatia:D',
  Senegal: 'Édouard Mendy:G, Kalidou Koulibaly:D, Sadio Mané:F, Idrissa Gueye:M, Nicolas Jackson:F',
  Nigeria: 'Jay-Jay Okocha:M, Victor Osimhen:F, Nwankwo Kanu:F, Ademola Lookman:F, John Obi Mikel:M',
  Camerún: 'Samuel Eto o:F, Roger Milla:F, André Onana:G, Rigobert Song:D',
  'Costa de Marfil': 'Didier Drogba:F, Yaya Touré:M, Kolo Touré:D, Franck Kessié:M, Sébastien Haller:F',
  Ghana: 'Michael Essien:M, Thomas Partey:M, Asamoah Gyan:F, Mohammed Kudus:M',
  Egipto: 'Mohamed Salah:F, Omar Marmoush:F, Mohamed Elneny:M',
  Argelia: 'Riyad Mahrez:F, Islam Slimani:F, Rabah Madjer:F, Ismaël Bennacer:M',
  Polonia: 'Wojciech Szczęsny:G, Robert Lewandowski:F, Zbigniew Boniek:M, Piotr Zieliński:M, Łukasz Piszczek:D',
  Noruega: 'Erling Haaland:F, Martin Ødegaard:M, Ole Gunnar Solskjær:F, John Arne Riise:D',
  Suecia: 'Zlatan Ibrahimović:F, Henrik Larsson:F, Alexander Isak:F, Viktor Gyökeres:F, Freddie Ljungberg:M',
  Dinamarca: 'Peter Schmeichel:G, Kasper Schmeichel:G, Christian Eriksen:M, Michael Laudrup:M, Simon Kjær:D',
  Gales: 'Gareth Bale:F, Ryan Giggs:M, Aaron Ramsey:M, Ian Rush:F',
  Escocia: 'Andy Robertson:D, Kenny Dalglish:F, Scott McTominay:M, John McGinn:M',
  Irlanda: 'Roy Keane:M, Robbie Keane:F, Shay Given:G, Denis Irwin:D',
  Suiza: 'Yann Sommer:G, Granit Xhaka:M, Xherdan Shaqiri:M, Manuel Akanji:D',
  Austria: 'David Alaba:D, Marko Arnautović:F, Marcel Sabitzer:M',
  'República Checa': 'Petr Čech:G, Pavel Nedvěd:M, Tomáš Rosický:M, Patrik Schick:F',
  Serbia: 'Nemanja Vidić:D, Dušan Vlahović:F, Nemanja Matić:M, Dušan Tadić:M, Branislav Ivanović:D',
  Eslovenia: 'Jan Oblak:G, Benjamin Šeško:F, Samir Handanović:G',
  Eslovaquia: 'Marek Hamšík:M, Milan Škriniar:D, Stanislav Lobotka:M, Martin Škrtel:D',
  Ucrania: 'Andriy Shevchenko:F, Oleksandr Zinchenko:D, Andriy Lunin:G, Mykhailo Mudryk:F',
  Turquía: 'Arda Güler:M, Hakan Çalhanoğlu:M, Hakan Şükür:F, Kenan Yıldız:F, Rüştü Reçber:G',
  Georgia: 'Khvicha Kvaratskhelia:F, Giorgi Mamardashvili:G, Georges Mikautadze:F',
  Hungría: 'Ferenc Puskás:F, Dominik Szoboszlai:M, Péter Gulácsi:G, Milos Kerkez:D',
  Rumanía: 'Gheorghe Hagi:M, Adrian Mutu:F, Cristian Chivu:D',
  Bulgaria: 'Hristo Stoichkov:F, Dimitar Berbatov:F',
  Paraguay: 'José Luis Chilavert:G, Roque Santa Cruz:F, Carlos Gamarra:D, Miguel Almirón:M',
  Perú: 'Teófilo Cubillas:M, Paolo Guerrero:F, Claudio Pizarro:F, Jefferson Farfán:F',
  Ecuador: 'Moisés Caicedo:M, Enner Valencia:F, Piero Hincapié:D, Antonio Valencia:M, Willian Pacho:D',
  Venezuela: 'Salomón Rondón:F, Juan Arango:M, Tomás Rincón:M, Yangel Herrera:M',
  'Costa Rica': 'Keylor Navas:G, Bryan Ruiz:M, Joel Campbell:F',
  Canadá: 'Alphonso Davies:D, Jonathan David:F',
};

const ROLE: Record<string, Role> = { G: 'POR', D: 'DEF', M: 'MED', F: 'DEL' };
const FIX: Record<string, string> = { 'Samuel Eto o': "Samuel Eto'o" };

function build(): NationPlayer[] {
  const out: NationPlayer[] = [];
  const seen = new Set<string>();
  const add = (name: string, nation: string, role: Role) => {
    if (seen.has(name)) return;
    seen.add(name);
    out.push({ name, nation, role });
  };
  for (const s of SQUADS) {
    const nation = s.nation === 'Alemania Federal' ? 'Alemania' : s.nation;
    for (const p of s.players) add(p.name, nation, p.role);
  }
  for (const [nation, list] of Object.entries(EXTRA)) {
    for (const entry of list.split(',')) {
      const [name, role] = entry.split(':').map((x) => x.trim());
      add(FIX[name] ?? name, nation, ROLE[role]);
    }
  }
  return out;
}

export const NATION_PLAYERS = build();

/** Países con al menos tres jugadores en la base: se pueden pedir en la partida. */
export const NATIONS = [...new Set(NATION_PLAYERS.map((p) => p.nation))].filter(
  (n) => NATION_PLAYERS.filter((p) => p.nation === n).length >= 3,
);

export const TOP_NATIONS = [
  'Argentina', 'Brasil', 'España', 'Francia', 'Italia', 'Alemania', 'Inglaterra',
  'Países Bajos', 'Portugal', 'Uruguay', 'Croacia', 'Bélgica', 'Colombia',
];

/** Código de país de las plantillas -> nombre usado en el juego. */
const CODES: Record<string, string> = {
  ALG: 'Argelia', ARG: 'Argentina', AUT: 'Austria', BEL: 'Bélgica', BRA: 'Brasil', BUL: 'Bulgaria', CAN: 'Canadá',
  CHI: 'Chile', CIV: 'Costa de Marfil', CMR: 'Camerún', COL: 'Colombia', CRC: 'Costa Rica', CRO: 'Croacia',
  CZE: 'República Checa', DEN: 'Dinamarca', ECU: 'Ecuador', EGY: 'Egipto', ENG: 'Inglaterra', ESP: 'España',
  FRA: 'Francia', GEO: 'Georgia', GER: 'Alemania', GHA: 'Ghana', HUN: 'Hungría', IRL: 'Irlanda', ITA: 'Italia',
  JPN: 'Japón', KOR: 'Corea del Sur', MAR: 'Marruecos', MEX: 'México', NED: 'Países Bajos', NGA: 'Nigeria',
  NOR: 'Noruega', PAR: 'Paraguay', PER: 'Perú', POL: 'Polonia', POR: 'Portugal', ROU: 'Rumanía', SCO: 'Escocia',
  SEN: 'Senegal', SRB: 'Serbia', SUI: 'Suiza', SVK: 'Eslovaquia', SVN: 'Eslovenia', SWE: 'Suecia', TUR: 'Turquía',
  UKR: 'Ucrania', URU: 'Uruguay', USA: 'Estados Unidos', VEN: 'Venezuela', WAL: 'Gales',
};

export function withLeaguePlayers(squad: { name: string; nat: string; role: Role }[]): NationPlayer[] {
  const seen = new Set(NATION_PLAYERS.map((p) => normalize(p.name)));
  const extra = squad.flatMap((p) => {
    const nation = CODES[p.nat];
    if (!nation || seen.has(normalize(p.name))) return [];
    seen.add(normalize(p.name));
    return [{ name: p.name, nation, role: p.role }];
  });
  return [...NATION_PLAYERS, ...extra];
}
