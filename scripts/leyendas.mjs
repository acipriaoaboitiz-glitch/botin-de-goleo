/*
 * Genera src/data/legends.json leyendo la ficha y el palmarés de cada leyenda en
 * la Wikipedia en inglés. Ningún dato se escribe a mano. Uso: npm run leyendas
 * Con --idolos hace lo mismo con los «ídolos» del draft (src/data/idols.json): npm run idolos
 */
import { readFile, writeFile } from 'node:fs/promises';

const IDOLS_RUN = process.argv.includes('--idolos');
const OUT = IDOLS_RUN ? 'src/data/idols.json' : 'src/data/legends.json';
const API = 'https://en.wikipedia.org/w/api.php';

/** [identificador, artículo, nombre que se enseña] */
const LEGENDS = [
  ['cristiano', 'Cristiano Ronaldo', 'Cristiano Ronaldo'], ['messi', 'Lionel Messi', 'Lionel Messi'],
  ['zidane', 'Zinedine Zidane', 'Zinedine Zidane'], ['ronaldinho', 'Ronaldinho', 'Ronaldinho'],
  ['ronaldo', 'Ronaldo (Brazilian footballer)', 'Ronaldo Nazário'], ['pele', 'Pelé', 'Pelé'],
  ['maradona', 'Diego Maradona', 'Diego Maradona'], ['cruyff', 'Johan Cruyff', 'Johan Cruyff'],
  ['henry', 'Thierry Henry', 'Thierry Henry'], ['iniesta', 'Andrés Iniesta', 'Andrés Iniesta'],
  ['xavi', 'Xavi Hernández', 'Xavi Hernández'], ['ramos', 'Sergio Ramos', 'Sergio Ramos'],
  ['maldini', 'Paolo Maldini', 'Paolo Maldini'], ['robertocarlos', 'Roberto Carlos', 'Roberto Carlos'],
  ['beckham', 'David Beckham', 'David Beckham'], ['kaka', 'Kaká', 'Kaká'],
  ['casillas', 'Iker Casillas', 'Iker Casillas'], ['buffon', 'Gianluigi Buffon', 'Gianluigi Buffon'],
  ['zlatan', 'Zlatan Ibrahimović', 'Zlatan Ibrahimović'], ['drogba', 'Didier Drogba', 'Didier Drogba'],
  ['robben', 'Arjen Robben', 'Arjen Robben'], ['ozil', 'Mesut Özil', 'Mesut Özil'],
  ['rivaldo', 'Rivaldo', 'Rivaldo'], ['figo', 'Luís Figo', 'Luís Figo'],
  ['raul', 'Raúl (footballer)', 'Raúl González'], ['puyol', 'Carles Puyol', 'Carles Puyol'], ['pique', 'Gerard Piqué', 'Gerard Piqué'],
  ['pirlo', 'Andrea Pirlo', 'Andrea Pirlo'], ['totti', 'Francesco Totti', 'Francesco Totti'],
  ['delpiero', 'Alessandro Del Piero', 'Alessandro Del Piero'], ['seedorf', 'Clarence Seedorf', 'Clarence Seedorf'],
  ['cafu', 'Cafu', 'Cafu'], ['etoo', "Samuel Eto'o", "Samuel Eto'o"],
  ['rooney', 'Wayne Rooney', 'Wayne Rooney'], ['gerrard', 'Steven Gerrard', 'Steven Gerrard'],
  ['lampard', 'Frank Lampard', 'Frank Lampard'], ['vieira', 'Patrick Vieira', 'Patrick Vieira'],
  ['vanbasten', 'Marco van Basten', 'Marco van Basten'], ['gullit', 'Ruud Gullit', 'Ruud Gullit'],
  ['beckenbauer', 'Franz Beckenbauer', 'Franz Beckenbauer'], ['distefano', 'Alfredo Di Stéfano', 'Alfredo Di Stéfano'],
  ['kahn', 'Oliver Kahn', 'Oliver Kahn'], ['torres', 'Fernando Torres', 'Fernando Torres'],
  ['villa', 'David Villa', 'David Villa'], ['cantona', 'Eric Cantona', 'Eric Cantona'],
  ['cech', 'Petr Čech', 'Petr Čech'],
  ['hierro', 'Fernando Hierro', 'Fernando Hierro'],
  ['marcelo', 'Marcelo (footballer, born 1988)', 'Marcelo'],
  ['davidsilva', 'David Silva', 'David Silva'],
  ['hazard', 'Eden Hazard', 'Eden Hazard'],
  ['vannistelrooy', 'Ruud van Nistelrooy', 'Ruud van Nistelrooy'],
  ['bale', 'Gareth Bale', 'Gareth Bale'],
  ['vandersar', 'Edwin van der Sar', 'Edwin van der Sar'],
  ['bergkamp', 'Dennis Bergkamp', 'Dennis Bergkamp'],
  ['nesta', 'Alessandro Nesta', 'Alessandro Nesta'],
  ['ribery', 'Franck Ribéry', 'Franck Ribéry'],
  ['aguero', 'Sergio Agüero', 'Sergio Agüero'],
  ['lahm', 'Philipp Lahm', 'Philipp Lahm'],
  ['zanetti', 'Javier Zanetti', 'Javier Zanetti'],
  ['xabialonso', 'Xabi Alonso', 'Xabi Alonso'],
  ['schweinsteiger', 'Bastian Schweinsteiger', 'Bastian Schweinsteiger'],
  ['vanpersie', 'Robin van Persie', 'Robin van Persie'],
  ['ferdinand', 'Rio Ferdinand', 'Rio Ferdinand'],
  ['yayatoure', 'Yaya Touré', 'Yaya Touré'],
  ['klose', 'Miroslav Klose', 'Miroslav Klose'],
  ['owen', 'Michael Owen', 'Michael Owen'],
  ['essien', 'Michael Essien', 'Michael Essien'],
  ['vidic', 'Nemanja Vidić', 'Nemanja Vidić'],
  ['ashleycole', 'Ashley Cole', 'Ashley Cole'],
  ['crespo', 'Hernán Crespo', 'Hernán Crespo'],
  ['puskas', 'Ferenc Puskás', 'Ferenc Puskás'],
  ['eusebio', 'Eusébio', 'Eusébio'],
  ['yashin', 'Lev Yashin', 'Lev Yashin'],
  ['gerdmuller', 'Gerd Müller', 'Gerd Müller'],
  ['charlton', 'Bobby Charlton', 'Bobby Charlton'],
  ['moore', 'Bobby Moore', 'Bobby Moore'],
  ['garrincha', 'Garrincha', 'Garrincha'],
  ['zico', 'Zico', 'Zico'],
  ['socrates', 'Sócrates', 'Sócrates'],
  ['romario', 'Romário', 'Romário'],
  ['platini', 'Michel Platini', 'Michel Platini'],
  ['matthaus', 'Lothar Matthäus', 'Lothar Matthäus'],
  ['baresi', 'Franco Baresi', 'Franco Baresi'],
  ['rijkaard', 'Frank Rijkaard', 'Frank Rijkaard'],
  ['koeman', 'Ronald Koeman', 'Ronald Koeman'],
  ['laudrup', 'Michael Laudrup', 'Michael Laudrup'],
  ['stoichkov', 'Hristo Stoichkov', 'Hristo Stoichkov'],
  ['shevchenko', 'Andriy Shevchenko', 'Andriy Shevchenko'],
  ['cannavaro', 'Fabio Cannavaro', 'Fabio Cannavaro'],
  ['thuram', 'Lilian Thuram', 'Lilian Thuram'],
  ['desailly', 'Marcel Desailly', 'Marcel Desailly'],
  ['weah', 'George Weah', 'George Weah'],
  ['dalglish', 'Kenny Dalglish', 'Kenny Dalglish'],
  ['keane', 'Roy Keane', 'Roy Keane'],
  ['scholes', 'Paul Scholes', 'Paul Scholes'],
  ['shearer', 'Alan Shearer', 'Alan Shearer'],
  ['schmeichel', 'Peter Schmeichel', 'Peter Schmeichel'],
  ['baggio', 'Roberto Baggio', 'Roberto Baggio'],
  ['rummenigge', 'Karl-Heinz Rummenigge', 'Karl-Heinz Rummenigge'],
  ['klinsmann', 'Jürgen Klinsmann', 'Jürgen Klinsmann'],
  ['kopa', 'Raymond Kopa', 'Raymond Kopa'],
  ['gento', 'Francisco Gento', 'Paco Gento'],
  ['davids', 'Edgar Davids', 'Edgar Davids'],
  ['ruicosta', 'Rui Costa', 'Rui Costa'],
  ['hagi', 'Gheorghe Hagi', 'Gheorghe Hagi'],
  ['zoff', 'Dino Zoff', 'Dino Zoff'],
];

