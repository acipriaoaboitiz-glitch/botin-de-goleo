import { m } from '../i18n';

export type Role = 'POR' | 'DEF' | 'MED' | 'DEL';

/** El puesto concreto: central, lateral derecho, mediocentro defensivo, extremo izquierdo… */
export type Spot = 'POR' | 'DFC' | 'LD' | 'LI' | 'MCD' | 'MC' | 'MCO' | 'MD' | 'MI' | 'ED' | 'EI' | 'DC';

export const LINE_OF: Record<Spot, Role> = {
  POR: 'POR',
  DFC: 'DEF', LD: 'DEF', LI: 'DEF',
  MCD: 'MED', MC: 'MED', MCO: 'MED', MD: 'MED', MI: 'MED',
  ED: 'DEL', EI: 'DEL', DC: 'DEL',
};

/** Cómo se escribe cada puesto en la carta */
export const SPOT_LABEL: Record<Spot, string> = {
  POR: m('POR'), DFC: m('DFC'), LD: m('LD'), LI: m('LI'),
  MCD: m('MCD'), MC: m('MC'), MCO: m('MCO'), MD: m('MD'), MI: m('MI'),
  ED: m('ED'), EI: m('EI'), DC: m('DC'),
};

export interface Slot {
  id: string;
  role: Role;
  /** El puesto concreto (solo en el draft) */
  spot?: Spot;
  /** Posición en el campo, en %, con la portería propia abajo */
  x: number;
  y: number;
}

export type FormationName = '4-3-3' | '4-4-2' | '4-2-3-1' | '3-5-2';

const LINE_X: Record<number, number[]> = {
  1: [50],
  2: [34, 66],
  3: [20, 50, 80],
  4: [12, 37, 63, 88],
  5: [10, 30, 50, 70, 90],
};

function build(lines: [Role, number, number][]): Slot[] {
  const count: Record<Role, number> = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
  const slots: Slot[] = [{ id: 'POR-0', role: 'POR', x: 50, y: 89 }];
  for (const [role, n, y] of lines) {
    for (const x of LINE_X[n]) slots.push({ id: `${role}-${count[role]++}`, role, x, y });
  }
  return slots;
}

export const FORMATIONS: Record<FormationName, Slot[]> = {
  '4-3-3': build([['DEF', 4, 70], ['MED', 3, 46], ['DEL', 3, 19]]),
  '4-4-2': build([['DEF', 4, 70], ['MED', 4, 45], ['DEL', 2, 19]]),
  '4-2-3-1': build([['DEF', 4, 72], ['MED', 2, 54], ['MED', 3, 34], ['DEL', 1, 14]]),
  '3-5-2': build([['DEF', 3, 70], ['MED', 5, 45], ['DEL', 2, 19]]),
};

export const FORMATION_NAMES = Object.keys(FORMATIONS) as FormationName[];

const B3 = 'DFC DFC DFC';
const B4 = 'LI DFC DFC LD';
const B5 = 'LI DFC DFC DFC LD';

/*
 * Las formaciones del draft, como las del juego: cada hueco con su puesto concreto. Van de
 * delante atrás (sin el portero) y de izquierda a derecha; el nombre lleva detrás la variante.
 */
