// What a CALC row gives before anything runs: from the variables' start values and constants
// (plan 0004 step 8, Decisions 24, 57). Only the functions that hold no state; guide §4.2.

import { operandOf, unpackExtra, choicesFor, type Side, type Triplet } from './lookup.js';
import { SOURCE_BASE, DESTINATION_BASE } from './bases.js';
import { EMPTY_KEY } from './mapLayout.js';
import type { MappingDocument } from './documentModel.js';

const MAX = 4095;
const clamp = (n: number) => Math.max(0, Math.min(MAX, Math.trunc(n)));
const wrap = (n: number) => ((Math.trunc(n) % 4096) + 4096) % 4096;
const flag = (b: boolean) => (b ? 1 : 0);

/** One bit round a field `width` bits wide; above 12 a plain shift. Null: bits outside the field. */
function rotate(a: number, width: number, left: boolean): number | null {
  if (width === 0) return 0;
  if (width > 12) return left ? (a << 1) & MAX : a >> 1;
  if (a >= 1 << width) return null;
  const mask = (1 << width) - 1;
  return left ? ((a << 1) | (a >> (width - 1))) & mask : (a >> 1) | ((a & 1) << (width - 1));
}

// by CALC function value (Appendix A)
const FUNCTIONS: Record<number, (a: number, b: number) => number | null> = {
  0: (a, b) => clamp(a + b), 1: (a, b) => wrap(a + b),
  2: (a, b) => clamp(a - b), 3: (a, b) => wrap(a - b),
  4: (a, b) => clamp(a * b), 5: (a, b) => wrap(a * b),
  6: (a, b) => clamp((a * b) / 10), 7: (a, b) => wrap((a * b) / 10),
  8: (a, b) => (b ? clamp(a / b) : 0),
  9: (a, b) => (b ? clamp((a * 10) / b) : 0), 10: (a, b) => (b ? wrap((a * 10) / b) : 0),
  11: (a, b) => (b ? a % b : 0),
  12: (a, b) => a & b, 13: (a, b) => a | b, 14: (a, b) => a ^ b,
  15: (a, b) => (b < 12 ? (a << b) & MAX : 0), 16: (a, b) => (b < 12 ? a >> b : 0),
  17: (a, b) => flag(a > 0 && b > 0), 18: (a, b) => flag(a > 0 || b > 0), 19: (a, b) => flag(a > 0 !== b > 0),
  20: (a, b) => flag(a < b), 21: (a, b) => flag(a <= b), 22: (a, b) => flag(a > b),
  23: (a, b) => flag(a >= b), 24: (a, b) => flag(a === b), 25: (a, b) => flag(a !== b),
  33: (a) => flag(a === 0), 34: (a) => ~a & MAX,
  35: (a, b) => rotate(a, b, false), 36: (a, b) => rotate(a, b, true),
  37: (a) => clamp(a + 1), 38: (a) => clamp(a - 1),
  39: (a, b) => Math.min(a, b), 40: (a, b) => Math.max(a, b), 41: (a, b) => Math.trunc((a + b) / 2),
  42: (a) => Math.trunc((120 * (a + 17)) / MAX), 43: (a) => Math.trunc((Math.min(a, 120) * MAX) / 120),
  56: (a, b) => Math.abs(a - b),
};
const PITCH_TO_NOTE = 42;

/** The note's name as the device writes it (C-0 = note 0), from the MIDI source's note extras. */
function noteName(note: number): string | null {
  const c = choicesFor('source', 'extra', { base: SOURCE_BASE.MIDI, function: 0 });
  const entry = c.kind === 'list' ? c.entries.find((e) => e.longName.startsWith('Selected Midi Note ' + note + ' ')) : undefined;
  return entry ? entry.label.slice(0, -1) : null;
}

/**
 * "104 with start values" for a CALC half whose operands are both variables or constants and whose
 * function holds no state; a pitch to note adds the note's name. Null when the result can only be
 * known by running the mapping.
 */
export function calcResult(side: Side, triplet: Triplet, document: MappingDocument): string | null {
  const base = side === 'source' ? SOURCE_BASE.CALC : DESTINATION_BASE.CALC;
  const apply = FUNCTIONS[triplet.function];
  if (triplet.base !== base || !apply || triplet.extra === EMPTY_KEY) return null;
  const [a, b] = unpackExtra('operands', triplet.extra).map((code) => {
    const o = operandOf(code);
    if (o.kind === 'constant') return o.value;
    // a start value above FFF is outside what a variable holds: no guess
    const start = o.kind === 'variable' ? document.variables[o.value!].value : null;
    return start !== null && start <= MAX ? start : null;
  });
  const result = a === null || b === null ? null : apply(a, b);
  if (result === null) return null;
  const note = triplet.function === PITCH_TO_NOTE ? noteName(result) : null;
  return result + (note ? ' (' + note + ')' : '') + ' with start values';
}
