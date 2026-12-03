import type { Role } from './formations';

export interface LegendPlayer {
  name: string;
  role: Role;
  /** Valoración del juego, inventada para el simulador */
  rating: number;
}

export interface LegendSquad {
  id: string;
  nation: string;
  year: number;
  colors: [string, string];
  players: LegendPlayer[];
}

/** "Nombre:valoración" por línea: portero, defensas, medios, delanteros. */
function squad(
  id: string, nation: string, year: number, colors: [string, string],
  gk: string, def: string, mid: string, fwd: string,
): LegendSquad {
  const parse = (list: string, role: Role): LegendPlayer[] =>
    list.split(',').map((entry) => {
      const [name, rating] = entry.split(':');
      return { name: name.trim(), role, rating: Number(rating) };
    });
  return {
    id, nation, year, colors,
    players: [...parse(gk, 'POR'), ...parse(def, 'DEF'), ...parse(mid, 'MED'), ...parse(fwd, 'DEL')],
  };
}

export const SQUADS: LegendSquad[] = [
  squad('eng66', 'Inglaterra', 1966, ['#f8fafc', '#dc2626'],
    'Gordon Banks:93',
    'George Cohen:83, Jack Charlton:86, Bobby Moore:95, Ray Wilson:85',
    'Nobby Stiles:84, Bobby Charlton:95, Martin Peters:86, Alan Ball:87',
    'Geoff Hurst:89, Roger Hunt:84'),
  squad('bra70', 'Brasil', 1970, ['#facc15', '#16a34a'],
    'Félix:79',
    'Carlos Alberto:92, Brito:81, Piazza:84, Everaldo:80',
    'Clodoaldo:85, Gérson:92, Rivellino:93',
    'Jairzinho:92, Tostão:90, Pelé:99'),
  squad('ger74', 'Alemania Federal', 1974, ['#f8fafc', '#111827'],
    'Sepp Maier:91',
    'Berti Vogts:87, Hans-Georg Schwarzenbeck:82, Franz Beckenbauer:96, Paul Breitner:90',
    'Rainer Bonhof:84, Uli Hoeness:86, Wolfgang Overath:88',
    'Jürgen Grabowski:83, Gerd Müller:95, Bernd Hölzenbein:82'),
  squad('ned74', 'Países Bajos', 1974, ['#f97316', '#f8fafc'],
    'Jan Jongbloed:79',
    'Wim Suurbier:83, Arie Haan:86, Wim Rijsbergen:81, Ruud Krol:90',
    'Wim Jansen:83, Johan Neeskens:92, Willem van Hanegem:88',
    'Johnny Rep:85, Johan Cruyff:97, Rob Rensenbrink:89'),
  squad('ita82', 'Italia', 1982, ['#2563eb', '#f8fafc'],
    'Dino Zoff:92',
    'Claudio Gentile:88, Fulvio Collovati:83, Gaetano Scirea:93, Giuseppe Bergomi:84, Antonio Cabrini:88',
    'Gabriele Oriali:82, Marco Tardelli:90, Bruno Conti:88',
    'Paolo Rossi:92, Francesco Graziani:83'),
  squad('arg86', 'Argentina', 1986, ['#7dd3fc', '#f8fafc'],
    'Nery Pumpido:81',
    'José Luis Cuciuffo:78, José Luis Brown:80, Oscar Ruggeri:87',
    'Ricardo Giusti:80, Sergio Batista:83, Héctor Enrique:81, Julio Olarticoechea:81, Jorge Burruchaga:87',
    'Diego Maradona:99, Jorge Valdano:87'),
  squad('fra98', 'Francia', 1998, ['#1d4ed8', '#f8fafc'],
    'Fabien Barthez:88',
    'Lilian Thuram:91, Frank Leboeuf:83, Marcel Desailly:90, Bixente Lizarazu:88',
    'Didier Deschamps:87, Christian Karembeu:82, Emmanuel Petit:86, Zinedine Zidane:96, Youri Djorkaeff:86',
    "Stéphane Guivarc'h:76"),
  squad('bra02', 'Brasil', 2002, ['#facc15', '#16a34a'],
    'Marcos:86',
    'Lúcio:88, Edmílson:83, Roque Júnior:82, Cafu:95, Roberto Carlos:95',
    'Gilberto Silva:85, Kléberson:81, Ronaldinho:95',
    'Rivaldo:95, Ronaldo Nazário:97'),
  squad('ita06', 'Italia', 2006, ['#2563eb', '#f8fafc'],
    'Gianluigi Buffon:95',
    'Gianluca Zambrotta:89, Fabio Cannavaro:94, Marco Materazzi:84, Fabio Grosso:84',
    'Mauro Camoranesi:83, Andrea Pirlo:95, Gennaro Gattuso:87, Simone Perrotta:81',
    'Francesco Totti:95, Luca Toni:87'),
  squad('esp10', 'España', 2010, ['#dc2626', '#facc15'],
    'Iker Casillas:95',
    'Sergio Ramos:95, Gerard Piqué:90, Carles Puyol:95, Joan Capdevila:82',
    'Sergio Busquets:89, Xabi Alonso:90, Xavi Hernández:95, Andrés Iniesta:95',
    'Pedro Rodríguez:84, David Villa:95'),
  squad('uru10', 'Uruguay', 2010, ['#38bdf8', '#111827'],
    'Fernando Muslera:83',
    'Maxi Pereira:82, Diego Lugano:84, Diego Godín:86, Jorge Fucile:79',
    'Diego Pérez:81, Egidio Arévalo Ríos:80, Álvaro Pereira:80',
    'Edinson Cavani:88, Luis Suárez:91, Diego Forlán:92'),
  squad('ger14', 'Alemania', 2014, ['#f8fafc', '#111827'],
    'Manuel Neuer:95',
    'Philipp Lahm:92, Jérôme Boateng:87, Mats Hummels:89, Benedikt Höwedes:81',
    'Bastian Schweinsteiger:90, Christoph Kramer:78, Toni Kroos:91, Mesut Özil:95',
    'Thomas Müller:90, Miroslav Klose:87'),
  squad('col14', 'Colombia', 2014, ['#facc15', '#1d4ed8'],
    'David Ospina:83',
    'Camilo Zúñiga:80, Cristián Zapata:81, Mario Yepes:82, Pablo Armero:79',
    'Carlos Sánchez:80, Abel Aguilar:79, Juan Cuadrado:86, James Rodríguez:90',
    'Teófilo Gutiérrez:81, Jackson Martínez:84'),
  squad('fra18', 'Francia', 2018, ['#1d4ed8', '#f8fafc'],
    'Hugo Lloris:87',
    'Benjamin Pavard:83, Raphaël Varane:90, Samuel Umtiti:86, Lucas Hernández:84',
    "Paul Pogba:89, N'Golo Kanté:92, Blaise Matuidi:84",
    'Kylian Mbappé:93, Antoine Griezmann:92, Olivier Giroud:84'),
  squad('cro18', 'Croacia', 2018, ['#dc2626', '#f8fafc'],
    'Danijel Subašić:82',
    'Šime Vrsaljko:81, Dejan Lovren:82, Domagoj Vida:81, Ivan Strinić:78',
    'Ivan Rakitić:87, Marcelo Brozović:85, Luka Modrić:94',
    'Ante Rebić:82, Mario Mandžukić:86, Ivan Perišić:86'),
  squad('arg22', 'Argentina', 2022, ['#7dd3fc', '#f8fafc'],
    'Emiliano Martínez:88',
    'Nahuel Molina:82, Cristian Romero:87, Nicolás Otamendi:84, Nicolás Tagliafico:82',
    'Rodrigo De Paul:85, Enzo Fernández:86, Alexis Mac Allister:86',
    'Lionel Messi:98, Julián Álvarez:87, Ángel Di María:88'),
  squad('mar22', 'Marruecos', 2022, ['#b91c1c', '#166534'],
    'Yassine Bounou:87',
    'Achraf Hakimi:88, Nayef Aguerd:82, Romain Saïss:81, Noussair Mazraoui:82',
    'Sofyan Amrabat:84, Azzedine Ounahi:81, Hakim Ziyech:84',
    'Youssef En-Nesyri:82, Sofiane Boufal:80'),
];
