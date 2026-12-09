/**
 * One step on a mark (plan 0012 Decisions 7 and 18): each value is turned as the encoder turns it (core
 * stepField); empty and unknown values stay. A mark of more than one field steps its extras only.
 * Plain TypeScript.
 */
import { cellText, stepField, type FieldName, type Mark, type Row, type Side, type Triplet, type Version } from '@/core';
import type { StepAction } from './keyTable';
import { stepOf } from './stepKeys';
import { tripletOf } from '../services/rowWords';

export interface HalfStep { row: number; side: Side; next: Triplet }

const SIDES: Side[] = ['source', 'destination'];
const FIELDS: FieldName[] = ['base', 'function', 'extra'];

/**
 * Every half with a field to step, as it reads after the step, changed or not: a run of steps is one
 * undo entry, rebuilt from its start, so a value that has reached its end must be named too.
 */
export function steppedHalves(rows: Row[], mark: Mark, action: StepAction, version: Version): HalfStep[] {
  const oneField = mark.firstRow === mark.lastRow && mark.firstColumn === mark.lastColumn;
  const halves: HalfStep[] = [];
  for (let row = mark.firstRow; row <= mark.lastRow; row++) {
    SIDES.forEach((side, s) => {
      // At most one field of a half steps: the one marked field, else the extra
      const field = FIELDS.find((name, f) => {
        const column = s * FIELDS.length + f;
        return column >= mark.firstColumn && column <= mark.lastColumn && (oneField || name === 'extra');
      });
      if (!field) return;
      let next = tripletOf(rows[row][side]);
      const cell = cellText(side, field, next, version);
      if (!cell.empty && cell.known) {
        const { value, delta } = stepOf(action, cell.values.length > 1);
        next = stepField(side, field, next, version, value, delta);
      }
      halves.push({ row, side, next });
    });
  }
  return halves;
}