/** Grandes del pasado que no llegan a leyenda */
const IDOLS = [
  ['nedved', 'Pavel Nedvěd', 'Pavel Nedvěd'],
  ['batistuta', 'Gabriel Batistuta', 'Gabriel Batistuta'],
  ['riquelme', 'Juan Román Riquelme', 'Juan Román Riquelme'],
  ['busquets', 'Sergio Busquets', 'Sergio Busquets'],
  ['sneijder', 'Wesley Sneijder', 'Wesley Sneijder'],
  ['alves', 'Dani Alves', 'Dani Alves'],
  ['ballack', 'Michael Ballack', 'Michael Ballack'],
  ['terry', 'John Terry', 'John Terry'],
  ['fabregas', 'Cesc Fàbregas', 'Cesc Fàbregas'],
  ['tevez', 'Carlos Tevez', 'Carlos Tevez'],
  ['trezeguet', 'David Trezeguet', 'David Trezeguet'],
  ['makelele', 'Claude Makélélé', 'Claude Makélélé'],
  ['cazorla', 'Santi Cazorla', 'Santi Cazorla'],
  ['godin', 'Diego Godín', 'Diego Godín'],
  ['forlan', 'Diego Forlán', 'Diego Forlán'],
  ['okocha', 'Jay-Jay Okocha', 'Jay-Jay Okocha'],
  ['park', 'Park Ji-sung', 'Park Ji-sung'],
  ['aimar', 'Pablo Aimar', 'Pablo Aimar'],
  ['guti', 'Guti (footballer, born 1976)', 'Guti'],
  ['joaquin', 'Joaquín (footballer, born 1981)', 'Joaquín Sánchez'],
  ['morientes', 'Fernando Morientes', 'Fernando Morientes'],
  ['ginola', 'David Ginola', 'David Ginola'],
  ['kohler', 'Jürgen Kohler', 'Jürgen Kohler'],
  ['abedipele', 'Abedi Pele', 'Abedi Pelé'],
  ['vialli', 'Gianluca Vialli', 'Gianluca Vialli'],
  ['voller', 'Rudi Völler', 'Rudi Völler'],
  ['litmanen', 'Jari Litmanen', 'Jari Litmanen'],
  ['zola', 'Gianfranco Zola', 'Gianfranco Zola'],
  ['larsson', 'Henrik Larsson', 'Henrik Larsson'],
  ['kluivert', 'Patrick Kluivert', 'Patrick Kluivert'],
  ['suker', 'Davor Šuker', 'Davor Šuker'],
  ['veron', 'Juan Sebastián Verón', 'Juan Sebastián Verón'],
  ['butragueno', 'Emilio Butragueño', 'Emilio Butragueño'],
  ['hugosanchez', 'Hugo Sánchez', 'Hugo Sánchez'],
  ['mendieta', 'Gaizka Mendieta', 'Gaizka Mendieta'],
  ['valeron', 'Juan Carlos Valerón', 'Juan Carlos Valerón'],
  ['redondo', 'Fernando Redondo', 'Fernando Redondo'],
  ['juninho', 'Juninho Pernambucano', 'Juninho Pernambucano'],
  ['adriano', 'Adriano (footballer, born 1982)', 'Adriano'],
  ['deco', 'Deco', 'Deco'],
  ['lucio', 'Lúcio', 'Lúcio'],
  ['makaay', 'Roy Makaay', 'Roy Makaay'],
  ['kanoute', 'Frédéric Kanouté', 'Frédéric Kanouté'],
  ['marquez', 'Rafael Márquez', 'Rafael Márquez'],
  ['gattuso', 'Gennaro Gattuso', 'Gennaro Gattuso'],
  ['inzaghi', 'Filippo Inzaghi', 'Filippo Inzaghi'],
  ['vieri', 'Christian Vieri', 'Christian Vieri'],
  ['toni', 'Luca Toni', 'Luca Toni'],
  ['dinatale', 'Antonio Di Natale', 'Antonio Di Natale'],
  ['stam', 'Jaap Stam', 'Jaap Stam'],
  ['overmars', 'Marc Overmars', 'Marc Overmars'],
  ['pires', 'Robert Pires', 'Robert Pires'],
  ['ljungberg', 'Freddie Ljungberg', 'Freddie Ljungberg'],
  ['gascoigne', 'Paul Gascoigne', 'Paul Gascoigne'],
  ['lineker', 'Gary Lineker', 'Gary Lineker'],
  ['berbatov', 'Dimitar Berbatov', 'Dimitar Berbatov'],
  ['kanu', 'Nwankwo Kanu', 'Nwankwo Kanu'],
  ['zamorano', 'Iván Zamorano', 'Iván Zamorano'],
  ['valderrama', 'Carlos Valderrama', 'Carlos Valderrama'],
  ['chilavert', 'José Luis Chilavert', 'José Luis Chilavert'],
  ['saviola', 'Javier Saviola', 'Javier Saviola'],
  ['cambiasso', 'Esteban Cambiasso', 'Esteban Cambiasso'],
  ['milito', 'Diego Milito', 'Diego Milito'],
  ['ayala', 'Roberto Ayala', 'Roberto Ayala'],
  ['senna', 'Marcos Senna', 'Marcos Senna'],
  ['mandzukic', 'Mario Mandžukić', 'Mario Mandžukić'],
  ['alowairan', 'Saeed Al-Owairan', 'Saeed Al-Owairan'],
  ['dimaria', 'Ángel Di María', 'Ángel Di María'],
];
const WANTED = IDOLS_RUN ? IDOLS : LEGENDS;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Varios artículos por consulta: la Wikipedia limita las peticiones seguidas. */
async function wikitexts(titles) {
  const url = `${API}?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&redirects=1&titles=${encodeURIComponent(titles.join('|'))}`;
  for (let attempt = 0; attempt < 6; attempt++) {
    const response = await fetch(url, { headers: { 'User-Agent': 'BotinDeGoleo/0.1' } });
    if (response.ok) {
      const { query } = await response.json();
      const moved = new Map([...(query.normalized ?? []), ...(query.redirects ?? [])].map((r) => [r.from, r.to]));
      return Object.fromEntries(titles.map((wanted) => {
        let title = wanted;
        while (moved.has(title)) title = moved.get(title);
        const page = query.pages.find((p) => p.title === title);
        return [wanted, page?.revisions ? { title, text: page.revisions[0].slots.main.content } : undefined];
      }));
    }
    const wait = Number(response.headers.get('retry-after') ?? 20) + 2;
    console.log(`Wikipedia respondió ${response.status}, esperando ${wait} s...`);
    await sleep(wait * 1000);
  }
  throw new Error('Wikipedia no responde');
}

