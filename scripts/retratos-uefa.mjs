/*
 * Retratos de esta temporada de los jugadores inscritos en la Champions, la Europa
 * League y la Conference, de la lista pública de la UEFA. Genera
 * src/data/faces-uefa.json: número de ESPN → número de la foto (no descarga imágenes).
 * Solo se acepta si el jugador está inscrito por el mismo club que en el juego y
 * además coinciden la fecha de nacimiento y el nombre o, en LaLiga (de la que no
 * se tiene la fecha), el nombre entero o el dorsal y parte del nombre.
 * Uso: npm run retratos-uefa
 */
import { readFile, writeFile } from 'node:fs/promises';

const OUT = 'src/data/faces-uefa.json';
const SEASON = 2027; // 2026-27
const PHOTO = `https://img.uefa.com/imgml/TP/players/1/${SEASON}/324x324`;
const HEADERS = { 'User-Agent': 'BotinDeGoleo/0.1' };
const LEAGUES = ['esp.1', 'eng.1', 'ita.1', 'ger.1', 'fra.1', 'tur.1', 'ksa.1'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Camiseta blanca que se funde con el fondo y sale mordida al recortar: se queda la foto anterior
const BADLY_CUT = new Set(['250176455']); // Marc Guiu

const env = Object.fromEntries(
  (await Promise.all(['.env', '.env.local'].map((f) => readFile(f, 'utf8').catch(() => ''))))
    .join('\n').split(/\r?\n/).filter((l) => l.startsWith('VITE_'))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]),
);

const words = (name) =>
  (name ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ı/g, 'i')
    .split(/[^a-z0-9]+/).filter((w) => w.length > 1);

/** Los jugadores del juego, con la fecha de nacimiento donde se tiene. */
async function ours() {
  const key = env.VITE_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const out = [];
  for (const league of LEAGUES) {
    const response = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/botin_players`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_competition: league }),
    });
    if (!response.ok) throw new Error(`Jugadores de ${league}: ${response.status}`);
    const born = league === 'esp.1'
      ? new Map()
      : new Map(JSON.parse(await readFile(`src/data/ligas/${league}.json`, 'utf8')).players.map((p) => [p[0], p[8]]));
    out.push(...(await response.json()).map((p) => ({ ...p, league, born: born.get(p.id) })));
  }
  return out;
}

/** Los inscritos en las tres competiciones; quien sale en dos se queda con la primera. */
async function theirs() {
  const all = new Map();
  for (const competition of [1, 14, 2019]) {
    for (let offset = 0; ; offset += 500) {
      await sleep(2000);
      const url = `https://comp.uefa.com/v2/players?competitionId=${competition}&seasonYear=${SEASON}&phase=TOURNAMENT&limit=500&offset=${offset}`;
      const response = await fetch(url, { headers: HEADERS });
      if (!response.ok) throw new Error(`UEFA ${competition}: ${response.status}`);
      const list = await response.json();
      for (const p of list) {
        if (all.has(p.id) || !p.imageUrl?.endsWith(`/${p.id}.jpg`)) continue;
        all.set(p.id, {
          id: p.id, born: p.birthDate, club: p.clubId, number: Number(p.clubJerseyNumber),
          full: words(p.internationalName), all: words(`${p.internationalName} ${p.clubShirtName ?? ''}`),
        });
      }
      if (list.length < 500) break;
    }
  }
  return [...all.values()];
}

const players = await ours();
const uefa = await theirs();
const byBorn = new Map();
for (const e of uefa) byBorn.set(e.born, [...(byBorn.get(e.born) ?? []), e]);
const byName = new Map();
for (const e of uefa) byName.set(e.full.join(' '), [...(byName.get(e.full.join(' ')) ?? []), e]);

const shares = (p, e) => e.all.some((w) => words(p.name).includes(w));
/** Coincidencia fuerte por sí sola: sirve para saber qué club de la UEFA es cada equipo. */
const sure = (p) => (p.born ? (byBorn.get(p.born) ?? []).filter((e) => shares(p, e)) : byName.get(words(p.name).join(' ')) ?? []);

const votes = new Map();
for (const p of players) {
  const found = sure(p);
  if (found.length !== 1) continue;
  const mine = votes.get(p.team) ?? new Map();
  mine.set(found[0].club, (mine.get(found[0].club) ?? 0) + 1);
  votes.set(p.team, mine);
}
const clubOf = new Map();
for (const [team, mine] of votes) {
  const [club, count] = [...mine].sort((a, b) => b[1] - a[1])[0];
  // Un par de homónimos no bastan para decir que un equipo juega en Europa
  if (count >= 5) clubOf.set(team, club);
}

const matches = new Map();
for (const p of players) {
  const club = clubOf.get(p.team);
  if (!club) continue;
  const squad = uefa.filter((e) => e.club === club);
  const mine = words(p.name);
  const tries = p.born
    ? [squad.filter((e) => e.born === p.born && shares(p, e))]
    : [
        squad.filter((e) => e.full.join(' ') === mine.join(' ')),
        squad.filter((e) => p.number != null && e.number === p.number && shares(p, e)),
        squad.filter((e) => e.full.length > 1 && mine.length > 1 && (e.full.every((w) => mine.includes(w)) || mine.every((w) => e.full.includes(w)))),
      ];
  const found = tries.find((list) => list.length);
  // Dos candidatos serían una duda: mejor sin foto
  if (found?.length === 1) matches.set(p.id, { player: p, photo: found[0].id });
}
// La misma foto para dos jugadores: ninguno
const used = new Map();
for (const { photo } of matches.values()) used.set(photo, (used.get(photo) ?? 0) + 1);

const faces = {};
const list = [...matches].filter(([, m]) => used.get(m.photo) === 1 && !BADLY_CUT.has(String(m.photo)));
const sizes = new Map();
for (let i = 0; i < list.length; i += 8) {
  await Promise.all(
    list.slice(i, i + 8).map(async ([id, { photo }]) => {
      const response = await fetch(`${PHOTO}/${photo}.jpg`, { method: 'HEAD', headers: HEADERS });
      if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) return;
      faces[id] = Number(photo);
      const size = response.headers.get('content-length');
      sizes.set(size, (sizes.get(size) ?? 0) + 1);
    }),
  );
  await sleep(250);
}

const sorted = Object.fromEntries(Object.entries(faces).sort(([a], [b]) => Number(a) - Number(b)));
await writeFile(OUT, `${JSON.stringify(sorted)}\n`);
for (const league of LEAGUES) {
  const all = players.filter((p) => p.league === league);
  const teams = new Set(all.filter((p) => faces[p.id]).map((p) => p.team));
  console.log(`${league}: ${all.filter((p) => faces[p.id]).length} de ${all.length} jugadores, ${teams.size} equipos`);
}
console.log(`Total: ${Object.keys(faces).length}. Equipos en Europa reconocidos: ${clubOf.size}`);
// Muchas fotos del mismo tamaño exacto delatarían una silueta de relleno
console.log('tamaños repetidos:', JSON.stringify([...sizes].filter(([, n]) => n > 4).slice(0, 5)));