const DRAFT_ROWS: Record<string, string[]> = {
  '3-1-4-2': ['DC DC', 'MI MC MC MD', 'MCD', B3],
  '3-4-1-2': ['DC DC', 'MCO', 'MI MC MC MD', B3],
  '3-4-2-1': ['DC', 'MCO MCO', 'MI MC MC MD', B3],
  '3-4-3': ['EI DC ED', 'MI MC MC MD', B3],
  '3-5-2': ['DC DC', 'MCO', 'MI MCD MCD MD', B3],
  '4-1-2-1-2 estrecha': ['DC DC', 'MCO', 'MC MC', 'MCD', B4],
  '4-1-2-1-2 abierta': ['DC DC', 'MCO', 'MI MD', 'MCD', B4],
  '4-1-3-2': ['DC DC', 'MI MC MD', 'MCD', B4],
  '4-1-4-1': ['DC', 'MI MC MC MD', 'MCD', B4],
  '4-2-1-3': ['EI DC ED', 'MCO', 'MCD MCD', B4],
  '4-2-2-2': ['DC DC', 'MCO MCO', 'MCD MCD', B4],
  '4-2-3-1 estrecha': ['DC', 'MCO MCO MCO', 'MCD MCD', B4],
  '4-2-3-1 abierta': ['DC', 'MI MCO MD', 'MCD MCD', B4],
  '4-2-4': ['EI DC DC ED', 'MC MC', B4],
  '4-3-1-2': ['DC DC', 'MCO', 'MC MC MC', B4],
  '4-3-2-1': ['DC', 'MCO MCO', 'MC MC MC', B4],
  '4-3-3': ['EI DC ED', 'MC MC MC', B4],
  '4-3-3 contencion': ['EI DC ED', 'MC MC', 'MCD', B4],
  '4-3-3 defensiva': ['EI DC ED', 'MC', 'MCD MCD', B4],
  '4-3-3 ofensiva': ['EI DC ED', 'MCO', 'MC MC', B4],
  '4-4-1-1': ['DC', 'MCO', 'MI MC MC MD', B4],
  '4-4-2': ['DC DC', 'MI MC MC MD', B4],
  '4-4-2 contencion': ['DC DC', 'MI MCD MCD MD', B4],
  '4-5-1': ['DC', 'MCO MCO', 'MI MC MD', B4],
  '4-5-1 plana': ['DC', 'MI MC MC MC MD', B4],
  '5-2-1-2': ['DC DC', 'MCO', 'MC MC', B5],
  '5-2-2-1': ['DC', 'MCO MCO', 'MC MC', B5],
  '5-2-3': ['EI DC ED', 'MC MC', B5],
  '5-3-2': ['DC DC', 'MC MC MC', B5],
  '5-4-1': ['DC', 'MI MC MC MD', B5],
};

/** A qué altura va cada fila según cuántas haya, de delante atrás */
const ROW_Y: Record<number, number[]> = { 3: [15, 43, 70], 4: [10, 30, 50, 70], 5: [9, 26, 40, 54, 71] };

/** Una fila que acaba en las bandas se abre hasta ellas */
function spread(spots: Spot[]): number[] {
  const wide = /^(MI|EI)$/.test(spots[0]) && spots.length > 1;
  if (spots.length === 2) return wide ? [15, 85] : [33, 67];
  if (spots.length === 3) return wide ? [16, 50, 84] : [23, 50, 77];
  return LINE_X[spots.length];
}

function draft(rows: string[]): Slot[] {
  const count: Record<Role, number> = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
  const slots: Slot[] = [{ id: 'POR-0', role: 'POR', spot: 'POR', x: 50, y: 91.5 }];
  // De atrás adelante, para que los huecos se numeren desde la defensa
  for (let i = rows.length - 1; i >= 0; i--) {
    const spots = rows[i].split(' ') as Spot[];
    const xs = spread(spots);
    spots.forEach((spot, j) => {
      const role = LINE_OF[spot];
      slots.push({ id: `${role}-${count[role]++}`, role, spot, x: xs[j], y: ROW_Y[rows.length][i] });
    });
  }
  return slots;
}

export type DraftShape = string;

export const DRAFT_SHAPES: Record<DraftShape, Slot[]> = Object.fromEntries(Object.entries(DRAFT_ROWS).map(([name, rows]) => [name, draft(rows)]));

export const DRAFT_SHAPE_NAMES = Object.keys(DRAFT_SHAPES);

/** El apellido de las variantes de un mismo dibujo */
const VARIANTS: Record<string, string> = { estrecha: m('estrecha'), abierta: m('abierta'), contencion: m('contención'), defensiva: m('defensiva'), ofensiva: m('ofensiva'), plana: m('plana') };

/** El dibujo («4-3-3») y su variante, si la tiene, por separado */
export function shapeParts(shape: DraftShape): { base: string; variant?: string } {
  const [base, variant] = shape.split(' ');
  return { base, variant: variant ? VARIANTS[variant] : undefined };
}
