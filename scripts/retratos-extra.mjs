/*
 * Retratos de quien todavía no tiene ninguno: leyendas, ídolos y los jugadores de las
 * siete ligas, añadidos a src/data/portraits.json. Solo se acepta una foto si coinciden
 * el nombre y la fecha de nacimiento: mejor una camiseta que la cara de otro.
 * Va despacio por el límite de la fuente y se puede cortar y repetir: lo que no
 * tiene foto se apunta para no volver a preguntarlo (--repetir lo olvida).
 * Uso: npm run retratos-extra [jugadores por liga; sin número, todos]
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const OUT = 'src/data/portraits.json';
const KEY = process.env.VITE_THESPORTSDB_KEY || '123';
const SPORTSDB = `https://www.thesportsdb.com/api/v1/json/${KEY}`;
const PER_LEAGUE = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? Infinity);
const MISSES = 'node_modules/.cache/botin-sin-foto.json';
const LEAGUES = ['eng.1', 'ita.1', 'ger.1', 'fra.1', 'tur.1', 'ksa.1'];
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1';
/** En LaLiga, primero los más vistos */
const FIRST = ['Barcelona', 'Real Madrid', 'Atlético Madrid'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const read = (path) => readFile(path, 'utf8').then(JSON.parse);
const words = (name) =>
  (name ?? '').replace(/\([^)]*\)/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ı/g, 'i')
    .split(/[^a-z0-9]+/).filter(Boolean);

async function ask(path) {
  for (let attempt = 0; attempt < 8; attempt++) {
    await sleep(2100);
    let wait = 65;
    try {
      const response = await fetch(`${SPORTSDB}/${path}`, { headers: { 'User-Agent': 'retratos/1.0' }, signal: AbortSignal.timeout(30_000) });
      if (response.ok) return await response.json();
      wait = Number(response.headers.get('retry-after') ?? 60) + 5;
    } catch {
      /* se reintenta */
    }
    console.log(`  límite alcanzado, esperando ${wait} s...`);
    await sleep(wait * 1000);
  }
  return undefined;
}

/** Alguna palabra del nombre en común y la misma fecha de nacimiento. */
const same = (found, name, born) =>
  found.strSport === 'Soccer' && !!found.strCutout && found.dateBorn === born &&
  words(found.strPlayer).some((w) => words(name).includes(w));

const legends = await read('src/data/legends.json');
/** Cómo llama la fuente a algunas leyendas. La fecha de nacimiento se sigue exigiendo. */
const ALSO = {
  ronaldo: ['Ronaldo'], pele: ['Pele'], xavi: ['Xavi'], raul: ['Raul'], distefano: ['Di Stefano'],
  guti: ['Jose Maria Gutierrez'], joaquin: ['Joaquin'], morientes: ['Morientes'], ginola: ['Ginola'], voller: ['Rudi Voller'], litmanen: ['Litmanen'], zola: ['Zola'], suker: ['Suker'], veron: ['Juan Veron', 'Veron'],
  nedved: ['Nedved'], riquelme: ['Riquelme'], makelele: ['Makelele'], forlan: ['Forlan'], park: ['Ji-Sung Park'],
};
const wanted = legends.players.map((p) => ({ key: `leg:${p.id}`, name: p.name, born: p.born, also: ALSO[p.id] }));
const idols = await read('src/data/idols.json').catch(() => ({ players: [] }));
wanted.push(...idols.players.map((p) => ({ key: `ido:${p.id}`, name: p.name, born: p.born, also: ALSO[p.id] })));

/** LaLiga no está en los ficheros de ligas: las plantillas se piden a ESPN, que rechaza identificadores propios. */
async function spain() {
  const espn = async (path) => (await fetch(`${ESPN}/${path}`, { signal: AbortSignal.timeout(30_000) })).json();
  const teams = (await espn('teams')).sports[0].leagues[0].teams.map((t) => t.team);
  teams.sort((a, b) => Number(FIRST.includes(b.displayName)) - Number(FIRST.includes(a.displayName)));
  const out = [];
  for (const team of teams) {
    for (const a of (await espn(`teams/${team.id}/roster`)).athletes ?? []) {
      out.push({ key: `espn:${a.id}`, name: a.displayName, born: a.dateOfBirth?.slice(0, 10) });
    }
  }
  return out;
}

// Los más destacados de cada liga, por turnos: si se corta, todas quedan parecidas
const tops = [(await spain()).slice(0, PER_LEAGUE)];
for (const code of LEAGUES) {
  const { players } = await read(`src/data/ligas/${code}.json`);
  tops.push(
    players
      .filter((p) => p[8])
      .sort((a, b) => b[7] * 3 + b[6] - (a[7] * 3 + a[6]))
      .slice(0, PER_LEAGUE)
      .map((p) => ({ key: `espn:${p[0]}`, name: p[1], born: p[8] })),
  );
}
const longest = Math.max(...tops.map((list) => list.length));
for (let i = 0; i < longest; i++) for (const list of tops) if (list[i]) wanted.push(list[i]);

const index = await read(OUT);
// Quien ya tiene foto oficial no hace falta buscarlo
const [uefa, club, premier, era, prime] = await Promise.all(
  ['faces-uefa', 'faces-club', 'faces-eng', 'era-faces', 'legends-prime'].map((f) => read(`src/data/${f}.json`).catch(() => ({}))),
);
const has = (key) => {
  const id = key.slice(key.indexOf(':') + 1);
  if (key.startsWith('espn:')) return !!(index.players[key] || uefa[id] || club[id] || premier[id]);
  return !!(index.players[key] || era[key]?.src || (key.startsWith('leg:') && prime[id]));
};
const misses = new Set(process.argv.includes('--repetir') ? [] : await read(MISSES).catch(() => []));
await mkdir('node_modules/.cache', { recursive: true });
const pending = wanted.filter((p) => !has(p.key) && !misses.has(p.key) && p.born);
console.log(`Por buscar: ${pending.length}`);
let done = 0;
let found = 0;
for (const player of pending) {
  done++;
  let match;
  let answered = true;
  for (const name of [player.name, ...(player.also ?? [])]) {
    const data = await ask(`searchplayers.php?p=${encodeURIComponent(name)}`);
    if (!data) answered = false;
    match = (data?.player ?? []).find((r) => same(r, player.name, player.born));
    if (match) break;
  }
  if (match) {
    found++;
    // Se relee antes de escribir, por si otro script ha añadido algo mientras tanto
    const fresh = await read(OUT);
    fresh.players[player.key] = index.players[player.key] = match.strCutout;
    await writeFile(OUT, `${JSON.stringify(fresh, null, 1)}\n`);
  } else if (answered) {
    misses.add(player.key);
    await writeFile(MISSES, JSON.stringify([...misses]));
    if (!player.key.startsWith('espn:')) console.log(`  sin foto: ${player.name}`);
  }
  if (done % 20 === 0 || done === pending.length) console.log(`${done}/${pending.length}: ${found} nuevos`);
}
console.log(`Con retrato: ${wanted.filter((p) => has(p.key)).length} de ${wanted.length}`);