const clean = (value) =>
  value
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*\/>/g, '')
    .replace(/<ref[\s\S]*?<\/ref>/g, '')
    .replace(/&nbsp;/g, ' ')
    .trim();
/** Texto que se ve de un trozo de wikitexto. */
const plain = (value) =>
  clean(value)
    .replace(/\{\{0\}\}/g, '')
    .replace(/\{\{(?:nowrap|small)\|((?:[^{}]|\{\{[^{}]*\}\})*)\}\}/gi, '$1')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/'{2,}/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const linkOf = (value) => /\[\[([^\]|#]+)/.exec(clean(value))?.[1].trim();
const number = (value) => {
  const found = /\d+/.exec(plain(value ?? '').replace(/,/g, ''));
  return found ? Number(found[0]) : 0;
};

/** Los campos de la ficha: casi siempre uno por línea; en algunas, la etapa entera va en una sola. */
function fields(text) {
  const out = {};
  const lines = text.split('\n').flatMap((line) =>
    /^\s*\|\s*(?:youth_|national)?[a-z_]*\d+\s*=/i.test(line) ? line.split(/(?=\|\s*[a-z_]+\d+\s*=)/i) : [line]);
  for (const line of lines) {
    const found = /^\s*\|\s*([a-z_]+\d*)\s*=\s*(.*)$/i.exec(line.trim());
    // Un campo vacío no tapa al mismo campo relleno de más abajo
    if (found && found[2].replace(/\|\s*$/, '').trim() && !(found[1] in out)) out[found[1]] = found[2].replace(/\|\s*$/, '').trim();
  }
  return out;
}

