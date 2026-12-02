export type Role = 'POR' | 'DEF' | 'MED' | 'DEL';

export interface Slot {
  id: string;
  role: Role;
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

/** Las formaciones del draft: las del fantasy y alguna más para tener de dónde elegir. */
export type DraftShape = FormationName | '5-3-2' | '3-4-3' | '4-1-4-1';

export const DRAFT_SHAPES: Record<DraftShape, Slot[]> = {
  ...FORMATIONS,
  '5-3-2': build([['DEF', 5, 70], ['MED', 3, 46], ['DEL', 2, 19]]),
  '3-4-3': build([['DEF', 3, 70], ['MED', 4, 45], ['DEL', 3, 19]]),
  '4-1-4-1': build([['DEF', 4, 73], ['MED', 1, 58], ['MED', 4, 38], ['DEL', 1, 15]]),
};

export const DRAFT_SHAPE_NAMES = Object.keys(DRAFT_SHAPES) as DraftShape[];
