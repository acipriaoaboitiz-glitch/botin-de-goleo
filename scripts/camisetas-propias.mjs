/*
 * Camisetas puestas a mano. Guarda cada imagen en public/camisetas/ con el
 * identificador del club como nombre (por ejemplo ger.1-132.png para "ger.1:132",
 * o rma.png) y ejecuta `npm run camisetas-propias`. Úsalas solo si tienes
 * permiso. Además deja en camisetas-que-faltan.txt los clubes sin foto actual.
 */
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';

const read = (path) => readFile(path, 'utf8').then(JSON.parse);
const DIR = 'public/camisetas';
await mkdir(DIR, { recursive: true });

const own = {};
for (const file of await readdir(DIR)) {
  const found = /^(.+)\.(png|webp|jpe?g|svg)$/i.exec(file);
  // En los nombres de archivo no se pueden usar los dos puntos: van como guion
  if (found) own[found[1].replace(/^([a-z]{3}\.1)-/, '$1:')] = `./camisetas/${file}`;
}
await writeFile('src/data/camisetas-propias.json', `${JSON.stringify(own, null, 1)}\n`);

const { teams } = await read('src/data/portraits.json');
const old = (url) => {
  const stamp = Number(/(\d{10})(?:\.\w+)?$/.exec(url)?.[1]);
  return !!stamp && stamp * 1000 < Date.UTC(2026, 4, 1);
};
const clubs = [...(await readFile('src/data/teams.ts', 'utf8')).matchAll(/^\s*t\('(\w+)', '([^']*)'/gm)].map((m) => ['esp.1', m[1], m[2]]);
for (const code of ['eng.1', 'ita.1', 'ger.1', 'fra.1', 'tur.1', 'ksa.1']) {
  for (const x of (await read(`src/data/ligas/${code}.json`)).teams) clubs.push([code, x.id, x.name]);
}
const missing = clubs.filter(([, id]) => !own[id] && !(teams[id]?.jersey && !old(teams[id].jersey)));
await writeFile('camisetas-que-faltan.txt', `Liga\tNombre del archivo\tClub\n${missing.map(([code, id, name]) => `${code}\t${id.replace(':', '-')}.png\t${name}`).join('\n')}\n`);
console.log(`Camisetas a mano: ${Object.keys(own).length}. Sin foto actual: ${missing.length} de ${clubs.length}.`);
