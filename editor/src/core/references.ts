// Where a row refers to a variable (A-P) or another row (0-69), from Appendix A (v3.03): one list of
// reference fields, read by referencesOf (analysis), moveRowReferences (moving rows) and renameVariableReferences
// (the variable merge of an import; only importMapping calls it, with letters it chose, so its throw has no test)
// and referenceCodes (usesOf: who reads and writes what).
// The same in every firmware version, so none takes one. references.test.ts checks this list
// against every value the generated tables mark with a reference, and the operands against operandOf.

import type { Side, Triplet } from './lookup.js'
import { ROW_COUNT, VARIABLE_COUNT, EMPTY_KEY } from './mapLayout.js'
import { SOURCE_BASE, DESTINATION_BASE } from './bases.js'

export interface RowReferences {
  /** Variables used, 0-15 for A-P, sorted, no repeats. */
  variables: number[]
  /** Rows referred to, 0-69, sorted, no repeats. */
  rows: number[]
}

/** One side of a row as the reference rules read it: a Row, or any object of that shape. */
interface TripletWords {
  type: { key: number }
  function: { key: number }
  extra: { keyOrValue: number }
}

/**
 * A field that can hold a reference: values first..first+15 are variables A-P, the next 70 rows 0-69.
 * operands: the extra is a CALC / SKIP word, each byte one such field (first 10), FFFF empty.
 */
interface ReferenceField { field: 'function' | 'extra'; first: number; operands?: true }

const OPERANDS: ReferenceField = { field: 'extra', first: 10, operands: true }

function referenceFields(side: Side, t: Triplet): ReferenceField[] {
  if (side === 'source') {
    switch (t.base) {
      case SOURCE_BASE.VAR: return [{ field: 'function', first: 0 }] // variable A-P or row 0-69
      case SOURCE_BASE.CALC:
      case SOURCE_BASE.SKIP: return [OPERANDS]
      // Multi-IO / PC keyboard encoder, step size from a variable or a row
      case SOURCE_BASE.EXT: return t.function === 3 || t.function === 4 ? [{ field: 'extra', first: 0 }] : []
    }
  } else {
    switch (t.base) {
      case DESTINATION_BASE.TRCK: return [{ field: 'function', first: 9 }] // track selected by variable / row
      case DESTINATION_BASE.AUTM: // slot selected by variable / row
      case DESTINATION_BASE.ENV: return [{ field: 'function', first: 8 }] // envelope selected by variable / row
      case DESTINATION_BASE.SETV: return [{ field: 'function', first: 0 }] // variable A-P or row 0-69
      case DESTINATION_BASE.SKIP:
      case DESTINATION_BASE.CALC: return [OPERANDS]
    }
  }
  return []
}

/** Applies fn to each reference code of a field's value; returns the value with the codes fn gave back. */
function mapCodes(f: ReferenceField, value: number, fn: (code: number) => number): number {
  if (!f.operands) return fn(value - f.first) + f.first
  if (value === EMPTY_KEY) return value
  return ((fn((value >> 8) - f.first) + f.first) << 8) | (fn((value & 0xff) - f.first) + f.first)
}

const tripletOf = (w: TripletWords): Triplet => ({ base: w.type.key, function: w.function.key, extra: w.extra.keyOrValue })

/** The reference codes of one side (0-15 variables A-P, 16-85 rows 0-69), in field order; none for a field that holds no reference. */
export function referenceCodes(side: Side, t: Triplet): number[] {
  const codes: number[] = []
  for (const f of referenceFields(side, t)) {
    mapCodes(f, t[f.field], (n) => { if (n >= 0 && n < VARIABLE_COUNT + ROW_COUNT) codes.push(n); return n })
  }
  return codes
}

/** The variables and rows a row refers to. Takes a Row or any object of its shape. */
export function referencesOf(row: { source: TripletWords; destination: TripletWords }): RowReferences {
  const variables = new Set<number>()
  const rows = new Set<number>()
  for (const side of ['source', 'destination'] as const) {
    const t = tripletOf(row[side])
    for (const f of referenceFields(side, t)) {
      mapCodes(f, t[f.field], (n) => {
        if (n >= 0 && n < VARIABLE_COUNT) variables.add(n)
        else if (n >= VARIABLE_COUNT && n < VARIABLE_COUNT + ROW_COUNT) rows.add(n - VARIABLE_COUNT)
        return n
      })
    }
  }
  const sorted = (s: Set<number>) => [...s].sort((a, b) => a - b)
  return { variables: sorted(variables), rows: sorted(rows) }
}

/**
 * The triplet with every variable reference renamed: a reference to variable v becomes one to
 * renamed.get(v). A variable not in renamed, and every other value, stays as it is. Throws naming the
 * value for a target that is not a variable (0-15).
 */
export function renameVariableReferences(side: Side, triplet: Triplet, renamed: ReadonlyMap<number, number>): Triplet {
  for (const [from, to] of renamed) {
    if (!Number.isInteger(to) || to < 0 || to >= VARIABLE_COUNT) {
      throw new Error('renameVariableReferences: variable ' + from + ' renamed to ' + to + ', which is not a variable (0-' + (VARIABLE_COUNT - 1) + ')')
    }
  }
  const out = { ...triplet }
  for (const f of referenceFields(side, triplet)) {
    out[f.field] = mapCodes(f, triplet[f.field], (n) => (n >= 0 && n < VARIABLE_COUNT ? renamed.get(n) ?? n : n))
  }
  return out
}

/**
 * The triplet with every row reference re-pointed: a reference to row r becomes one to moved.get(r).
 * A reference to a row not in moved, and every other value, stays as it is. Throws naming the value
 * for a target that is not a row (0-69).
 */
export function moveRowReferences(side: Side, triplet: Triplet, moved: ReadonlyMap<number, number>): Triplet {
  for (const [from, to] of moved) {
    if (!Number.isInteger(to) || to < 0 || to >= ROW_COUNT) {
      throw new Error('moveRowReferences: row ' + from + ' moved to ' + to + ', which is not a row (0-' + (ROW_COUNT - 1) + ')')
    }
  }
  const out = { ...triplet }
  for (const f of referenceFields(side, triplet)) {
    out[f.field] = mapCodes(f, triplet[f.field], (n) => {
      const to = n >= VARIABLE_COUNT && n < VARIABLE_COUNT + ROW_COUNT ? moved.get(n - VARIABLE_COUNT) : undefined
      return to === undefined ? n : to + VARIABLE_COUNT
    })
  }
  return out
}
