/*
 * El puesto concreto de cada jugador (lateral derecho, mediocentro defensivo, extremo
 * izquierdo…) para el draft, leído de la ficha de la Wikipedia en inglés y completado con
 * la lista pública de la UEFA. Genera src/data/positions.json: número de ESPN → puestos.
 * Una ficha solo vale si coincide la fecha de nacimiento o, en LaLiga (de la que no se
 * tiene), el club actual. Va despacio. Uso: npm run posiciones
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { positionsFor, splitPositions } from '../src/logic/positionLabels.js';

const OUT = 'src/data/positions.json';
/** Lo ya leído, para que otra pasada siga donde se quedó */
const CACHE = 'node_modules/.cache/posiciones.json';
const API = 'https://en.wikipedia.org/w/api.php';
const HEADERS = { 'User-Agent': 'BotinDeGoleo/0.1' };
const OTHERS = ['eng.1', 'ita.1', 'ger.1', 'fra.1', 'tur.1', 'ksa.1'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const env = Object.fromEntries(
  (await Promise.all(['.env', '.env.local'].map((f) => readFile(f, 'utf8').catch(() => ''))))
    .join('\n').split(/\r?\n/).filter((l) => l.startsWith('VITE_'))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]),
);

async function ours() {
  const key = env.VITE_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const response = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/botin_players`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_competition: 'esp.1' }),
  });
  if (!response.ok) throw new Error(`Jugadores de LaLiga: ${response.status}`);
  const teams = new Map([...(await readFile('src/data/teams.ts', 'utf8')).matchAll(/\bt\('(\w+)', '[^']*', '([^']*)'/g)].map((m) => [m[1], m[2]]));
  const out = (await response.json()).map((p) => ({ id: p.id, name: p.name, line: p.position, club: teams.get(p.team) }));
  for (const league of OTHERS) {
    const data = JSON.parse(await readFile(`src/data/ligas/${league}.json`, 'utf8'));
    const clubs = new Map(data.teams.map((x) => [x.id, x.name]));
    out.push(...data.players.map((p) => ({ id: p[0], name: p[1], club: clubs.get(p[2]), line: p[3], born: p[8] })));
  }
  return out;
}

async function uefaDetail() {
  const all = new Map();
  for (const competition of [1, 14, 2019]) {
    for (let offset = 0; ; offset += 500) {
      await sleep(1500);
      const response = await fetch(`https://comp.uefa.com/v2/players?competitionId=${competition}&seasonYear=2027&phase=TOURNAMENT&limit=500&offset=${offset}`, { headers: HEADERS });
      if (!response.ok) throw new Error(`UEFA ${competition}: ${response.status}`);
      const list = await response.json();
      for (const p of list) if (!all.has(String(p.id))) all.set(String(p.id), p.detailedFieldPosition);
      if (list.length < 500) break;
    }
  }
  return all;
}

async function api(params) {
  for (let attempt = 0; ; attempt++) {
    // La Wikipedia limita a quien pregunta deprisa: una petición cada pocos segundos
    await sleep(4000);
    const response = await fetch(`${API}?${new URLSearchParams({ format: 'json', formatversion: '2', maxlag: '5', ...params })}`, { headers: HEADERS });
    if (response.ok) {
      const data = await response.json();
      if (data.error?.code !== 'maxlag') return data;
    } else if (response.status !== 429 && response.status < 500) {
      throw new Error(`Wikipedia: ${response.status}`);
    }
    if (attempt > 20) throw new Error('Wikipedia no responde');
    // Si pide un tiempo de espera, se respeta, y cada vez se espera más
    const asked = Number(response.headers.get('retry-after')) || 0;
    const wait = Math.max(asked, Math.min(300, 30 * (attempt + 1)));
    console.log(`  Wikipedia pide esperar (${response.status}): ${wait} s`);
    await sleep(wait * 1000);
  }
}

/** Las introducciones de hasta 50 artículos, por el título pedido (siguiendo redirecciones). */
async function pages(titles) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 40) {
    const batch = titles.slice(i, i + 40);
    const texts = new Map();
    const moved = new Map();
    let more = {};
    do {
      const data = await api({ action: 'query', prop: 'revisions', rvslots: 'main', rvprop: 'content', rvsection: '0', redirects: '1', titles: batch.join('|'), ...more });
      for (const step of [...(data.query?.normalized ?? []), ...(data.query?.redirects ?? [])]) moved.set(step.from, step.to);
      for (const page of data.query?.pages ?? []) {
        const text = page.revisions?.[0]?.slots?.main?.content;
        if (text) texts.set(page.title, text);
      }
      more = data.continue;
    } while (more);
    for (const asked of batch) {
      let title = asked;
      for (let hop = 0; hop < 3 && moved.has(title); hop++) title = moved.get(title);
      if (texts.has(title)) out.set(asked, texts.get(title));
    }
  }
  return out;
}

const field = (text, name) =>
  text.match(new RegExp(`\\n\\s*\\|\\s*${name}\\s*=([\\s\\S]*?)(?=\\n\\s*\\|\\s*[A-Za-z_][\\w ]*=|\\n\\}\\})`))?.[1]?.trim();

