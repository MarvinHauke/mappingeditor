// What a SKIP half says (guide §5.1): the function is (rows - 1) * 6 + condition, the extra two operands.

import { operandPair, type Side, type Triplet, type Operand } from './lookup';
import { SOURCE_BASE, DESTINATION_BASE } from './bases';

const CONDITIONS = ['<', '<=', '>', '>=', '=', '<>'] as const;
const MAX_ROWS = 16;

export type SkipCondition = (typeof CONDITIONS)[number];

export interface Skip {
  /** How many rows after this one are skipped when the condition holds, 1-16. */
  rows: number;
  condition: SkipCondition;
  /** The operands; both null while the extra is empty. */
  a: Operand | null;
  b: Operand | null;
}

/** The half as a SKIP, or null: another base, or a function that is empty or unknown. */
export function skipOf(side: Side, triplet: Triplet): Skip | null {
  const base = side === 'source' ? SOURCE_BASE.SKIP : DESTINATION_BASE.SKIP;
  if (triplet.base !== base || triplet.function >= MAX_ROWS * CONDITIONS.length) return null;
  const [a, b] = operandPair(triplet.extra) ?? [null, null];
  return { rows: Math.floor(triplet.function / CONDITIONS.length) + 1, condition: CONDITIONS[triplet.function % CONDITIONS.length], a, b };
}

const COMPARE: Record<SkipCondition, (a: number, b: number) => boolean> = {
  '<': (a, b) => a < b,
  '<=': (a, b) => a <= b,
  '>': (a, b) => a > b,
  '>=': (a, b) => a >= b,
  '=': (a, b) => a === b,
  '<>': (a, b) => a !== b,
};

/**
 * Whether the SKIP's condition holds, where that is known without running the mapping: both operands
 * constants. Null otherwise (variables, rows, threshold, empty, no SKIP).
 */
export function skipHolds(side: Side, triplet: Triplet): boolean | null {
  const skip = skipOf(side, triplet);
  if (skip?.a?.kind !== 'constant' || skip.b?.kind !== 'constant') return null;
  return COMPARE[skip.condition](skip.a.value!, skip.b.value!);
}
