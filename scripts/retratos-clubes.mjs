/*
 * Retratos de esta temporada tomados de la web oficial de algunos clubes de
 * LaLiga. Genera src/data/faces-club.json: número de ESPN → dirección de la foto
 * (no descarga imágenes). Solo se usan clubes que publican la foto sin fondo, y
 * solo se acepta si señala a un único jugador de ese club (por el nombre o, donde
 * la web lo dice, por el dorsal y parte del nombre): ante la duda, se queda la
 * foto que ya había. Va despacio: una página cada tres segundos.
 * Uso: npm run retratos-clubes
 */
import { readFile, writeFile } from 'node:fs/promises';

const OUT = 'src/data/faces-club.json';
const HEADERS = { 'User-Agent': 'BotinDeGoleo/0.1' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const env = Object.fromEntries(
  (await Promise.all(['.env', '.env.local'].map((f) => readFile(f, 'utf8').catch(() => ''))))
    .join('\n').split(/\r?\n/).filter((l) => l.startsWith('VITE_'))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]),
);

/** Los jugadores de LaLiga según el servidor del juego. */
async function squads() {
  const key = env.VITE_SUPABASE_ANON_KEY ?? env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const response = await fetch(`${env.VITE_SUPABASE_URL}/rest/v1/rpc/botin_players`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_competition: 'esp.1' }),
  });
  if (!response.ok) throw new Error(`Jugadores: ${response.status}`);
  return response.json();
}

async function page(url) {
  await sleep(3000);
  const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(40_000) });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.text();
}

const words = (name) =>
  name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z]+/).filter(Boolean);

/** El único jugador al que señala el nombre, probando de la forma más completa a la más corta. */
function find(squad, label) {
  const key = words(label).join('');
  if (key.length < 3) return undefined;
  const ways = [
    (w) => [w.join('')],
    (w) => [w[0] + w.at(-1), w.slice(1).join('')],
    (w) => [w[0][0] + w.at(-1)],
    (w) => [w.at(-1)],
    (w) => [w[0]],
  ];
  for (const way of ways) {
    const found = squad.filter((p) => way(words(p.name)).includes(key));
    if (found.length) return found.length === 1 ? found[0] : undefined;
  }
  return undefined;
}

/**
 * Para las webs que dan dorsal y nombre completo: el dorsal y parte del nombre, o
 * el nombre entero. Solo vale si señala a un único jugador.
 */
function findWorn(squad, { names, number }) {
  const theirs = names.map(words);
  const part = new Set(theirs.flat().filter((w) => w.length > 1));
  const full = new Set(theirs.map((w) => w.join('')));
  const tries = [
    squad.filter((p) => number != null && p.number === number && words(p.name).some((w) => part.has(w))),
    squad.filter((p) => full.has(words(p.name).join(''))),
  ];
  const found = tries.find((list) => list.length);
  return found?.length === 1 ? found[0] : undefined;
}

/**
 * Elche y Levante comparten la plataforma de webs de LaLiga: los datos van en la
 * propia página y hay una copia pequeña de cada foto.
 */
async function platform(address) {
  const html = await page(address);
  const data = JSON.parse(html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)[1]);
  const out = [];
  const walk = (v) => {
    if (!v || typeof v !== 'object') return;
    if (!v.player?.nickname) return Object.values(v).forEach(walk);
    const url = v.image?.thumbnails?.xsmall;
    // Solo las subidas esta temporada y sin fondo
    if (url && /\/images\/2026\/(?:0[7-9]|1\d)\/.+\.png$/.test(url)) {
      out.push({ label: v.player.nickname, names: [v.player.name ?? '', v.player.nickname], number: v.shirtNumber, url });
    }
  };
  walk(data);
  return out;
}

const unique = (list) => [...new Map(list.map((x) => [x.url, x])).values()];

