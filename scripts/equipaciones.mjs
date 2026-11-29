/*
 * Equipaciones de casa y visitante de las siete ligas, tal como las dibuja la
 * ficha de cada club en Wikipedia (colores y patrones). Los clubes de fuera salen
 * del artículo de la temporada y se casan por nombre con los de ESPN; los que no
 * casan solos van apuntados a mano en OVERRIDES. Los de LaLiga se leen de
 * src/data/teams.ts. Uso: npm run equipaciones
 */
import { readFile, writeFile } from 'node:fs/promises';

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

/** Artículo de cada club que no se puede casar solo por el nombre (comprobados a mano). */
const OVERRIDES = {
  'eng.1:357': 'Leeds United F.C.',
  'ita.1:105': 'Atalanta BC',
  'ita.1:111': 'Juventus FC',
  'ita.1:114': 'SSC Napoli',
  'ita.1:118': 'Udinese Calcio',
  'ger.1:122': '1. FC Köln',
  'ger.1:10388': 'SV Elversberg',
  'fra.1:175': 'RC Lens',
  'fra.1:273': 'FC Lorient',
  'fra.1:6851': 'Paris FC',
  'fra.1:170': 'ES Troyes AC',
  'tur.1:9078': 'Alanyaspor',
  'tur.1:132335': 'Amed S.F.K.',
  'tur.1:19267': 'Erzurumspor F.K.',
  'tur.1:436': 'Fenerbahçe S.K. (football)',
  'tur.1:432': 'Galatasaray S.K. (football)',
  'tur.1:20070': 'Gaziantep F.K.',
  'tur.1:789': 'Göztepe S.K.',
  'tur.1:7914': 'İstanbul Başakşehir F.K.',
  'tur.1:995': 'Kocaelispor',
  'tur.1:11429': 'Samsunspor',
  'tur.1:132334': 'Çorum F.K.',
  'ksa.1:13033': 'Al Fateh SC',
  'ksa.1:21827': 'Al-Fayha Club',
  'ksa.1:21964': 'Al-Hazem FC',
  'ksa.1:18459': 'Al Taawoun FC',
};

/** Fichas que solo traen la equipación en otra Wikipedia. */
const ELSEWHERE = { 'ksa.1:21833': ['de', 'Abha Club'] };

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
const add = (id, page, text) => {
  const home = spec(text, 1);
  const away = spec(text, 2);
  if (home.body || home.b) clubs[id] = { page, home, away: away.body || away.b ? away : undefined };
};

// LaLiga: los identificadores y artículos de la app
const teamsFile = await readFile('src/data/teams.ts', 'utf8');
const spain = [...teamsFile.matchAll(/^\s*t\('(\w+)', '[^']*', '([^']+)'/gm)].map((m) => [m[1], m[2]]);
total += spain.length;
const spainTexts = await pages(spain.map(([, title]) => title));
for (const [id, asked] of spain) add(id, spainTexts[asked].title, spainTexts[asked].text);
console.log(`esp.1: ${spain.filter(([id]) => clubs[id]).length} de ${spain.length}`);

for (const [code, season] of Object.entries(SEASONS)) {
  const espn = await (await fetch(`${ESPN}/${code}/teams`)).json();
  const teams = (espn.sports?.[0]?.leagues?.[0]?.teams ?? []).map((t) => t.team);
  total += teams.length;
  const article = (await pages([season]))[season].text;
  const found = links(article);
  const wanted = new Map();
  for (const team of teams) {
    const fixed = OVERRIDES[`${code}:${team.id}`];
    if (fixed) {
      wanted.set(team.id, fixed);
      continue;
    }
    const names = [team.displayName, team.shortDisplayName, team.name, team.location].filter(Boolean).map(plain).filter(Boolean);
    const exact = found.find(([page, label]) => names.some((n) => n === plain(page) || n === plain(label)));
    if (exact) wanted.set(team.id, exact[0]);
    else console.log(`  sin artículo: ${code} ${team.displayName}`);
  }
  const texts = await pages([...new Set(wanted.values())]);
  for (const [id, page] of wanted) {
    const { title, text } = texts[page];
    // Solo fichas de club de fútbol con equipación propia (las de OVERRIDES ya están miradas)
    if (!OVERRIDES[`${code}:${id}`] && !/\{\{\s*Infobox football club/i.test(text)) continue;
    add(`${code}:${id}`, title, text);
  }
  console.log(`${code}: ${Object.keys(clubs).filter((k) => k.startsWith(code)).length} de ${teams.length}`);
}

for (const [id, [lang, title]] of Object.entries(ELSEWHERE)) {
  const response = await fetch(`https://${lang}.wikipedia.org/w/index.php?title=${encodeURIComponent(title)}&action=raw`, { headers: { 'User-Agent': 'BotinDeGoleo/0.1' } });
  if (!response.ok) throw new Error(`No se pudo leer ${title} (${response.status})`);
  add(id, title, await response.text());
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
    // Sin color y sin dibujo no hay nada que enseñar
    if (!k.body && !urls[f.b]) continue;
    const body = k.body || '#ffffff';
    entry[side] = {
      left: k.left || body,
      body,
      right: k.right || body,
      la: urls[f.la],
      b: urls[f.b],
      ra: urls[f.ra],
    };
  }
  if (entry.home) out[id] = entry;
}
const ids = [...spain.map(([id]) => id)];
for (const code of Object.keys(SEASONS)) {
  const espn = await (await fetch(`${ESPN}/${code}/teams`)).json();
  ids.push(...espn.sports[0].leagues[0].teams.map((t) => `${code}:${t.team.id}`));
}
console.log('Sin equipación:', ids.filter((id) => !out[id]).join(', ') || 'ninguno');
await writeFile(OUT, `${JSON.stringify(out, null, 1)}\n`);
console.log(`Equipaciones: ${Object.keys(out).length} de ${total} clubes; con visitante ${Object.values(out).filter((c) => c.away).length}`);
