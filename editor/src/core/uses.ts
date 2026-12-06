// Who reads and who writes each variable (A-P) and each row result (plan 0003, Decisions 10, 13),
// built on the reference list in references.ts. Row numbers are 0-69, sorted, no repeats.

import type { MappingDocument } from './documentModel.js'
import { referenceCodes } from './references.js'
import { isRowInUse } from './importMapping.js'
import { SOURCE_BASE, DESTINATION_BASE } from './bases.js'
import { ROW_COUNT, VARIABLE_COUNT, EMPTY_KEY } from './mapLayout.js'

export interface Uses {
  /** The rows that read, and the rows that write, this variable or row result. */
  reads: number[]
  writes: number[]
}

export interface DocumentUses {
  /** Variables A-P, 16 entries. */
  variables: Uses[]
  /** Row results 00-45 (0-69), 70 entries. */
  rows: Uses[]
}

/**
 * Rules: SETV writes its target; a VAR source with a value (extra not 0, not empty) writes and reads
 * its variable or row; VAR with SRC (extra 0, or empty) reads; CALC/SKIP operands, "selected by variable
 * or row" (TRCK, AUTM, ENV) and the encoder step size read. A row in use writes its own result.
 */
export function usesOf(document: MappingDocument): DocumentUses {
  const reads = new Map<number, Set<number>>()
  const writes = new Map<number, Set<number>>()
  const add = (m: Map<number, Set<number>>, code: number, row: number): void => {
    const s = m.get(code) ?? new Set<number>()
    s.add(row)
    m.set(code, s)
  }
  document.rows.forEach((row, n) => {
    if (!isRowInUse(row)) return
    add(writes, VARIABLE_COUNT + n, n)
    const s = { base: row.source.type.key, function: row.source.function.key, extra: row.source.extra.keyOrValue }
    const d = { base: row.destination.type.key, function: row.destination.function.key, extra: row.destination.extra.keyOrValue }
    const setsValue = s.base === SOURCE_BASE.VAR && s.extra !== 0 && s.extra !== EMPTY_KEY
    for (const code of referenceCodes('source', s)) {
      add(reads, code, n)
      if (setsValue) add(writes, code, n)
    }
    for (const code of referenceCodes('destination', d)) {
      add(d.base === DESTINATION_BASE.SETV ? writes : reads, code, n)
    }
  })
  const list = (m: Map<number, Set<number>>, code: number): number[] => [...(m.get(code) ?? [])].sort((a, b) => a - b)
  const of = (code: number): Uses => ({ reads: list(reads, code), writes: list(writes, code) })
  return {
    variables: Array.from({ length: VARIABLE_COUNT }, (_, v) => of(v)),
    rows: Array.from({ length: ROW_COUNT }, (_, r) => of(VARIABLE_COUNT + r)),
  }
}
