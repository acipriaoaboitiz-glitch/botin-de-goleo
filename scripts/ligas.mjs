/*
 * Genera src/data/ligas/{liga}.json con los equipos y las plantillas de las seis
 * ligas que no son LaLiga, para los minijuegos. Es una foto del día en que se
 * ejecuta. Uso: npm run ligas
 */
import { mkdir, writeFile } from 'node:fs/promises';

const OUT = 'src/data/ligas';
const SITE = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
const LEAGUES = ['eng.1', 'ita.1', 'ger.1', 'fra.1', 'tur.1', 'ksa.1'];
const ROLES = { G: 'POR', D: 'DEF', M: 'MED', F: 'DEL' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url);
    if (response.ok) return response.json();
    if (attempt >= 3) throw new Error(`ESPN respondió ${response.status} a ${url}`);
    await sleep(5000);
  }
}

const hex = (color, fallback) => (/^#?[0-9a-f]{6}$/i.test(color ?? '') ? `#${color.replace('#', '')}` : fallback);

await mkdir(OUT, { recursive: true });
const seen = new Set();
for (const code of LEAGUES) {
  // Los equipos de la tabla: la lista general a veces trae descendidos
  const standings = await get(`https://site.api.espn.com/apis/v2/sports/soccer/${code}/standings`);
  const ids = standings.children[0].standings.entries.map((e) => e.team.id);
  const teams = [];
  const players = [];
  for (const id of ids) {
    const { team, athletes = [] } = await get(`${SITE}/${code}/teams/${id}/roster`);
    const info = await get(`${SITE}/${code}/teams/${id}`).then((d) => d.team);
    const long = info.displayName ?? team.displayName;
    teams.push({
      id: `${code}:${id}`,
      name: long.length > 14 ? (info.shortDisplayName ?? long) : long,
      code: info.abbreviation ?? long.slice(0, 3).toUpperCase(),
      colors: [hex(info.color, '#334155'), hex(info.alternateColor, '#64748b')],
      logo: info.logos?.[0]?.href,
    });
    for (const a of athletes) {
      if (!a.id || !a.displayName || seen.has(a.id)) continue;
      seen.add(a.id);
      const stat = (category, name) =>
        a.statistics?.splits?.categories?.find((c) => c.name === category)?.stats?.find((s) => s.name === name)?.value ?? 0;
      players.push([
        a.id, a.displayName, `${code}:${id}`, ROLES[a.position?.abbreviation] ?? 'MED', Number(a.jersey) || null,
        a.citizenship ?? null, stat('general', 'appearances'), stat('offensive', 'totalGoals'), a.dateOfBirth?.slice(0, 10) ?? null,
      ]);
    }
    await sleep(150);
  }
  await writeFile(`${OUT}/${code}.json`, `${JSON.stringify({ generated: new Date().toISOString().slice(0, 10), teams, players })}\n`);
  console.log(`${code}: ${teams.length} equipos, ${players.length} jugadores, ${players.filter((p) => p[6]).length} con partidos`);
}
