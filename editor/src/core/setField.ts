// What setting one field does to its half (plan 0004 step 2; guide §3.1, plan 0002 Decision 19).

import type { Side, FieldName, Triplet } from './lookup';
import { EMPTY_KEY } from './mapLayout';

/**
 * The triplet after setting one field to `value`. A changed base clears function and extra; a
 * changed function keeps the extra, in range or not (fitExtra applies when the extra is edited).
 * EMPTY_KEY clears the field and the ones after it. When nothing changes the same object comes back.
 * Throws naming the field for a value that is no 16-bit word. A function or extra set under an empty
 * base is not refused: a file may hold such words, and the app offers nothing to pick there.
 */
export function setField(side: Side, field: FieldName, triplet: Triplet, value: number): Triplet {
  if (!Number.isInteger(value) || value < 0 || value > EMPTY_KEY) {
    throw new Error(side + ' ' + field + ': ' + value + ' is out of range (0-65535)');
  }
  const next: Triplet = { base: triplet.base, function: triplet.function, extra: triplet.extra };
  next[field] = value;
  if (field === 'base' && (value !== triplet.base || value === EMPTY_KEY)) next.function = next.extra = EMPTY_KEY;
  if (field === 'function' && value === EMPTY_KEY) next.extra = EMPTY_KEY;
  const same = next.base === triplet.base && next.function === triplet.function && next.extra === triplet.extra;
  return same ? triplet : next;
}
