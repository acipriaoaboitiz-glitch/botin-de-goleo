/*
 * Lleva al servidor del juego los partidos, plantillas y actas reales.
 *
 * Corre en tu ordenador porque ESPN rechaza las peticiones desde el servidor.
 * Usa la clave BOTIN_ADMIN_KEY de `.env`: solo quien la tenga puede escribir resultados.
 *
 *   npm run sincronizar              una pasada completa
 *   npm run sincronizar -- --watch   sigue mirando (cada minuto si hay partido)
 *
 * Con `npm run dev` abierto ya se queda mirando solo.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { readSummary } from '../src/logic/stats.ts';

const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1';
const TEAMS = {
  83: 'bar', 85: 'cel', 86: 'rma', 87: 'rac', 88: 'esp', 89: 'rso', 90: 'dep', 93: 'ath', 94: 'val', 96: 'ala',
  97: 'osa', 99: 'mal', 101: 'ray', 102: 'vil', 243: 'sev', 244: 'bet', 1068: 'atm', 1538: 'lev', 2922: 'get', 3751: 'elc',
};
const SEASON = ['202608', '202609', '202610', '202611', '202612', '202701', '202702', '202703', '202704', '202705'];
const POSITIONS = { G: 'POR', D: 'DEF', M: 'MED', F: 'DEL' };
const ENV_FILE = fileURLToPath(new URL('../.env', import.meta.url));

export function readEnv() {
  const env = {};
  try {
    for (const line of readFileSync(ENV_FILE, 'utf8').split(/\r?\n/)) {
      const found = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
      if (found) env[found[1]] = found[2].trim();
    }
  } catch {
    /* sin .env no hay servidor */
  }
  return env;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function espn(path) {
  const response = await fetch(`${ESPN}/${path}`, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`ESPN ${response.status} en ${path}`);
  await wait(120);
  return response.json();
}

function server(env) {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_ANON_KEY: anon, BOTIN_ADMIN_KEY: key } = env;
  if (!url || !anon || !key) throw new Error('Faltan datos del servidor en .env');
  return async (name, args = {}) => {
    const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: anon, authorization: `Bearer ${anon}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_key: key, ...args }),
      signal: AbortSignal.timeout(60_000),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`Servidor ${response.status}: ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : null;
  };
}

/** Un partido de ESPN tal como lo guarda el servidor, o nada si no es de Primera. */
export function toMatch(event) {
  const competition = event.competitions?.[0];
  const side = (homeAway) => competition?.competitors?.find((c) => c.homeAway === homeAway);
  const home = side('home');
  const away = side('away');
  const ids = [TEAMS[home?.team?.id], TEAMS[away?.team?.id]];
  if (!ids[0] || !ids[1]) return undefined;
  const type = event.status?.type ?? {};
  const off = /postponed|cancel|abandon|suspend/i.test(type.name ?? '');
  const state = off ? 'pre' : (type.state ?? 'pre');
  const playing = state !== 'pre';
  return {
    key: `${ids[0]}-${ids[1]}`,
    home: ids[0],
    away: ids[1],
    // Sin hora confirmada se deja la fecha del calendario (se cierra antes, nunca después)
    kickoff: off || competition.timeValid === false ? undefined : new Date(event.date).toISOString(),
    state,
    completed: !off && !!type.completed,
    homeScore: playing ? Number(home.score) : undefined,
    awayScore: playing ? Number(away.score) : undefined,
    minute: state === 'in' ? (type.name === 'STATUS_HALFTIME' ? 'Descanso' : (event.status.displayClock ?? '')) : '',
    espn: String(event.id),
    off,
  };
}

async function fetchMatches(months) {
  const found = new Map();
  for (const month of months) {
    const data = await espn(`scoreboard?dates=${month}&limit=300`);
    for (const event of data.events ?? []) {
      const match = toMatch(event);
      // Un aplazado deja dos entradas: manda la que sí se juega
      if (match && !(match.off && found.has(match.key))) found.set(match.key, match);
    }
  }
  return [...found.values()].map(({ off, ...match }) => match);
}