function positionOf(value) {
  const text = plain(value).toLowerCase();
  const first = [['POR', /goalkeeper/], ['DEF', /defender|back|sweeper|libero/], ['MED', /midfield|playmaker/], ['DEL', /forward|striker|winger/]]
    .map(([role, pattern]) => ({ role, at: text.search(pattern) }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at)[0];
  if (!first) throw new Error(`Puesto desconocido: ${text}`);
  return first.role;
}

function bornOf(value) {
  const found = /\{\{\s*birth[ _]date[^|}]*\|([^}]*)\}\}/i.exec(value ?? '');
  const parts = (found?.[1] ?? '').split('|').filter((p) => /^\s*\d+\s*$/.test(p)).map(Number);
  if (parts.length < 3) return undefined;
  const [y, m, d] = parts;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Cuántas veces ganó algo: los años que lista la línea del palmarés. */
function honours(text) {
  const start = text.search(/^==\s*(Honou?rs|Awards|Career honou?rs)[^=]*==\s*$/m);
  if (start < 0) return undefined;
  const rest = text.slice(start + 4);
  const end = rest.search(/^==[^=]/m);
  // Lo ganado como entrenador no cuenta. Las referencias se quitan antes: a veces dicen "coach"
  const all = [];
  const asPlayer = [];
  let coaching = false;
  for (const line of clean(end < 0 ? rest : rest.slice(0, end)).split('\n')) {
    if (/^(=|;|''')/.test(line)) {
      if (/manag|coach/i.test(line)) coaching = true;
      else if (/^=|player/i.test(line)) coaching = false;
    } else if (line.startsWith('*')) {
      all.push(line);
      if (!coaching) asPlayer.push(line);
    }
  }

  const count = (name, lines = asPlayer) => {
    const years = new Set();
    for (const line of lines) {
      const shown = plain(line.replace(/^\*+\s*/, ''));
      const [title, ...after] = shown.split(':');
      // A veces el título trae dos nombres: "European Cup/UEFA Champions League"
      if (!title.split('/').every((part) => name.test(part.trim()))) continue;
      const won = after
        .join(':')
        .replace(/\b\d{4}(?:[–-]\d{2,4})?\s*\([^)]*(?:runner|third|2nd|3rd|silver|bronze|nominee)[^)]*\)/gi, '')
        .split(/runner|third|nominee|silver|bronze|\b2nd\b|\b3rd\b/i)[0];
      for (const year of won.match(/\b(?:19|20)\d\d(?:[–-]\d{2,4})?\b/g) ?? []) years.add(year);
    }
    return years.size;
  };

  return {
    worldCups: count(/^FIFA World Cup$/i),
    champions: count(/^(UEFA Champions League|European Cup|European Champion Clubs' Cup)$/i),
    // Un entrenador no gana Balones de Oro: vale aunque la lista vaya tras sus títulos de banquillo
    ballonDor: count(/^(FIFA )?Ballon d'Or$/i, all),
  };
}

function read([id, , name], page) {
  if (!page?.text) throw new Error('el artículo no ha llegado');
  const { title, text } = page;
  const f = fields(text);
  const clubs = [];
  for (let i = 1; i < 25; i++) {
    const club = f[`clubs${i}`];
    if (!club || !linkOf(club)) continue;
    clubs.push({
      wiki: linkOf(club),
      name: plain(club).replace(/^→\s*/, '').replace(/\s*\(loan\)/i, ''),
      years: plain(f[`years${i}`] ?? ''),
      apps: number(f[`caps${i}`]),
      goals: number(f[`goals${i}`]),
    });
  }

  const nationals = [];
  for (let i = 1; i < 15; i++) {
    const link = linkOf(f[`national_team${i}`] ?? f[`nationalteam${i}`] ?? '');
    const found = /^(.+?) (?:men's )?national (?:association )?football team$/.exec(link ?? '');
    if (found) nationals.push({ nation: found[1], caps: number(f[`national_caps${i}`] ?? f[`nationalcaps${i}`]), goals: number(f[`national_goals${i}`] ?? f[`nationalgoals${i}`]) });
  }
  const main = nationals.sort((a, b) => b.caps - a.caps)[0];
  const titles = honours(text);
  if (!clubs.length || !main || !titles) {
    throw new Error(`Faltan datos de ${name}: clubes ${clubs.length}, selección ${!!main}, palmarés ${!!titles}`);
  }

  return {
    id,
    name,
    source: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`,
    nation: main.nation,
    position: positionOf(f.position ?? ''),
    born: bornOf(f.birth_date),
    clubs,
    leagueGoals: clubs.reduce((a, c) => a + c.goals, 0),
    caps: main.caps,
    nationalGoals: main.goals,
    ...titles,
  };
}

const pages = {};
for (let i = 0; i < WANTED.length; i += 8) {
  Object.assign(pages, await wikitexts(WANTED.slice(i, i + 8).map((l) => l[1])));
  await sleep(3000);
}
/* ---------------------------------------------------------------- Escudos de sus clubes */

// ESPN publica los escudos; se busca cada club por su nombre en estas ligas
const CRESTS = ['esp.1', 'esp.2', 'eng.1', 'eng.2', 'ita.1', 'ita.2', 'ger.1', 'fra.1', 'fra.2', 'tur.1', 'ksa.1', 'por.1', 'ned.1', 'bra.1', 'arg.1', 'usa.1', 'mex.1', 'jpn.1', 'gre.1', 'aus.1', 'sco.1', 'rus.1'];
/** Cuando ESPN lo llama de otra forma que la Wikipedia. */
const ALIASES = {
  'inter milan': 'internazionale', 'roma': 'as roma', 'sporting cp': 'sporting', 'psv': 'psv eindhoven', 'monaco': 'as monaco',
  'malmo ff': 'malmo', 'olympiacos': 'olympiakos', 'new york red bulls': 'red bull new york', 'inter miami': 'inter miami',
};
const key = (name) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\b(a\.?f\.?c\.?|f\.?c\.?|c\.?f\.?|s\.?c\.?|cd|ud|rcd|rc|ss|ssc|us|acf|club)(?=\s|$)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

async function espnClubs() {
  const found = new Map();
  for (const code of CRESTS) {
    const response = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${code}/teams`);
    if (!response.ok) continue;
    for (const { team } of (await response.json()).sports?.[0]?.leagues?.[0]?.teams ?? []) {
      const club = { espn: team.id, logo: team.logos?.[0]?.href, color: team.color };
      for (const name of [team.displayName, team.shortDisplayName, team.location]) {
        if (name && !found.has(key(name))) found.set(key(name), club);
      }
    }
  }
  return found;
}

const players = [];
for (const legend of WANTED) {
  try {
    players.push(read(legend, pages[legend[1]]));
  } catch (error) {
    console.log(`SIN DATOS ${legend[2]}: ${error.message}`);
  }
}
// Los filiales no cuentan para las cartas ni para la cuadrícula
const RESERVE = / (B|C|II)$|Sevilla Atlético|Emirates$/;
const known = await espnClubs();
// Los escudos que ya tienen las leyendas sirven también aquí
const before = IDOLS_RUN ? JSON.parse(await readFile('src/data/legends.json', 'utf8')).clubs : {};
const clubs = {};
const missing = new Set();
for (const player of players) {
  player.clubs = player.clubs.map((club) => {
    const wanted = key(club.name);
    const full = key(club.wiki);
    const found = known.get(ALIASES[wanted] ?? wanted) ?? known.get(full);
    const id = full.replace(/ /g, '-');
    if (RESERVE.test(club.name)) return { ...club, reserve: true };
    if (!found) missing.add(club.name);
    clubs[id] ??= before[id] ?? { name: club.name, wiki: club.wiki, espn: found?.espn, logo: found?.logo, color: found?.color };
    return { ...club, id };
  });
}
await writeFile(OUT, `${JSON.stringify({ generated: new Date().toISOString().slice(0, 10), clubs, players }, null, 1)}\n`);
console.log(`Clubes: ${Object.keys(clubs).length}; sin escudo: ${[...missing].join(', ')}`);
for (const p of players) {
  console.log(`${p.name.padEnd(22)} ${p.nation.padEnd(12)} ${p.position} ${p.born} liga ${String(p.leagueGoals).padStart(3)} sel ${String(p.nationalGoals).padStart(3)}/${String(p.caps).padEnd(3)} MU ${p.worldCups} CH ${p.champions} BO ${p.ballonDor} | ${p.clubs.map((c) => c.name).join(', ')}`);
}
console.log(`${players.length} de ${WANTED.length}`);
