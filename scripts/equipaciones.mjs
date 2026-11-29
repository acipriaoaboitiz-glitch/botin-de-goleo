/*
 * Equipaciones de casa y visitante de las otras seis ligas, tal como las dibuja
 * la ficha de cada club en Wikipedia (colores y patrones). Los clubes salen del
 * artículo de la temporada y se casan por nombre con los de ESPN; si no está
 * claro, el equipo se queda sin ella. Uso: npm run equipaciones
 */
import { writeFile } from 'node:fs/promises';

const OUT = 'src/data/kits-2627.json';
const WIKI = 'https://en.wikipedia.org/w/api.php';
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const SEASONS = {
  'eng.1': '2026–27 Premier League',
  'ita.1': '2026–27 Serie A',
  'ger.1': '2026–27 Bundesliga',
  'fra.1': '2026–27 Ligue 1',
  'tur.1': '2026–27 Süper Lig',
  'ksa.1': '2026–27 Saudi Pro League',
};
const FILLER = new Set(['fc', 'afc', 'cf', 'sc', 'ac', 'as', 'ss', 'us', 'ssc', 'sk', 'fk', 'sv', 'vfb', 'vfl', 'tsg', 'rc', 'ogc', 'aj', 'cp', 'club', 'calcio', 'de', 'the', '1', 'and', 'sfc', 'f', 'c', 'a', 's', 'football', 'jk', 'bk']);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const words = (name) =>
  name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ı/g, 'i')
    .split(/[^a-z0-9]+/).filter((w) => w && !FILLER.has(w));
const plain = (name) => words(name).join(' ');

async function wiki(params) {
  const url = `${WIKI}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`;
  for (let attempt = 0; attempt < 6; attempt++) {
    const response = await fetch(url, { headers: { 'User-Agent': 'BotinDeGoleo/0.1' } });
    if (response.ok) {
      await sleep(1200);
      return response.json();
    }
    await sleep(1000 * (Number(response.headers.get('retry-after')) || 30) + 2000);
  }
  throw new Error('Wikipedia no responde');
}

/** Texto de varias páginas, siguiendo redirecciones: pedido -> {title, text}. */
async function pages(titles) {
  const out = {};
  for (let i = 0; i < titles.length; i += 20) {
    const group = titles.slice(i, i + 20);
    const data = await wiki({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: group.join('|') });
    const moved = new Map([...(data.query.normalized ?? []), ...(data.query.redirects ?? [])].map((r) => [r.from, r.to]));
    const byTitle = new Map(data.query.pages.map((p) => [p.title, p.revisions?.[0]?.slots?.main?.content ?? '']));
    for (const asked of group) {
      let title = asked;
      while (moved.has(title)) title = moved.get(title);
      out[asked] = { title, text: byTitle.get(title) ?? '' };
    }
  }
  return out;
}

/** Enlaces del artículo de la temporada: [artículo, texto que se ve]. */
const links = (text) =>
  [...text.matchAll(/\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/g)]
    .map((m) => [m[1].trim(), (m[2] ?? m[1]).trim()])
    .filter(([page]) => !/^(File|Image|Category):|season|stadium|arena|park\b/i.test(page));

const field = (text, name) => new RegExp(`^[ \\t]*\\|[ \\t]*${name}[ \\t]*=[ \\t]*([^|\\n<]*)`, 'mi').exec(text)?.[1].trim() ?? '';
const hex = (value) => {
  const found = /^#?([0-9a-f]{6})\b/i.exec(value);
  return found ? `#${found[1]}` : '';
};
const spec = (text, n) => ({
  la: field(text, `pattern_la${n}`),
  b: field(text, `pattern_b${n}`),
  ra: field(text, `pattern_ra${n}`),
  left: hex(field(text, `leftarm${n}`)),
  body: hex(field(text, `body${n}`)),
  right: hex(field(text, `rightarm${n}`)),
});
const files = (k) => ({
  la: k.la && `File:Kit left arm${k.la}.png`,
  b: k.b && `File:Kit body${k.b}.png`,
  ra: k.ra && `File:Kit right arm${k.ra}.png`,
});

const clubs = {};
let total = 0;
for (const [code, season] of Object.entries(SEASONS)) {
  const espn = await (await fetch(`${ESPN}/${code}/teams`)).json();
  const teams = (espn.sports?.[0]?.leagues?.[0]?.teams ?? []).map((t) => t.team);
  total += teams.length;
  const article = (await pages([season]))[season].text;
  const found = links(article);
  const wanted = new Map();
  for (const team of teams) {
    const names = [team.displayName, team.shortDisplayName, team.name, team.location].filter(Boolean).map(plain).filter(Boolean);
    const exact = found.find(([page, label]) => names.some((n) => n === plain(page) || n === plain(label)));
    if (exact) wanted.set(team.id, exact[0]);
    else console.log(`  sin artículo: ${code} ${team.displayName}`);
  }
  const texts = await pages([...new Set(wanted.values())]);
  for (const [id, page] of wanted) {
    const { title, text } = texts[page];
    // Solo fichas de club de fútbol con equipación propia
    if (!/\{\{\s*Infobox football club/i.test(text)) continue;
    const home = spec(text, 1);
    const away = spec(text, 2);
    if (!home.body) continue;
    clubs[`${code}:${id}`] = { page: title, home, away: away.body ? away : undefined };
  }
  console.log(`${code}: ${Object.keys(clubs).filter((k) => k.startsWith(code)).length} de ${teams.length}`);
}

// Direcciones de los dibujos de cada patrón
const names = [...new Set(Object.values(clubs).flatMap((c) => [c.home, c.away].filter(Boolean).flatMap((k) => Object.values(files(k)).filter(Boolean))))];
const urls = {};
for (let i = 0; i < names.length; i += 50) {
  const group = names.slice(i, i + 50);
  const data = await wiki({ action: 'query', prop: 'imageinfo', iiprop: 'url', titles: group.join('|') });
  const moved = new Map((data.query.normalized ?? []).map((r) => [r.to, r.from]));
  for (const p of data.query.pages) {
    const url = p.imageinfo?.[0]?.url;
    if (url) urls[moved.get(p.title) ?? p.title] = url.split('?')[0];
  }
}

const out = {};
for (const [id, club] of Object.entries(clubs)) {
  const entry = { page: club.page };
  for (const side of ['home', 'away']) {
    const k = club[side];
    if (!k) continue;
    const f = files(k);
    entry[side] = {
      left: k.left || k.body,
      body: k.body,
      right: k.right || k.body,
      la: urls[f.la],
      b: urls[f.b],
      ra: urls[f.ra],
    };
  }
  out[id] = entry;
}
await writeFile(OUT, `${JSON.stringify(out, null, 1)}\n`);
console.log(`Equipaciones: ${Object.keys(out).length} de ${total} clubes; con visitante ${Object.values(out).filter((c) => c.away).length}`);
