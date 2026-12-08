/**
 * One step on every marked value (plan 0012 Decision 7): each is turned as the encoder turns it (core
 * stepField); empty and unknown values stay. Plain TypeScript.
 */
import { cellText, stepField, type FieldName, type Mark, type Row, type Side, type Triplet, type Version } from '@/core';
import type { StepAction } from './keyTable';
import { stepOf } from './stepKeys';
import { tripletOf } from '../services/rowWords';

export interface HalfStep { row: number; side: Side; next: Triplet }

const SIDES: Side[] = ['source', 'destination'];
const FIELDS: FieldName[] = ['base', 'function', 'extra'];

/**
 * Every half the mark touches, as it reads after the step, changed or not: a run of steps is one undo
 * entry, rebuilt from its start, so a value that has reached its end must be named too.
 */
export function steppedHalves(rows: Row[], mark: Mark, action: StepAction, version: Version): HalfStep[] {
  const halves: HalfStep[] = [];
  for (let row = mark.firstRow; row <= mark.lastRow; row++) {
    SIDES.forEach((side, s) => {
      const columns = FIELDS.map((field, f) => ({ field, column: s * FIELDS.length + f }))
        .filter(({ column }) => column >= mark.firstColumn && column <= mark.lastColumn);
      if (!columns.length) return;
      let next = tripletOf(rows[row][side]);
      // The extra first: a stepped base clears what is after it
      for (const { field } of columns.reverse()) {
        const cell = cellText(side, field, next, version);
        if (cell.empty || !cell.known) continue;
        const { value, delta } = stepOf(action, cell.values.length > 1);
        next = stepField(side, field, next, version, value, delta);
      }
      halves.push({ row, side, next });
    });
  }
  return halves;
}
