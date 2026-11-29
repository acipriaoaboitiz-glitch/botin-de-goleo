/*
 * Retratos oficiales de la Premier League, tomados de los datos públicos de su
 * juego de fantasy. Genera src/data/faces-eng.json: número de ESPN → código de la
 * foto (no descarga imágenes). Solo se acepta si coinciden la fecha de
 * nacimiento y alguna palabra del nombre. Uso: npm run retratos-premier
 */
import { readFile, writeFile } from 'node:fs/promises';

const HEADERS = { 'User-Agent': 'BotinDeGoleo/0.1' };
const FPL = 'https://fantasy.premierleague.com/api/bootstrap-static/';
const PHOTO = 'https://resources.premierleague.com/premierleague25/photos/players/110x140';
const OUT = 'src/data/faces-eng.json';

const words = (name) =>
  name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/ø/g, 'o').replace(/ß/g, 'ss').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ı/g, 'i')
    .split(/[^a-z0-9]+/).filter((w) => w.length > 1);

const { elements } = await (await fetch(FPL, { headers: HEADERS })).json();
const { players } = JSON.parse(await readFile('src/data/ligas/eng.1.json', 'utf8'));

const byBirth = new Map();
for (const e of elements) {
  if (!e.birth_date) continue;
  byBirth.set(e.birth_date, [...(byBirth.get(e.birth_date) ?? []), e]);
}

const matches = [];
for (const [id, name, , , , , , , born] of players) {
  const mine = words(name);
  const found = (byBirth.get(born) ?? []).filter((e) =>
    words(`${e.first_name} ${e.second_name} ${e.web_name}`).some((w) => mine.includes(w)),
  );
  // Dos candidatos serían una duda: mejor sin foto
  if (found.length === 1) matches.push([id, found[0].code]);
}

const faces = {};
for (let i = 0; i < matches.length; i += 8) {
  await Promise.all(
    matches.slice(i, i + 8).map(async ([id, code]) => {
      const response = await fetch(`${PHOTO}/${code}.png`, { method: 'HEAD', headers: HEADERS });
      if (response.ok) faces[id] = code;
    }),
  );
}

const sorted = Object.fromEntries(Object.entries(faces).sort(([a], [b]) => Number(a) - Number(b)));
await writeFile(OUT, `${JSON.stringify(sorted)}\n`);
console.log(`Premier: ${players.length} jugadores, ${matches.length} identificados, ${Object.keys(faces).length} con foto`);
