// Where a row refers to a variable (A-P) or another row (0-69), from Appendix A (v3.03).
// Used by the import to warn about them; the variable merge (plan 0010) will use the same list.

import type { Row } from './documentModel.js'
import { ROW_COUNT, VARIABLE_COUNT, EMPTY_KEY } from './mapLayout.js'

export interface RowReferences {
  /** Variables used, 0-15 for A-P, sorted, no repeats. */
  variables: number[]
  /** Rows referred to, 0-69, sorted, no repeats. */
  rows: number[]
}

export function referencesOf(row: Row): RowReferences {
  const variables = new Set<number>()
  const rows = new Set<number>()
  // A field where "first..first+15" are variables A-P and the next 70 are rows 0-69
  const field = (value: number, first: number) => {
    const n = value - first
    if (n >= 0 && n < VARIABLE_COUNT) variables.add(n)
    else if (n >= VARIABLE_COUNT && n < VARIABLE_COUNT + ROW_COUNT) rows.add(n - VARIABLE_COUNT)
  }
  // CALC / SKIP operands: two bytes, 10-25 variables A-P, 26-95 rows 0-69
  const operands = (word: number) => {
    if (word === EMPTY_KEY) return
    field(word >> 8, 10)
    field(word & 0xff, 10)
  }

  const src = row.source
  switch (src.type.key) {
    case 9: field(src.function.key, 0); break // VAR: variable A-P or row 0-69
    case 10: // CALC
    case 11: operands(src.extra.keyOrValue); break // SKIP
    case 13: // EXT: Multi-IO / PC keyboard encoder, step size from a variable or a row
      if (src.function.key === 3 || src.function.key === 4) field(src.extra.keyOrValue, 0)
      break
  }

  const dst = row.destination
  switch (dst.type.key) {
    case 2: field(dst.function.key, 9); break // TRCK: track selected by variable / row
    case 3: // AUTM: slot selected by variable / row
    case 4: field(dst.function.key, 8); break // ENV: envelope selected by variable / row
    case 8: field(dst.function.key, 0); break // SETV: variable A-P or row 0-69
    case 15: // SKIP
    case 18: operands(dst.extra.keyOrValue); break // CALC
  }

  const sorted = (s: Set<number>) => [...s].sort((a, b) => a - b)
  return { variables: sorted(variables), rows: sorted(rows) }
}
