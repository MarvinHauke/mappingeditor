// The six fields of a row as a mark counts them: columns 0-5, source base to destination extra.

import type { Side, FieldName } from './lookup';

export const SIDES: Side[] = ['source', 'destination'];
export const FIELDS: FieldName[] = ['base', 'function', 'extra'];
export const COLUMN_COUNT = SIDES.length * FIELDS.length;

export function columnOf(side: Side, field: FieldName): number {
  return SIDES.indexOf(side) * FIELDS.length + FIELDS.indexOf(field);
}

/** The field a column is. Throws naming the number for one outside 0-5. */
export function fieldOfColumn(column: number): { side: Side; field: FieldName } {
  if (!Number.isInteger(column) || column < 0 || column >= COLUMN_COUNT) {
    throw new Error(`Column: ${column} is not a column (0-${COLUMN_COUNT - 1})`);
  }
  return { side: SIDES[Math.floor(column / FIELDS.length)], field: FIELDS[column % FIELDS.length] };
}