async function fetchPlayers() {
  const players = new Map();
  for (const [espnId, team] of Object.entries(TEAMS)) {
    const data = await espn(`teams/${espnId}/roster`);
    for (const athlete of data.athletes ?? []) {
      const position = POSITIONS[athlete.position?.abbreviation];
      if (!position) continue;
      const number = Number(athlete.jersey);
      players.set(String(athlete.id), {
        id: String(athlete.id), team, name: athlete.displayName, position,
        number: Number.isInteger(number) ? number : undefined,
        nation: athlete.citizenship || undefined,
      });
    }
  }
  return [...players.values()];
}

/** Puesto de quien no está en ninguna plantilla (se fue del club): el que ocupó en el campo. */
const guess = (onPitch) =>
  onPitch === 'G' ? 'POR' : /B|^CD|^SW/.test(onPitch) ? 'DEF' : /M/.test(onPitch) ? 'MED' : 'DEL';

function monthsAround(now) {
  const month = (offset) => {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 15);
    return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  return [month(-1), month(0), month(1)].filter((m) => SEASON.includes(m));
}

/** Una pasada. `full` repasa toda la temporada; `rosters` vuelve a pedir las plantillas. */
export function createSync(env = readEnv(), log = console.log) {
  const rpc = server(env);
  const positions = new Map();

  return async function sync({ full = false, rosters = false } = {}) {
    const matches = await fetchMatches(full ? SEASON : monthsAround(new Date()));
    let players = [];
    // Los puestos hacen falta para puntuar, así que la primera vez se piden siempre
    if (rosters || !positions.size) {
      players = await fetchPlayers();
      for (const p of players) positions.set(p.id, p.position);
    }
    await rpc('botin_admin_apply', { p_payload: { matches, players: rosters ? players : [] } });
    if (full) log(`Partidos: ${matches.length} · jugadores: ${players.length}`);

    const { pending } = await rpc('botin_admin_state');
    let batch = [];
    let done = 0;
    const flush = async () => {
      if (!batch.length) return;
      await rpc('botin_admin_apply', { p_payload: { stats: batch } });
      done += batch.length;
      if (pending.length > 10) log(`Actas: ${done}/${pending.length}`);
      batch = [];
    };
    for (const { key, espn: id } of pending) {
      const sheet = readSummary(await espn(`summary?event=${id}`), (player, onPitch) => positions.get(player) ?? guess(onPitch));
      if (sheet.rows.length) batch.push({ key, final: sheet.completed, rows: sheet.rows });
      if (batch.length === 10) await flush();
    }
    await flush();

    const now = Date.now();
    return {
      busy: matches.some(
        (m) => m.state === 'in' || (m.state === 'pre' && m.kickoff && Math.abs(Date.parse(m.kickoff) - now) < 15 * 60_000),
      ),
    };
  };
}

/** Se queda mirando: cada minuto con partido, cada cinco sin él. Devuelve cómo pararlo. */
export function watch(env = readEnv(), log = console.log) {
  const sync = createSync(env, log);
  let timer;
  let stopped = false;
  let rostersAt = 0;
  let failing = false;

  const tick = async () => {
    let delay = 5 * 60_000;
    try {
      const rosters = Date.now() - rostersAt > 12 * 3_600_000;
      const { busy } = await sync({ rosters });
      if (rosters) rostersAt = Date.now();
      if (busy) delay = 60_000;
      if (failing) log('Sincronización recuperada');
      failing = false;
    } catch (error) {
      if (!failing) log(`No se pudo sincronizar: ${error.message}`);
      failing = true;
      delay = 90_000;
    }
    if (!stopped) timer = setTimeout(tick, delay);
  };
  tick();

  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--watch')) {
    console.log('Mirando resultados. Ctrl+C para parar.');
    watch();
  } else {
    createSync()({ full: true, rosters: true })
      .then(() => console.log('Listo.'))
      .catch((error) => {
        console.error(error.message);
        process.exit(1);
      });
  }
}
