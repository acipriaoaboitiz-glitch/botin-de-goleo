/*
 * Camisetas de los clubes de las otras seis ligas, añadidas a
 * src/data/portraits.json. Solo se acepta si coinciden el país y el nombre del
 * club: si no está claro, el equipo se queda con la camiseta dibujada.
 * Va despacio por el límite de la fuente. Uso: npm run camisetas-ligas
 */
import { readFile, writeFile } from 'node:fs/promises';

const OUT = 'src/data/portraits.json';
const KEY = process.env.VITE_THESPORTSDB_KEY || '123';
const SPORTSDB = `https://www.thesportsdb.com/api/v1/json/${KEY}`;
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const COUNTRIES = {
  'eng.1': ['England', 'Wales'],
  'ita.1': ['Italy'],
  'ger.1': ['Germany'],
  'fra.1': ['France', 'Monaco'],
  'tur.1': ['Turkey'],
  'ksa.1': ['Saudi Arabia', 'Saudi-Arabia'],
};
/** Siglas y palabras que unas fuentes ponen y otras no */
const FILLER = new Set(['fc', 'afc', 'cf', 'sc', 'ac', 'as', 'ss', 'us', 'ssc', 'sk', 'fk', 'sv', 'vfb', 'vfl', 'tsg', 'rc', 'ogc', 'aj', 'cp', 'club', 'calcio', 'de', 'the', '1', 'and']);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const read = (path) => readFile(path, 'utf8').then(JSON.parse);
const words = (name) =>
  name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ı/g, 'i')
    .split(/[^a-z0-9]+/).filter((w) => w && !FILLER.has(w));
const plain = (name) => words(name).join(' ');

async function ask(path) {
  for (let attempt = 0; attempt < 8; attempt++) {
    await sleep(2500);
    let wait = 95;
    try {
      const response = await fetch(`${SPORTSDB}/${path}`, { headers: { 'User-Agent': 'BotinDeGoleo/0.1' } });
      if (response.ok) return await response.json();
      wait = Number(response.headers.get('retry-after') ?? 90) + 5;
    } catch {
      /* se reintenta */
    }
    console.log(`  límite alcanzado, esperando ${wait} s...`);
    await sleep(wait * 1000);
  }
  return undefined;
}

const index = await read(OUT);
let found = 0;
let total = 0;
for (const [code, countries] of Object.entries(COUNTRIES)) {
  const data = await (await fetch(`${ESPN}/${code}/teams`)).json();
  for (const { team } of data.sports?.[0]?.leagues?.[0]?.teams ?? []) {
    const id = `${code}:${team.id}`;
    total++;
    if (index.teams[id]?.jersey) {
      found++;
      continue;
    }
    let match;
    for (const name of [...new Set([team.displayName, team.shortDisplayName].filter(Boolean))]) {
      const results = (await ask(`searchteams.php?t=${encodeURIComponent(name)}`))?.teams ?? [];
      match = results.find(
        (r) => r.strSport === 'Soccer' && countries.includes(r.strCountry) && r.strEquipment && r.strGender !== 'Female' &&
          [r.strTeam, ...String(r.strTeamAlternate ?? '').split(',')].some(
            (other) => plain(other) && (plain(other) === plain(team.displayName) || plain(other) === plain(name)),
          ),
      );
      if (match) break;
    }
    if (match) {
      const fresh = await read(OUT);
      fresh.teams[id] = index.teams[id] = { jersey: match.strEquipment, badge: match.strBadge ?? undefined };
      found++;
      await writeFile(OUT, `${JSON.stringify(fresh, null, 1)}\n`);
    } else console.log(`  sin camiseta: ${code} ${team.displayName}`);
  }
  console.log(`${code}: ${found} de ${total} hasta ahora`);
}
console.log(`Camisetas de otras ligas: ${found} de ${total}`);
