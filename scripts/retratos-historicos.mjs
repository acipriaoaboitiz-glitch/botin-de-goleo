/*
 * Retratos de la lista pública de la UEFA de otras temporadas, para quien no tiene ninguno:
 * las leyendas y los ídolos retirados (de sus mejores años, en src/data/era-faces.json) y los
 * jugadores de las plantillas que jugaron en Europa hace poco (en src/data/portraits.json).
 * Solo se acepta si coinciden la fecha de nacimiento y alguna palabra del nombre; en LaLiga,
 * de la que no se tiene la fecha, el nombre entero. Ante dos candidatos, ninguno.
 * No descarga imágenes. Uso: npm run retratos-historicos
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const HEADERS = { 'User-Agent': 'retratos/1.0' };
const LEAGUES = ['eng.1', 'ita.1', 'ger.1', 'fra.1', 'tur.1', 'ksa.1'];
const CACHE = 'node_modules/.cache/botin-uefa';
/** Las temporadas recientes valen para quien juega hoy; las demás, para los retirados */
const RECENT = [2026, 2025];
const PAST_SEASONS = Array.from({ length: 25 }, (_, i) => 2025 - i);

const read = (path) => readFile(path, 'utf8').then(JSON.parse);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const words = (name) =>
  (name ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ı/g, 'i')
    .split(/[^a-z0-9]+/).filter((w) => w.length > 1);

await mkdir(CACHE, { recursive: true });

/** Los inscritos de una competición y temporada; se guardan para no volver a pedirlos. */
async function listed(competition, season) {
  const file = `${CACHE}/${competition}-${season}.json`;
  const saved = await read(file).catch(() => undefined);
  if (saved) return saved;
  const out = [];
  for (let offset = 0; ; offset += 500) {
    await sleep(900);
    const url = `https://comp.uefa.com/v2/players?competitionId=${competition}&seasonYear=${season}&phase=TOURNAMENT&limit=500&offset=${offset}`;
    const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(40_000) }).catch(() => undefined);
    // Temporadas que esa competición no tiene
    if (!response?.ok) break;
    const list = await response.json();
    for (const p of list) {
      if (!p.birthDate || !p.imageUrl?.endsWith(`/${p.id}.jpg`)) continue;
      out.push({ id: p.id, born: p.birthDate, name: `${p.internationalName} ${p.clubShirtName ?? ''} ${p.nationalShirtName ?? ''}`, full: p.internationalName, url: p.imageUrl, season });
    }
    if (list.length < 500) break;
  }
  if (out.length) await writeFile(file, JSON.stringify(out));
  return out;
}

const exists = async (url) => {
  const response = await fetch(url, { method: 'HEAD', headers: HEADERS, signal: AbortSignal.timeout(30_000) }).catch(() => undefined);
  // Las siluetas de relleno pesan casi nada
  return !!response?.ok && !!response.headers.get('content-type')?.startsWith('image/') && Number(response.headers.get('content-length') ?? 9999) > 4000;
};

const shares = (name, entry) => {
  const mine = words(name);
  return words(entry.name).some((w) => mine.includes(w));
};

/** La primera foto que exista de un mismo jugador, probando en el orden dado. Dos personas distintas: ninguna. */
async function pick(candidates) {
  if (!candidates.length || new Set(candidates.map((c) => c.id)).size > 1) return undefined;
  for (const c of candidates.slice(0, 6)) if (await exists(c.url)) return c;
  return undefined;
}

const index = await read('src/data/portraits.json');
const era = await read('src/data/era-faces.json');
const prime = await read('src/data/legends-prime.json');
const uefa = await read('src/data/faces-uefa.json');
const club = await read('src/data/faces-club.json');
const premier = await read('src/data/faces-eng.json');

/* ------------------------------------------------ Retirados */

