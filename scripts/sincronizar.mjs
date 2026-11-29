/*
 * Lleva al servidor del juego los partidos, plantillas y actas reales de las siete ligas.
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

const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/soccer';
/** Las otras ligas del juego. Sus equipos se llaman "eng.1:359" y sus partidos "eng.1:704123". */
const ABROAD = ['eng.1', 'ita.1', 'ger.1', 'fra.1', 'tur.1', 'ksa.1'];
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

async function espn(path, code = 'esp.1') {
  const response = await fetch(`${ESPN}/${code}/${path}`, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`ESPN ${response.status} en ${code}/${path}`);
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

/** Un partido de ESPN tal como lo guarda el servidor, o nada si no es de la competición. */
export function toMatch(event, code = 'esp.1') {
  const competition = event.competitions?.[0];
  const side = (homeAway) => competition?.competitors?.find((c) => c.homeAway === homeAway);
  const home = side('home');
  const away = side('away');
  const abroad = code !== 'esp.1';
  const idOf = (c) => (abroad ? (c?.team?.id ? `${code}:${c.team.id}` : undefined) : TEAMS[c?.team?.id]);
  const ids = [idOf(home), idOf(away)];
  if (!ids[0] || !ids[1]) return undefined;
  const type = event.status?.type ?? {};
  const off = /postponed|cancel|abandon|suspend/i.test(type.name ?? '');
  const state = off ? 'pre' : (type.state ?? 'pre');
  const playing = state !== 'pre';
  // Sin hora confirmada: en LaLiga se deja la del calendario; fuera, la mañana de ese día (se cierra antes, nunca después)
  const unsure = competition.timeValid === false;
  let kickoff;
  if (!off && !unsure) kickoff = new Date(event.date).toISOString();
  else if (!off && abroad) kickoff = `${String(event.date).slice(0, 10)}T06:00:00.000Z`;
  return {
    key: abroad ? `${code}:${event.id}` : `${ids[0]}-${ids[1]}`,
    competition: abroad ? code : undefined,
    home: ids[0],
    away: ids[1],
    kickoff,
    state,
    completed: !off && !!type.completed,
    homeScore: playing ? Number(home.score) : undefined,
    awayScore: playing ? Number(away.score) : undefined,
    minute: state === 'in' ? (type.name === 'STATUS_HALFTIME' ? 'Descanso' : (event.status.displayClock ?? '')) : '',
    espn: String(event.id),
    off,
  };
}

async function fetchMatches(months, code) {
  const found = new Map();
  for (const month of months) {
    const data = await espn(`scoreboard?dates=${month}&limit=300`, code);
    for (const event of data.events ?? []) {
      const match = toMatch(event, code);
      // Un aplazado deja dos entradas: manda la que sí se juega
      if (match && !(match.off && found.has(match.key))) found.set(match.key, match);
    }
  }
  return [...found.values()].map(({ off, ...match }) => match);
}

/** [número de ESPN, identificador en el juego] de los equipos de una competición. */
async function teamsOf(code) {
  if (code === 'esp.1') return Object.entries(TEAMS);
  const data = await espn('teams', code);
  return (data.sports?.[0]?.leagues?.[0]?.teams ?? []).map(({ team }) => [team.id, `${code}:${team.id}`]);
}

async function fetchPlayers(code) {
  const players = new Map();
  for (const [espnId, team] of await teamsOf(code)) {
    const data = await espn(`teams/${espnId}/roster`, code);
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

const busyNow = (matches) =>
  matches.some(
    (m) => m.state === 'in' || (m.state === 'pre' && m.kickoff && Math.abs(Date.parse(m.kickoff) - Date.now()) < 15 * 60_000),
  );

/** Trozos de envío: el servidor corta las órdenes que tardan más de unos segundos. */
function chunks(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** Jugadores en tandas de equipos enteros: el servidor da de baja a quien falte de cada equipo enviado. */
function byTeams(players, size) {
  const teams = new Map();
  for (const p of players) teams.set(p.team, [...(teams.get(p.team) ?? []), p]);
  return chunks([...teams.values()], size).map((group) => group.flat());
}

/**
 * Prepara la sincronización. Cada pasada: `full` repasa toda la temporada,
 * `rosters` vuelve a pedir las plantillas y `abroad` incluye las otras ligas.
 */
export function createSync(env = readEnv(), log = console.log) {
  const rpc = server(env);
  const positions = new Map();
  /** Competiciones cuyas plantillas ya se han leído: los puestos hacen falta para puntuar */
  const known = new Set();
  /** Plantillas de LaLiga: quien sigue en ellas no se mueve aunque otra liga también lo liste */
  const spain = new Set();

  /** Calendario y plantillas de una competición. */
  async function push(code, { full, rosters }) {
    const matches = await fetchMatches(full ? SEASON : monthsAround(new Date()), code);
    let players = [];
    if (rosters || !known.has(code)) {
      players = await fetchPlayers(code);
      if (code === 'esp.1') {
        spain.clear();
        for (const p of players) spain.add(p.id);
      } else players = players.filter((p) => !spain.has(p.id));
      for (const p of players) positions.set(p.id, p.position);
      known.add(code);
    }
    for (const part of chunks(matches, 100)) await rpc('botin_admin_apply', { p_payload: { matches: part } });
    if (rosters) {
      for (const part of byTeams(players, 4)) await rpc('botin_admin_apply', { p_payload: { players: part } });
    }
    if (full) log(`${code}: ${matches.length} partidos · ${players.length} jugadores`);
    return matches;
  }

  return async function sync({ full = false, rosters = false, abroad = true } = {}) {
    // LaLiga va primero y por su cuenta: si algo falla fuera, no se entera
    const all = await push('esp.1', { full, rosters });
    if (abroad) {
      for (const code of ABROAD) {
        try {
          all.push(...(await push(code, { full, rosters })));
        } catch (error) {
          log(`No se pudo actualizar ${code}: ${error.message}`);
        }
      }
    }

    const { pending } = await rpc('botin_admin_state', { p_all: abroad });
    let batch = [];
    let done = 0;
    let failed = 0;
    const flush = async () => {
      if (!batch.length) return;
      const sending = batch;
      batch = [];
      await rpc('botin_admin_apply', { p_payload: { stats: sending } });
      done += sending.length;
      if (pending.length > 20 && done % 20 < sending.length) log(`Actas: ${done}/${pending.length}`);
    };
    for (const { key, espn: id, competition } of pending) {
      try {
        const data = await espn(`summary?event=${id}`, competition);
        const sheet = readSummary(data, (player, onPitch) => positions.get(player) ?? guess(onPitch));
        if (sheet.rows.length) batch.push({ key, final: sheet.completed, rows: sheet.rows });
      } catch (error) {
        failed++;
        log(`Sin acta de ${key}: ${error.message}`);
      }
      if (batch.length >= 4) await flush();
    }
    await flush();
    if (failed && failed === pending.length) throw new Error('No ha llegado ninguna acta');

    return { busy: busyNow(all) };
  };
}

/** Se queda mirando: cada minuto con partido, cada cinco sin él. Devuelve cómo pararlo. */
export function watch(env = readEnv(), log = console.log) {
  const sync = createSync(env, log);
  let timer;
  let stopped = false;
  let rostersAt = 0;
  let abroadAt = 0;
  let abroadBusy = false;
  let failing = false;

  const tick = async () => {
    let delay = 5 * 60_000;
    try {
      // LaLiga cada vez; las otras ligas como mucho cada cinco minutos, para no abusar de ESPN
      const abroad = Date.now() - abroadAt >= 4.5 * 60_000;
      const rosters = abroad && Date.now() - rostersAt > 12 * 3_600_000;
      const { busy } = await sync({ rosters, abroad });
      if (abroad) {
        abroadAt = Date.now();
        abroadBusy = busy;
      }
      if (rosters) rostersAt = Date.now();
      if (busy || abroadBusy) delay = 60_000;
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