/** El campo «position» si la ficha es de ese jugador. */
function read(player, text) {
  if (!/\{\{\s*Infobox football biography/i.test(text)) return undefined;
  const position = field(text, 'position');
  if (!position) return undefined;
  if (player.born) {
    const date = field(text, 'birth_date') ?? '';
    const parts = date.replace(/\b(df|mf)\s*=\s*\w+/g, '').match(/(\d{4})\s*\|\s*(\d{1,2})\s*\|\s*(\d{1,2})/);
    if (!parts) return undefined;
    const born = `${parts[1]}-${parts[2].padStart(2, '0')}-${parts[3].padStart(2, '0')}`;
    return born === player.born ? position : undefined;
  }
  const club = norm(player.club);
  // La ficha lo escribe de dos maneras
  const current = norm((field(text, 'current_club') ?? field(text, 'currentclub') ?? '').replace(/\[\[|\]\]|\|/g, ' '));
  return club && current.includes(club) ? position : undefined;
}

const players = await ours();
console.log(`${players.length} jugadores`);
const found = new Map(Object.entries(await readFile(CACHE, 'utf8').then(JSON.parse).catch(() => ({}))));
if (found.size) console.log(`De antes: ${found.size}`);
const faces = JSON.parse(await readFile('src/data/faces-uefa.json', 'utf8'));
let uefa = new Map();

/** Guarda lo que se sabe hasta ahora */
async function save() {
  await mkdir('node_modules/.cache', { recursive: true });
  await writeFile(CACHE, JSON.stringify(Object.fromEntries(found)));
  const out = {};
  for (const p of players) {
    const wiki = found.has(p.id) ? splitPositions(found.get(p.id)) : [];
    const detail = faces[p.id] ? uefa.get(String(faces[p.id])) : undefined;
    if (wiki.length || detail) out[p.id] = positionsFor(p.line, wiki, detail);
  }
  const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => Number(a) - Number(b)));
  await writeFile(OUT, `${JSON.stringify(sorted)}
`);
  console.log(`Guardado: ${found.size} con ficha en la Wikipedia, ${Object.keys(out).length} de ${players.length} con puesto`);
}

try {
  uefa = await uefaDetail();
} catch (error) {
  console.log(`Sin la lista de la UEFA: ${error.message}`);
}

await save();

const attempt = async (list, titleOf) => {
  const wanted = list.filter((p) => !found.has(p.id) && titleOf(p));
  for (let start = 0; start < wanted.length; start += 40) {
    const group = wanted.slice(start, start + 40);
    const got = await pages([...new Set(group.map(titleOf))]);
    for (const p of group) {
      const text = got.get(titleOf(p));
      const position = text && read(p, text);
      if (position) found.set(p.id, position);
    }
    // Se guarda a menudo: si algo se corta, no se pierde lo leído
    if ((start / 40) % 5 === 4 || start + 40 >= wanted.length) {
      console.log(`  ${start + group.length}/${wanted.length}`);
      await save();
    }
  }
  console.log(`Identificados: ${found.size}`);
};
const safe = (name) => name.replace(/[[]{}|#<>]/g, '').trim();
// Primero quienes juegan en Europa y los de LaLiga, que son los que más salen
players.sort((a, b) => Number(!!faces[b.id]) - Number(!!faces[a.id]) || Number(!!a.born) - Number(!!b.born));
await attempt(players, (p) => safe(p.name));
await attempt(players, (p) => `${safe(p.name)} (footballer)`);
await attempt(players, (p) => p.born && `${safe(p.name)} (footballer, born ${p.born.slice(0, 4)})`);

// Los que se llaman distinto en la Wikipedia: se buscan uno a uno y se comprueban igual.
// Primero quienes no tienen ningún dato
const unknown = (p) => !(faces[p.id] && uefa.get(String(faces[p.id])));
const missing = players.filter((p) => !found.has(p.id)).sort((a, b) => Number(unknown(b)) - Number(unknown(a)) || Number(!!a.born) - Number(!!b.born));
console.log(`Buscando ${missing.length} uno a uno…`);
for (let start = 0; start < missing.length; start += 20) {
  const group = missing.slice(start, start + 20);
  const candidates = new Map();
  for (const p of group) {
    await sleep(900);
    const data = await api({ action: 'query', list: 'search', srsearch: `${safe(p.name)} footballer ${p.born ? p.born.slice(0, 4) : p.club ?? ''}`, srlimit: '3' });
    candidates.set(p.id, (data.query?.search ?? []).map((r) => r.title));
  }
  const texts = await pages([...new Set([...candidates.values()].flat())]);
  for (const p of group) {
    const mine = norm(p.name).split(' ');
    for (const title of candidates.get(p.id)) {
      // Además de la ficha, el título tiene que llevar alguna palabra de su nombre
      if (!norm(title).split(' ').some((w) => mine.includes(w))) continue;
      const position = texts.has(title) && read(p, texts.get(title));
      if (position) {
        found.set(p.id, position);
        break;
      }
    }
  }
  console.log(`  ${start + group.length}/${missing.length}`);
  await save();
}
console.log('Terminado');