const retired = [];
for (const [file, prefix] of [['legends', 'leg'], ['idols', 'ido']]) {
  for (const p of (await read(`src/data/${file}.json`)).players) {
    const key = `${prefix}:${p.id}`;
    if (!era[key]?.src && !(prefix === 'leg' && prime[p.id]) && !index.players[key] && p.born) retired.push({ key, name: p.name, born: p.born });
  }
}
console.log(`Retirados sin foto: ${retired.length}`);
const old = [];
for (const season of PAST_SEASONS) for (const competition of [1, 14, 3]) old.push(...(await listed(competition, season)));
console.log(`Fichas antiguas: ${old.length}`);
const byBorn = (list) => {
  const map = new Map();
  for (const e of list) map.set(e.born, [...(map.get(e.born) ?? []), e]);
  return map;
};
const oldBorn = byBorn(old);
let gotRetired = 0;
for (const p of retired) {
  const year = Number(p.born.slice(0, 4));
  // Con la pinta de sus mejores años: lo más cerca posible de los 27
  const found = await pick(
    (oldBorn.get(p.born) ?? []).filter((e) => shares(p.name, e)).sort((a, b) => Math.abs(a.season - year - 28) - Math.abs(b.season - year - 28)),
  );
  if (!found) continue;
  era[p.key] = { src: found.url };
  gotRetired++;
  console.log(`  ${p.name}: ${found.season}`);
}
console.log(`Retirados con foto nueva: ${gotRetired}`);
await writeFile('src/data/era-faces.json', `{\n${Object.entries(era).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n')}\n}\n`);

/* ------------------------------------------------ Plantillas */

const env = Object.fromEntries(
  (await Promise.all(['.env', '.env.local'].map((f) => readFile(f, 'utf8').catch(() => ''))))
    .join('\n').split(/\r?\n/).filter((l) => l.startsWith('VITE_'))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]),
);
const has = (id) => !!(uefa[id] || club[id] || premier[id] || index.players[`espn:${id}`]);
const squads = [];
for (const league of LEAGUES) {
  for (const p of (await read(`src/data/ligas/${league}.json`)).players) if (!has(p[0])) squads.push({ id: p[0], name: p[1], born: p[8], league });
}
if (env.VITE_SUPABASE_URL) {
  const key = env.VITE_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const response = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/botin_players`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_competition: 'esp.1' }),
  });
  if (response.ok) for (const p of await response.json()) if (p.active && !has(p.id)) squads.push({ id: p.id, name: p.name, league: 'esp.1' });
}
console.log(`Jugadores de las plantillas sin foto: ${squads.length}`);
const recent = [];
for (const season of RECENT) for (const competition of [1, 14, 2019]) recent.push(...(await listed(competition, season)));
console.log(`Fichas recientes: ${recent.length}`);
const recentBorn = byBorn(recent);
const recentName = new Map();
for (const e of recent) {
  const k = words(e.full).join(' ');
  recentName.set(k, [...(recentName.get(k) ?? []), e]);
}
const tally = {};
const matches = [];
for (const p of squads) {
  const list = p.born
    ? (recentBorn.get(p.born) ?? []).filter((e) => shares(p.name, e))
    : words(p.name).length > 1 ? recentName.get(words(p.name).join(' ')) ?? [] : [];
  if (list.length) matches.push([p, list.sort((a, b) => b.season - a.season)]);
}
for (let i = 0; i < matches.length; i += 8) {
  await Promise.all(
    matches.slice(i, i + 8).map(async ([p, list]) => {
      const found = await pick(list);
      if (!found) return;
      index.players[`espn:${p.id}`] = found.url;
      tally[p.league] = (tally[p.league] ?? 0) + 1;
    }),
  );
  await sleep(250);
}
// Se relee antes de escribir, por si otro script ha añadido algo mientras tanto
const fresh = await read('src/data/portraits.json');
fresh.players = { ...index.players, ...fresh.players };
await writeFile('src/data/portraits.json', `${JSON.stringify(fresh, null, 1)}\n`);
console.log('Plantillas con foto nueva:', JSON.stringify(tally));