/** Cada web a su manera: devuelve parejas de nombre y foto de esta temporada. */
const CLUBS = {
  async bar() {
    const root = 'https://www.fcbarcelona.es';
    const squad = await page(`${root}/es/futbol/primer-equipo/jugadores`);
    const links = [...new Set([...squad.matchAll(/href="(\/es\/futbol\/primer-equipo\/jugadores\/\d+\/([a-z0-9-]+))"/g)].map((m) => `${m[1]} ${m[2]}`))];
    const out = [];
    for (const link of links) {
      const [path, slug] = link.split(' ');
      const html = await page(root + path);
      // El recorte sin fondo se llama "dorsal-Apellido.png"
      const cuts = [...new Set(html.match(/https:\/\/www\.fcbarcelona\.com\/photo-resources\/2026\/(?:0[7-9]|1\d)\/[^"' ?]+\/\d+-[^"' ?/]+\.png/g) ?? [])];
      const mine = cuts.filter((url) => words(url.split('/').pop().replace(/\.png$/, '')).some((w) => words(slug).includes(w)));
      if (mine.length === 1) out.push({ label: slug, url: `${mine[0]}?width=300&height=350` });
    }
    return out;
  },
  async val() {
    const html = await page('https://www.valenciacf.com/plantilla-primer-equipo');
    return [...html.matchAll(/\/public\/Image\/2026\/(?:[7-9]|1\d)\/([^"'/]+?)_Retrato\.(?:png|webp)/g)].map((m) => ({
      label: m[1].replace(/web(\d\d_\d\d)?|sinfondo|png|\d+|_/gi, ' ').trim(),
      url: `https://www.valenciacf.com${m[0]}`,
    }));
  },
  async osa() {
    const html = await page('https://www.osasuna.es/plantilla');
    return [...html.matchAll(/<img[^>]*src="(\/public\/Image\/2026\/(?:[7-9]|1\d)\/[^"]+_Retrato\.(?:png|webp))"[^>]*alt="([^"]+)"/g)]
      .map((m) => ({ label: m[2], url: `https://www.osasuna.es${m[1]}` }));
  },
  async rso() {
    const html = await page('https://www.realsociedad.eus/es/equipo/plantilla/real-sociedad');
    return [...html.matchAll(/https:\/\/cdn\.realsociedad\.eus\/\/Uploads\/jugadores\/([^"']+?)\.png/g)]
      .map((m) => ({ label: m[1].replace(/_\d+_|-/g, ' ').trim(), url: m[0] }));
  },
  elc: () => platform('https://www.elchecf.es/plantilla'),
  lev: () => platform('https://www.levanteud.com/plantilla'),
  async cel() {
    const html = await page('https://rccelta.es/equipos/primer-equipo/');
    return html.split('<article class="card-player').slice(1).flatMap((card) => {
      const number = card.match(/card-player__number">\s*(\d+)/)?.[1];
      const name = card.match(/card-player__name">([^<]+)/)?.[1];
      // Muchas fichas siguen con fotos de hace años: solo las subidas este verano
      const url = card.match(/src="(https:\/\/rccelta\.es\/app\/uploads\/2026\/(?:0[6-9]|1\d)\/[^"]+\.png)"/)?.[1];
      return name && url ? [{ label: name, names: [name], number: Number(number), url }] : [];
    });
  },
};

const players = await squads();
const faces = {};
for (const [team, read] of Object.entries(CLUBS)) {
  const squad = players.filter((p) => p.team === team);
  const found = new Map();
  const seen = unique(await read());
  for (const photo of seen) {
    const player = photo.names ? findWorn(squad, photo) : find(squad, photo.label);
    if (photo.names) console.log(`   ${photo.number} ${photo.label} -> ${player ? `${player.number} ${player.name}` : '(sin pareja)'}`);
    if (player) found.set(player.id, [...(found.get(player.id) ?? []), photo.url]);
  }
  let count = 0;
  for (const [id, urls] of found) {
    // Dos fotos para el mismo nombre serían una duda
    if (urls.length !== 1) continue;
    const url = encodeURI(urls[0]);
    const response = await fetch(url, { method: 'HEAD', headers: HEADERS });
    if (response.ok && response.headers.get('content-type')?.startsWith('image/')) {
      faces[id] = url;
      count++;
    }
  }
  console.log(`${team}: ${seen.length} fotos en la web, ${count} de ${squad.length} jugadores`);
}

const sorted = Object.fromEntries(Object.entries(faces).sort(([a], [b]) => Number(a) - Number(b)));
await writeFile(OUT, `${JSON.stringify(sorted, null, 1)}\n`);
console.log(`Total: ${Object.keys(faces).length}`);
