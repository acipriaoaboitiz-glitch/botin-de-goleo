/*
 * Genera src/data/onces.json: onces históricos copiados de la tabla de
 * alineaciones de la final (o los más usados de la temporada) en la Wikipedia
 * en inglés. Uso: npm run onces
 */
import { readFile, writeFile } from 'node:fs/promises';

const OUT = 'src/data/onces.json';
const API = 'https://en.wikipedia.org/w/api.php';

/** side: qué tabla del artículo es la del equipo, según un jugador que está en ella. */
const MATCHES = [
  { id: 'barca-2009', article: '2009 UEFA Champions League final', has: 'Víctor Valdés', name: 'Barcelona', year: 2009, crest: 'barcelona', colors: ['#a50044', '#004d98'] },
  { id: 'madrid-2017', article: '2017 UEFA Champions League final', has: 'Keylor Navas', name: 'Real Madrid', year: 2017, crest: 'real-madrid', colors: ['#f5f5f5', '#c8a951'] },
  { id: 'milan-2007', article: '2007 UEFA Champions League final', has: 'Paolo Maldini', name: 'Milan', year: 2007, crest: 'ac-milan', colors: ['#c8102e', '#111111'] },
  { id: 'united-1999', article: '1999 UEFA Champions League final', has: 'Peter Schmeichel', name: 'Manchester United', year: 1999, crest: 'manchester-united', colors: ['#da291c', '#ffffff'] },
  { id: 'espana-2010', article: '2010 FIFA World Cup final', has: 'Iker Casillas', nation: 'Spain', year: 2010, colors: ['#c60b1e', '#ffc400'] },
  { id: 'argentina-2022', article: '2022 FIFA World Cup final', has: 'Nahuel Molina', nation: 'Argentina', year: 2022, colors: ['#75aadb', '#ffffff'] },
];

/** Temporada sin un partido que la resuma: el once con más partidos de liga como titular, en 4-4-2. */
const SEASONS = [
  { id: 'arsenal-2004', article: '2003–04 Arsenal F.C. season', name: 'Arsenal', year: 2004, crest: 'arsenal', colors: ['#ef0107', '#ffffff'] },
];

/** Fila de la tabla de la temporada: dorsal, puesto, nombre y "titular (suplente)" en liga. */
const SQUAD = /\|(\d+)\s*\n\|(GK|DF|MF|FW)\s*\n\|[^\n]*\n!scope="row"\|\[\[([^\]|]+)(?:\|([^\]]+))?\]\][^\n]*\n\|\|(\d+)/g;
/** La tabla no dice de qué banda juega cada uno: este orden es solo para dibujarlo. */
const SIDES = { DF: ['RB', 'CB', 'CB', 'LB'], MF: ['RM', 'CM', 'CM', 'LM'], FW: ['CF', 'CF'] };
const SIDE_OF = { 'Lauren': 'RB', 'Ashley Cole': 'LB', 'Freddie Ljungberg': 'RM', 'Robert Pires': 'LM' };

function mostUsed(text) {
  const squad = [...text.matchAll(SQUAD)].map(([, number, role, article, shown, starts]) => ({
    number: Number(number), role, article: article.trim(), name: (shown ?? article).replace(/\s*\(.*\)$/, '').trim(), starts: Number(starts),
  }));
  const out = [];
  for (const [role, count] of [['GK', 1], ['DF', 4], ['MF', 4], ['FW', 2]]) {
    const top = squad.filter((p) => p.role === role).sort((a, b) => b.starts - a.starts).slice(0, count);
    if (role === 'GK') {
      out.push(...top.map((p) => ({ ...p, place: 'GK' })));
      continue;
    }
    const free = [...SIDES[role]];
    const placed = top.map((p) => {
      const at = free.indexOf(SIDE_OF[p.name]);
      return { ...p, place: at >= 0 ? free.splice(at, 1)[0] : undefined };
    });
    out.push(...placed.map((p) => ({ ...p, place: p.place ?? free.shift() })));
  }
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function wikitexts(titles) {
  const url = `${API}?action=query&prop=revisions&rvprop=content&rvslots=main&format=json&formatversion=2&redirects=1&titles=${encodeURIComponent(titles.join('|'))}`;
  for (let attempt = 0; attempt < 6; attempt++) {
    const response = await fetch(url, { headers: { 'User-Agent': 'BotinDeGoleo/0.1' } });
    if (response.ok) {
      const { query } = await response.json();
      return Object.fromEntries(query.pages.map((p) => [p.title, p.revisions?.[0].slots.main.content]));
    }
    const wait = Number(response.headers.get('retry-after') ?? 20) + 2;
    console.log(`Wikipedia respondió ${response.status}, esperando ${wait} s...`);
    await sleep(wait * 1000);
  }
  throw new Error('Wikipedia no responde');
}

/** Fila de la tabla: puesto, dorsal y enlace del jugador. */
const ROW = /^\|\s*(GK|RB|CB|LB|SW|RWB|LWB|DM|CM|RM|LM|AM|RW|LW|RF|CF|LF|SS|ST|FW)\s*\|\|\s*'*\s*(\d+)\s*'*\s*\|\|.*?\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/;

/** Cada alineación empieza en su portero y son once filas. */
function lineups(text) {
  const out = [];
  for (const line of text.split('\n')) {
    const found = ROW.exec(line.replace(/\{\{flagicon\|[^}]*\}\}/gi, ''));
    if (!found) continue;
    const [, place, number, article, shown] = found;
    if (place === 'GK') out.push([]);
    const current = out.at(-1);
    if (current && current.length < 11) {
      current.push({ place, number: Number(number), article: article.trim(), name: (shown ?? article).replace(/\s*\(.*\)$/, '').trim() });
    }
  }
  return out.filter((l) => l.length === 11);
}

const legends = JSON.parse(await readFile('src/data/legends.json', 'utf8'));
const legendOf = new Map(legends.players.map((p) => [decodeURIComponent(p.source.split('/wiki/')[1]).replace(/_/g, ' '), p.id]));
const crests = Object.values(legends.clubs);
const crestOf = (key) => legends.clubs[key] ?? crests.find((c) => c.name.toLowerCase() === key.replace(/-/g, ' '));

const pages = await wikitexts([...MATCHES, ...SEASONS].map((m) => m.article));
const teams = [];
for (const match of [...MATCHES, ...SEASONS]) {
  const season = !match.has;
  const text = pages[match.article] ?? '';
  const lineup = season ? mostUsed(text) : lineups(text).find((l) => l.some((p) => p.article === match.has || p.name === match.has));
  if (lineup?.length !== 11) {
    console.log(`SIN ALINEACIÓN: ${match.article}`);
    continue;
  }
  const crest = match.crest ? crestOf(match.crest) : undefined;
  if (match.crest && !crest) console.log(`SIN ESCUDO: ${match.crest}`);
  teams.push({
    id: match.id,
    name: match.name,
    nation: match.nation,
    year: match.year,
    season: season || undefined,
    source: `https://en.wikipedia.org/wiki/${encodeURIComponent(match.article.replace(/ /g, '_'))}`,
    logo: crest?.logo,
    colors: match.colors,
    players: lineup.map((p) => ({ name: p.name, place: p.place, number: p.number, legend: legendOf.get(p.article) })),
  });
}

await writeFile(OUT, `${JSON.stringify({ generated: new Date().toISOString().slice(0, 10), teams }, null, 1)}\n`);
for (const team of teams) console.log(`${team.id.padEnd(16)} ${team.players.map((p) => `${p.place} ${p.name}${p.legend ? '*' : ''}`).join(', ')}`);
