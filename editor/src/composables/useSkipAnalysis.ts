import { type Ref } from 'vue';
import { EMPTY_KEY, SOURCE_BASE, DESTINATION_BASE } from '@/core';
import { constantOperands } from '../services/rowWords';

// Type alias for row-like objects (works with both Row instances and plain objects)
export type RowLike = {
  index: number;
  source: {
    type: { key: number };
    function: { key: number };
    extra: { keyOrValue: number }
  };
  destination: {
    type: { key: number };
    function: { key: number };
    extra: { keyOrValue: number }
  }
};

interface MappingDocumentLike {
  rows: RowLike[];
}

/**
 * Evaluate a skip condition given two constant values and a condition code.
 * Returns true/false for the result, or null if indeterminate.
 */
function evaluateCondition(val1: number, val2: number, condition: number): boolean | null {
  switch (condition) {
    case 0: return val1 < val2;    // <
    case 1: return val1 <= val2;   // <=
    case 2: return val1 > val2;    // >
    case 3: return val1 >= val2;   // >=
    case 4: return val1 === val2;  // =
    case 5: return val1 !== val2;  // <>
    default: return null;
  }
}

/**
 * Analyze Skip SOURCE condition to check if it will actually skip.
 * Returns: true if skip will execute, false if skip is always false, null if indeterminate.
 */
function analyzeSkipSourceCondition(row: RowLike): boolean | null {
  if (row.source.type.key !== SOURCE_BASE.SKIP) {
    return null;
  }

  const extraValue = row.source.extra.keyOrValue;
  // Operands decoded by the core: only two constants (0-168) can be decided at edit time
  const constants = constantOperands(extraValue);
  if (!constants) return null; // Indeterminate (variables, rows, threshold, empty)
  const [val1, val2] = constants;

  // Get condition from function key
  const funcKey = row.source.function.key;
  if (funcKey === EMPTY_KEY) {
    return false;
  }

  const condition = funcKey % 6;
  return evaluateCondition(val1, val2, condition);
}

/**
 * Analyze Skip DESTINATION condition.
 * Now uses the same encoding as SOURCE (function = skip count + condition, extra = params).
 */
function analyzeSkipDestCondition(row: RowLike): boolean | null {
  if (row.destination.type.key !== DESTINATION_BASE.SKIP) {
    return null;
  }

  const extraValue = row.destination.extra.keyOrValue;
  // Operands decoded by the core: only two constants (0-168) can be decided at edit time
  const constants = constantOperands(extraValue);
  if (!constants) return null; // Indeterminate (variables, rows, threshold, empty)
  const [val1, val2] = constants;

  // Get condition from function key (same as SOURCE)
  const funcKey = row.destination.function.key;
  if (funcKey === EMPTY_KEY) {
    return false;
  }

  const condition = funcKey % 6;
  return evaluateCondition(val1, val2, condition);
}

/** How many rows after it a SKIP half jumps over, when its condition can be told to hold now. */
function skipsNow(row: RowLike, side: 'source' | 'destination'): number {
  const half = row[side];
  const skip = side === 'source' ? SOURCE_BASE.SKIP : DESTINATION_BASE.SKIP;
  if (half.type.key !== skip || half.function.key === EMPTY_KEY) return 0;
  const holds = side === 'source' ? analyzeSkipSourceCondition(row) : analyzeSkipDestCondition(row);
  // The function is skip count - 1, times 6, plus the condition
  return holds === true ? Math.floor(half.function.key / 6) + 1 : 0;
}

export function useSkipAnalysis(mappingDocument: Ref<MappingDocumentLike>) {
  /**
   * The row whose SKIP surely jumps over this one, or null: only a condition on two constants can be
   * decided here; one on variables or rows is left to run.
   */
  function skippedBy(row: RowLike): number | null {
    for (let i = 0; i < row.index; i++) {
      const above = mappingDocument.value.rows[i];
      const count = Math.max(skipsNow(above, 'source'), skipsNow(above, 'destination'));
      if (row.index <= i + count) return i;
    }
    return null;
  }

  return { skippedBy };
}
