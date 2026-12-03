/*
 * Retratos de las leyendas y de los jugadores más destacados de las otras ligas,
 * añadidos a src/data/portraits.json. Solo se acepta una foto si coinciden el
 * nombre y la fecha de nacimiento: mejor una camiseta que la cara de otro.
 * Va despacio por el límite de la fuente y se puede cortar y repetir: lo que no
 * tiene foto se apunta para no volver a preguntarlo (--repetir lo olvida).
 * Uso: npm run retratos-extra [jugadores por liga]
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const OUT = 'src/data/portraits.json';
const KEY = process.env.VITE_THESPORTSDB_KEY || '123';
const SPORTSDB = `https://www.thesportsdb.com/api/v1/json/${KEY}`;
const PER_LEAGUE = Number(process.argv[2] ?? 60);
const MISSES = 'node_modules/.cache/botin-sin-foto.json';
const LEAGUES = ['eng.1', 'ita.1', 'ger.1', 'fra.1', 'tur.1', 'ksa.1'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const read = (path) => readFile(path, 'utf8').then(JSON.parse);
const words = (name) =>
  name.replace(/\([^)]*\)/g, '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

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

/** Alguna palabra del nombre en común y la misma fecha de nacimiento. */
const same = (found, name, born) =>
  found.strSport === 'Soccer' && !!found.strCutout && found.dateBorn === born &&
  words(found.strPlayer ?? '').some((w) => words(name).includes(w));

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

// Los más destacados de cada liga, por turnos: si se corta, todas quedan parecidas
const tops = [];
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
for (let i = 0; i < PER_LEAGUE; i++) for (const list of tops) if (list[i]) wanted.push(list[i]);

const index = await read(OUT);
// Quien ya tiene foto oficial no hace falta buscarlo
const premier = await read('src/data/faces-eng.json').catch(() => ({}));
const misses = new Set(process.argv.includes('--repetir') ? [] : await read(MISSES).catch(() => []));
await mkdir('node_modules/.cache', { recursive: true });
let done = 0;
let found = 0;
for (const player of wanted) {
  done++;
  if (!index.players[player.key] && !premier[player.key.slice(5)] && !misses.has(player.key) && player.born) {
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
      if (player.key.startsWith('leg:')) console.log(`  sin foto: ${player.name}`);
    }
  }
  if (done % 20 === 0 || done === wanted.length) console.log(`${done}/${wanted.length}: ${found} nuevos`);
}
const have = wanted.filter((p) => index.players[p.key] || premier[p.key.slice(5)]).length;
console.log(`Con retrato: ${have} de ${wanted.length}`);
