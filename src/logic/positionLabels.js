/*
 * De cómo escriben el puesto la Wikipedia y la UEFA a los puestos del draft.
 * Es JavaScript para que lo usen igual el script `npm run posiciones` y los tests.
 */

/** La línea de cada puesto */
export const LINE = {
  POR: 'POR',
  DFC: 'DEF', LD: 'DEF', LI: 'DEF',
  MCD: 'MED', MC: 'MED', MCO: 'MED', MD: 'MED', MI: 'MED',
  ED: 'DEL', EI: 'DEL', DC: 'DEL',
};

/** El puesto de quien solo tiene línea */
export const BY_LINE = { POR: 'POR', DEF: 'DFC', MED: 'MC', DEL: 'DC' };

/*
 * Cada regla: lo que se lee, los puestos que son y si concreta (un «delantero» a
 * secas no dice si juega en punta o en la banda). El orden importa.
 */
const RULES = [
  [/goal ?keeper/, 'POR', true],
  [/right[ -]?(wing[ -]?)?back|right full[ -]?back/, 'LD', true],
  [/left[ -]?(wing[ -]?)?back|left full[ -]?back/, 'LI', true],
  [/cent(re|er|ral)[ -]?(back|half|defender)|sweeper|stopper/, 'DFC', true],
  [/wing[ -]?back|full[ -]?back/, 'LD/LI', true],
  [/defensive mid|holding mid|anchor/, 'MCD', true],
  [/attacking mid|playmaker|number 10|second striker|support(ing)? striker/, 'MCO', true],
  [/cent(re|er|ral)[ -]?mid|box[ -]to[ -]box/, 'MC', true],
  [/right[ -]?(sided )?mid/, 'MD', true],
  [/left[ -]?(sided )?mid/, 'MI', true],
  [/wide mid/, 'MD/MI', true],
  [/right[ -]?(sided )?(wing|winger|forward)/, 'ED', true],
  [/left[ -]?(sided )?(wing|winger|forward)/, 'EI', true],
  [/winger|wing forward|\bwing\b/, 'ED/EI', true],
  [/striker|cent(re|er|ral)[ -]?forward/, 'DC', true],
  [/forward|attacker/, 'DC', false],
  [/midfield/, 'MC', false],
  [/defender/, 'DFC', false],
];

/** Un texto suelto («right-back», «Forward») a puesto, o nada si no se entiende. */
export function readLabel(text) {
  const clean = text.toLowerCase().replace(/\s+/g, ' ').trim();
  const rule = RULES.find(([pattern]) => pattern.test(clean));
  return rule && { spot: rule[1], exact: rule[2] };
}

const UEFA = {
  GOALKEEPER: { spot: 'POR', exact: true },
  CENTRE_BACK: { spot: 'DFC', exact: true },
  FULL_BACK: { spot: 'LD/LI', exact: true },
  DEFENSIVE_MIDFIELDER: { spot: 'MCD', exact: true },
  CENTRAL_MIDFIELDER: { spot: 'MC', exact: true },
  ATTACKING_MIDFIELDER: { spot: 'MCO', exact: true },
  WINGER: { spot: 'ED/EI', exact: true },
  STRIKER: { spot: 'DC', exact: true },
};
export const readUefa = (detailed) => UEFA[detailed];

/** El texto del campo «position» de la ficha, ya troceado en puestos sueltos. */
export function splitPositions(raw) {
  return raw
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<ref[^>]*\/>/gi, ' ')
    .replace(/<ref[\s\S]*?<\/ref>/gi, ' ')
    .replace(/<ref[\s\S]*$/i, ' ')
    .replace(/\{\{(?:cite|efn|sfn|r)\b[\s\S]*?\}\}/gi, ' ')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\{\{\s*(?:hlist|ubl|unbulleted list|plainlist|flatlist|nowrap|cslist|comma separated entries)\s*\|?/gi, ',')
    .replace(/<br[^>]*>/gi, ',')
    .replace(/<[^>]+>|\}\}|\{\{/g, ' ')
    .split(/[,/;•·*\n|]| and /)
    .map((s) => s.replace(/'{2,}/g, '').trim())
    .filter(Boolean);
}

/**
 * El puesto principal y los demás, como se guardan: «LD,MC» (el primero es el de la carta;
 * «ED/EI» vale igual por los dos lados). Mandan los puestos concretos de la Wikipedia, delante los
 * de su línea en el juego; si solo dice «delantero» o «centrocampista», concreta la UEFA.
 */
export function positionsFor(line, wiki, uefa) {
  const read = wiki.map(readLabel).filter(Boolean);
  const extra = uefa ? readUefa(uefa) : undefined;
  // Un extremo que figura como centrocampista juega de medio por esa banda
  const wide = (r) => (line === 'MED' && /^E[DI]/.test(r.spot) ? { ...r, spot: r.spot.replace(/E([DI])/g, 'M$1') } : r);
  let exact = read.filter((r) => r.exact).map(wide);
  if (extra) {
    const inLine = exact.some((r) => LINE[r.spot.split('/')[0]] === line);
    // La UEFA entra cuando la Wikipedia no concreta nada de su línea
    if (!inLine) exact = [wide(extra), ...exact];
  }
  // Con un lado conocido, el «extremo» o «lateral» sin lado ya no aporta
  const sided = new Set(exact.flatMap((r) => (r.spot.includes('/') ? [] : [r.spot])));
  exact = exact.filter((r) => !r.spot.includes('/') || !r.spot.split('/').some((s) => sided.has(s)));
  const found = exact.length ? exact : read;
  const own = found.filter((r) => LINE[r.spot.split('/')[0]] === line);
  // Un portero solo es portero, y quien no lo es no puede salir con guantes
  const ordered = [...own, ...found.filter((r) => !own.includes(r))]
    .filter((r) => (line === 'POR') === (r.spot === 'POR'));
  if (!ordered.length) return BY_LINE[line];
  // Sin nada de su línea (un delantero del que solo consta «lateral»), la línea manda en la carta
  if (!own.length && !ordered[0].exact) return BY_LINE[line];
  return [...new Set(ordered.map((r) => r.spot))].join(',');
}
