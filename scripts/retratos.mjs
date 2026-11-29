/*
 * Genera src/data/portraits.json con las direcciones de los retratos y las
 * camisetas (no descarga imágenes). Tarda unos 20 minutos por el límite de la
 * fuente. Uso: npm run retratos
 */
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';

const OUT = 'src/data/portraits.json';
const plainFetch = globalThis.fetch;
globalThis.fetch = (url, options = {}) =>
  plainFetch(url, { ...options, headers: { 'User-Agent': 'BotinDeGoleo/0.1', ...options.headers } });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom' });
const { loadClubs } = await server.ssrLoadModule('/src/data/live/league.ts');
const { SPORTSDB, pickCutout, pickTeam } = await server.ssrLoadModule('/src/data/live/sportsdb.ts');
const { TEAMS } = await server.ssrLoadModule('/src/data/teams.ts');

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

const clubs = await loadClubs();

// Primero las camisetas de los 20 equipos; luego los retratos, empezando por los más vistos
const FIRST = ['bar', 'rma', 'atm'];
const order = [...TEAMS].sort((a, b) => Number(FIRST.includes(b.id)) - Number(FIRST.includes(a.id)));
const ids = {};

for (const team of order) {
  let found;
  for (const name of [team.wiki, team.name, ...team.aliases]) {
    found = pickTeam((await ask(`searchteams.php?t=${encodeURIComponent(name)}`)).teams ?? [], team.id);
    if (found) break;
  }
  if (!found) {
    console.log(`${team.name}: equipo no encontrado`);
    continue;
  }
  ids[team.id] = found.idTeam;
  index.teams[team.id] = { jersey: found.strEquipment ?? undefined, badge: found.strBadge ?? undefined };
  await save();
}
console.log(`Camisetas: ${Object.keys(index.teams).length} equipos`);

for (const team of order) {
  const roster = ids[team.id] ? ((await ask(`lookup_all_players.php?id=${ids[team.id]}`)).player ?? []) : [];
  let hits = 0;
  for (const player of clubs[team.id].squad) {
    if (index.players[player.id]) {
      hits++;
      continue;
    }
    let cutout = pickCutout(roster, player);
    const names = [...new Set([player.name, (player.title ?? '').replace(/\s*\([^)]*\)/g, '')])].filter(Boolean);
    for (const name of names) {
      if (cutout) break;
      cutout = pickCutout((await ask(`searchplayers.php?p=${encodeURIComponent(name)}`)).player ?? [], player);
    }
    if (cutout) {
      index.players[player.id] = cutout;
      hits++;
      if (hits % 5 === 0) await save();
    }
  }
  console.log(`${team.name}: ${hits}/${clubs[team.id].squad.length} retratos`);
  await save();
}

console.log(`Total: ${Object.keys(index.players).length} retratos, ${Object.keys(index.teams).length} equipos`);
await server.close();
process.exit(0);
