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

export function useSkipAnalysis(mappingDocument: Ref<MappingDocumentLike>) {

  function isRowSkipped(row: RowLike): boolean {
    // Check if this row will be skipped by a previous row's Skip command
    const currentIndex = row.index;

    // Check all previous rows
    for (let i = 0; i < currentIndex; i++) {
      const prevRow = mappingDocument.value.rows[i];

      // Check Skip source
      if (prevRow.source.type.key === SOURCE_BASE.SKIP) {
        const functionKey = prevRow.source.function.key;
        if (functionKey !== EMPTY_KEY) {
          const skipCount = Math.floor(functionKey / 6) + 1;

          // Check if this row falls within the skip range
          if (skipCount > 0 && currentIndex > i && currentIndex <= i + skipCount) {
            // Analyze the skip condition
            const willSkip = analyzeSkipSourceCondition(prevRow);

            // Only show X if skip is DEFINITELY TRUE (not false, not indeterminate)
            // Show > for always false or indeterminate (variables, row refs)
            if (willSkip === true) {
              return true;
            }
          }
        }
      }

      // Check Skip destination
      // Skip DESTINATION function encoding: skip_count (1-16) * 6 + condition (0-5)
      // Decode skip count: Math.floor(functionKey / 6) + 1 (SAME AS SOURCE)
      if (prevRow.destination.type.key === DESTINATION_BASE.SKIP) {
        const functionKey = prevRow.destination.function.key;
        if (functionKey !== EMPTY_KEY) {
          const skipCount = Math.floor(functionKey / 6) + 1;

          // Check if this row falls within the skip range
          if (skipCount > 0 && currentIndex > i && currentIndex <= i + skipCount) {
            // Analyze the skip condition
            const willSkip = analyzeSkipDestCondition(prevRow);

            // Only show X if skip is DEFINITELY TRUE (not false, not indeterminate)
            // Show > for always false or indeterminate (variables, row refs)
            if (willSkip === true) {
              return true;
            }
          }
        }
      }
    }

    return false;
  }

  return {
    isRowSkipped,
    analyzeSkipSourceCondition,
    analyzeSkipDestCondition,
  };
}
