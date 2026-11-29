/*
 * Genera src/data/portraits.json con las direcciones de los retratos y las
 * camisetas (no descarga imágenes). Tarda unos 30 minutos por el límite de la
 * fuente. Uso: npm run retratos
 *
 * Cada retrato se guarda dos veces: con la ficha de Wikipedia (plantillas) y con
 * el número de ESPN (fantasy y juegos). Solo se acepta un retrato si el nombre y
 * el club coinciden, o el nombre y la fecha de nacimiento: es preferible una
 * camiseta a la cara de otra persona.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';

const OUT = 'src/data/portraits.json';
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1';
// ESPN rechaza identificadores propios: se le pide sin cabeceras
const plainFetch = globalThis.fetch;
globalThis.fetch = (url, options = {}) =>
  plainFetch(url, { ...options, headers: { 'User-Agent': 'BotinDeGoleo/0.1', ...options.headers } });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
const { loadClubs, matchByName } = await server.ssrLoadModule('/src/data/live/league.ts');
const { SPORTSDB, pickCutout, pickTeam } = await server.ssrLoadModule('/src/data/live/sportsdb.ts');
const { TEAMS, teamIdByName } = await server.ssrLoadModule('/src/data/teams.ts');
const { normalize } = await server.ssrLoadModule('/src/lib/core.ts');

const index = await readFile(OUT, 'utf8').then(JSON.parse).catch(() => ({ teams: {}, players: {} }));
const save = () => writeFile(OUT, `${JSON.stringify({ ...index, generated: new Date().toISOString().slice(0, 10) }, null, 1)}\n`);

async function ask(path) {
  for (let attempt = 0; attempt < 8; attempt++) {
    await sleep(2500);
    let wait = 95;
    try {
      const response = await fetch(`${SPORTSDB}/${path}`);
      if (response.ok) return await response.json();
      // La fuente dice cuánto esperar; insistir antes alarga el castigo
      wait = Number(response.headers.get('retry-after') ?? 90) + 5;
    } catch {
      /* se reintenta */
    }
    console.log(`  límite alcanzado, esperando ${wait} s...`);
    await sleep(wait * 1000);
  }
  return {};
}

const espn = async (path) => (await plainFetch(`${ESPN}/${path}`)).json();

const clubs = await loadClubs();
// Primero los más vistos
const FIRST = ['bar', 'rma', 'atm'];
const order = [...TEAMS].sort((a, b) => Number(FIRST.includes(b.id)) - Number(FIRST.includes(a.id)));

for (const team of order) {
  if (index.teams[team.id]?.jersey) continue;
  for (const name of [team.wiki, team.name, ...team.aliases]) {
    const found = pickTeam((await ask(`searchteams.php?t=${encodeURIComponent(name)}`)).teams ?? [], team.id);
    if (!found) continue;
    index.teams[team.id] = { jersey: found.strEquipment ?? undefined, badge: found.strBadge ?? undefined };
    break;
  }
}
await save();
console.log(`Camisetas: ${Object.keys(index.teams).length} equipos`);

// Plantillas actuales según ESPN, enlazadas con su ficha de Wikipedia
const espnTeams = (await espn('teams')).sports[0].leagues[0].teams.map((t) => t.team);
const players = [];
for (const team of order) {
  const source = espnTeams.find((t) => teamIdByName(t.displayName) === team.id);
  if (!source) continue;
  for (const athlete of (await espn(`teams/${source.id}/roster`)).athletes ?? []) {
    const wiki = matchByName(clubs[team.id].squad, athlete.displayName);
    players.push({ team: team.id, athlete, wiki });
  }
}

const remember = (p, url) => {
  index.players[`espn:${p.athlete.id}`] = url;
  if (p.wiki) index.players[p.wiki.id] = url;
};

// 1) Lo que ya se tenía
for (const p of players) {
  const known = index.players[`espn:${p.athlete.id}`] ?? (p.wiki && index.players[p.wiki.id]) ?? p.athlete.headshot?.href;
  if (known) remember(p, known);
}
await save();

const words = (name) => normalize(name.replace(/\([^)]*\)/g, '')).split(' ').filter((w) => w.length > 2);
/** Misma fecha de nacimiento y algún nombre en común: es él aunque la fuente lo tenga en su club anterior. */
const byBirth = (results, p, born) =>
  born &&
  results.find(
    (r) => r.strSport === 'Soccer' && r.strCutout && r.dateBorn === born &&
      words(r.strPlayer ?? '').some((w) => words(p.athlete.displayName).includes(w)),
  )?.strCutout;

// 2) Lo que falta
const missing = players.filter((p) => !index.players[`espn:${p.athlete.id}`]);
console.log(`Faltan ${missing.length} de ${players.length}`);
let done = 0;
let hits = 0;
for (const p of missing) {
  const born = p.athlete.dateOfBirth?.slice(0, 10);
  const names = [...new Set([p.athlete.displayName, (p.wiki?.title ?? '').replace(/\s*\([^)]*\)/g, '')])].filter(Boolean);
  for (const name of names) {
    const results = (await ask(`searchplayers.php?p=${encodeURIComponent(name)}`)).player ?? [];
    const url = pickCutout(results, { name: p.athlete.displayName, team: p.team }) || byBirth(results, p, born);
    if (!url) continue;
    remember(p, url);
    hits++;
    break;
  }
  if (++done % 10 === 0) {
    await save();
    console.log(`${done}/${missing.length}: ${hits} nuevos`);
  }
}
await save();

const total = players.filter((p) => index.players[`espn:${p.athlete.id}`]).length;
console.log(`Con retrato: ${total} de ${players.length}`);
await server.close();
process.exit(0);
