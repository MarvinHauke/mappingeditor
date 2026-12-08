// Import into a mapping (plan 0001, Decisions 12, 14, 16, 18; plan 0010, Decisions 1-5, 7-11).

import {
  MappingDocument, Header, Row, Source, SourceFunction, SourceExtra, Destination, DestinationFunction, DestinationExtra, Variable,
} from './documentModel.js'
import { EMPTY_LABEL } from './bases.js'
import type { Annotations } from './annotations.js'
import { referencesOf, moveRowReferences, renameVariableReferences } from './references.js'
import { ROW_COUNT, VARIABLE_COUNT, EMPTY_KEY, isV303OrLater } from './mapLayout.js'
import { describeTriplet, convertOldI2cExtra, type Version } from './lookup.js'

/** A mapping (what a .MAP holds) together with its Annotations. */
export interface MappingWithAnnotations {
  document: MappingDocument
  annotations: Annotations
}

export type ImportChoice =
  /** The whole file: all 70 rows, the 16 variables, the header and the name, as read. */
  | { kind: 'whole-file'; rowComments: boolean; rowColors: boolean; globalComment: boolean }
  /** Rows first..last of the file at row `at`; never name or version; the variables its rows use come along by the variable merge (plan 0010). */
  | { kind: 'block'; first: number; last: number; at: number; rowComments: boolean; rowColors: boolean }

export interface ImportResult {
  /** A new document; the inputs are not changed. */
  document: MappingDocument
  /** New Annotations. */
  annotations: Annotations
  /** The target rows written; null when nothing fit. */
  rows: { first: number; last: number } | null
  /** Rows of a block left out because they ran past row 69. */
  cut: number
  /** Variables of a block import that moved to another letter (0-15 for A-P); empty when none moved. */
  renames: { from: number; to: number }[]
  warnings: string[]
}

const hex = (n: number) => n.toString(16).toUpperCase().padStart(2, '0')

/**
 * Imports rows (and for a whole file: header, name and variables) from `from` into `into`.
 * Each row is copied with all 10 words. Throws an error naming the field and value for a bad range.
 * A whole-file import is meant for an empty slot (GLOSSARY); the app decides when to offer it, this
 * function takes the whole file whatever `into` holds.
 */
export function importMapping(into: MappingWithAnnotations, from: MappingWithAnnotations, choice: ImportChoice): ImportResult {
  if (choice.kind === 'whole-file') {
    const document = new MappingDocument(
      copyHeader(from.document.header),
      from.document.rows.map((row, i) => copyRow(row, i)),
      from.document.variables.map((v) => new Variable(v.name, v.value)),
    )
    const annotations: Annotations = {
      rowComments: { ...(choice.rowComments ? from : into).annotations.rowComments },
      rowColors: { ...(choice.rowColors ? from : into).annotations.rowColors },
      globalComment: (choice.globalComment ? from : into).annotations.globalComment,
    }
    return { document, annotations, rows: { first: 0, last: ROW_COUNT - 1 }, cut: 0, renames: [], warnings: [] }
  }

  const { first, last, at } = choice
  rowNumber('first', first)
  rowNumber('last', last)
  rowNumber('at', at)
  if (first > last) throw new Error(`Import: first (${first}) is after last (${last})`)

  const count = Math.min(last - first + 1, ROW_COUNT - at)
  const shift = at - first
  const i2cWarnings: string[] = []
  const imported = Array.from({ length: Math.max(count, 0) }, (_, n) => {
    const copy = copyRow(from.document.rows[first + n], at + n)
    const converted = convertOldI2c(copy, from.document.header, into.document.header)
    if (converted) i2cWarnings.push(converted)
    return copy
  })
  const kept = into.document.rows.filter((_, i) => i < at || i >= at + count)

  // Plan 0010: the imported rows bring their variables; a letter in use moves to the first free one
  const renames = planRenames(imported, kept, into.document)
  const renamed = new Map(renames.map((r) => [r.from, r.to]))
  const rowMoves = new Map(Array.from({ length: count }, (_, n) => [first + n, at + n] as [number, number]))
  const outside: string[] = []
  imported.forEach((row) => {
    for (const target of referencesOf(row).rows) {
      if (!rowMoves.has(target)) outside.push(`Row ${hex(row.index)} refers to row ${hex(target)}, which was not imported; check it by hand`)
    }
    rewriteRow(row, renamed, rowMoves, into.document.header)
  })

  const variables = into.document.variables.map((v) => new Variable(v.name, v.value))
  const usedByImported = new Set(imported.flatMap((row) => referencesOf(row).variables))
  for (const v of usedByImported) variables[v].value = from.document.variables[renameBack(v, renames)].value
  const rows = into.document.rows.map((row, i) => (i < at || i >= at + count ? copyRow(row, i) : imported[i - at]))
  const document = new MappingDocument(copyHeader(into.document.header), rows, variables)

  const moved = (record: Record<number, string>, source: Record<number, string>) => {
    const out: Record<number, string> = {}
    for (const [key, value] of Object.entries(record)) {
      const i = Number(key)
      if (i < at || i >= at + count) out[i] = value
    }
    for (let i = at; i < at + count; i++) {
      const value = source[i - shift]
      if (value !== undefined) out[i] = value
    }
    return out
  }
  const annotations: Annotations = {
    rowComments: choice.rowComments
      ? moved(into.annotations.rowComments, from.annotations.rowComments) : { ...into.annotations.rowComments },
    rowColors: choice.rowColors
      ? moved(into.annotations.rowColors, from.annotations.rowColors) : { ...into.annotations.rowColors },
    globalComment: into.annotations.globalComment,
  }

  return {
    document,
    annotations,
    rows: count > 0 ? { first: at, last: at + count - 1 } : null,
    cut: last - first + 1 - count,
    renames,
    warnings: [...i2cWarnings, ...outside],
  }
}

/** One side of a row as isRowInUse reads it: the triplet's three words. */
export interface TripletWordsView {
  type: { key: number }
  function: { key: number }
  extra: { keyOrValue: number }
}

/** What isRowInUse reads of a row (words 0-5): a Row, or any object of that shape (e.g. a Vue-unwrapped row). */
export interface RowWordsView {
  source: TripletWordsView
  destination: TripletWordsView
}

/** A row is in use when any of words 0-5 (source and destination triplets) is not 0xFFFF. */
export function isRowInUse(row: RowWordsView): boolean {
  return [row.source.type.key, row.source.function.key, row.source.extra.keyOrValue,
    row.destination.type.key, row.destination.function.key, row.destination.extra.keyOrValue]
    .some((word) => word !== EMPTY_KEY)
}

/** "Empty slot" (Decision 20): no row in use and all 16 variables 0. */
export function isEmptyMapping(document: MappingDocument): boolean {
  return !document.rows.some(isRowInUse) && document.variables.every((v) => v.value === 0)
}

/**
 * Decision 9: which variables of the imported rows move, and where to. A letter keeps its place when
 * no row the mapping keeps uses it and its start value is 0; the others take the free letters in order.
 */
function planRenames(imported: Row[], kept: Row[], into: MappingDocument): { from: number; to: number }[] {
  const wanted = [...new Set(imported.flatMap((row) => referencesOf(row).variables))].sort((a, b) => a - b)
  const taken = new Set(kept.flatMap((row) => referencesOf(row).variables))
  into.variables.forEach((v, i) => { if (v.value !== 0) taken.add(i) })
  const colliding = wanted.filter((v) => taken.has(v))
  const free: number[] = []
  for (let v = 0; v < VARIABLE_COUNT; v++) if (!taken.has(v) && !wanted.includes(v)) free.push(v)
  if (colliding.length > free.length) {
    const n = colliding.length
    throw new Error(`Import: needs ${n} free variable${n === 1 ? '' : 's'}, ${free.length} ${free.length === 1 ? 'is' : 'are'} free`)
  }
  return colliding.map((from, n) => ({ from, to: free[n] }))
}

/** The letter a variable had in the file, given the renames. */
const renameBack = (v: number, renames: { from: number; to: number }[]) => renames.find((r) => r.to === v)?.from ?? v

/** Renames variable references and moves row references of one imported row, relabelling its fields. */
export function rewriteRow(row: Row, renamed: ReadonlyMap<number, number>, rowMoves: ReadonlyMap<number, number>, header: Header): void {
  const side = (s: 'source' | 'destination') => {
    const t = row[s]
    const triplet = { base: t.type.key, function: t.function.key, extra: t.extra.keyOrValue }
    const next = moveRowReferences(s, renameVariableReferences(s, triplet, renamed), rowMoves)
    if (next.function === triplet.function && next.extra === triplet.extra) return null
    return { triplet: next, meaning: describeTriplet(s, next, header) }
  }
  const text = (f: { empty: boolean; longName: string }) => (f.empty ? EMPTY_LABEL : f.longName)
  const src = side('source')
  if (src) {
    row.source = new Source(row.source.type,
      new SourceFunction(src.triplet.function, src.meaning.function.label, text(src.meaning.function)),
      new SourceExtra(src.triplet.extra, src.meaning.extra.label, text(src.meaning.extra)))
  }
  const dst = side('destination')
  if (dst) {
    row.destination = new Destination(row.destination.type,
      new DestinationFunction(dst.triplet.function, dst.meaning.function.label, text(dst.meaning.function)),
      new DestinationExtra(dst.triplet.extra, dst.meaning.extra.label, text(dst.meaning.extra)))
  }
}

const I2C_DESTINATION = 6
const hex4 = (n: number) => n.toString(16).toUpperCase().padStart(4, '0')

/**
 * Decision 17 (corrected): a row from a file below 3.03 going into a 3.03 mapping gets its old-form
 * I2C extra (00pp) converted as the NerdSEQ converts it on load: address 31, for every function.
 * Relabels the row's I2C extra for the mapping it lands in. Decision 25: address 00 from a 3.03 file
 * into a mapping below 3.03 is kept, with a warning. Returns the warning, or null.
 */
export function convertOldI2c(row: Row, fromHeader: Version, intoHeader: Version, rowName: (row: number) => string = hex): string | null {
  const d = row.destination
  if (d.type.key !== I2C_DESTINATION || d.extra.keyOrValue === EMPTY_KEY) return null
  const intoNew = isV303OrLater(intoHeader.majorVersion, intoHeader.minorVersion)
  const fromNew = isV303OrLater(fromHeader.majorVersion, fromHeader.minorVersion)
  const old = d.extra.keyOrValue
  const value = (intoNew ? convertOldI2cExtra(old, fromHeader) : null) ?? old
  const extra = describeTriplet('destination', { base: d.type.key, function: d.function.key, extra: value }, intoHeader).extra
  row.destination = new Destination(d.type, d.function, new DestinationExtra(value, extra.label, extra.longName))
  if (value !== old) return `Row ${rowName(row.index)}: I2C extra ${hex4(old)} → ${hex4(value)}, as the NerdSEQ converts files below 3.03`
  // Decision 25: address 00 from a 3.03 file has no old form; the value is kept, the device reads 31
  const readAs = fromNew ? convertOldI2cExtra(old, intoHeader) : null
  if (readAs !== null) {
    return `Row ${rowName(row.index)}: I2C extra ${hex4(old)} reads as address ${hex(readAs >> 8)} in a mapping below 3.03`
  }
  return null
}

/** The header, every field and byte, as one copy (name, version, bytes 30-69, filename bytes as read). */
function copyHeader(header: Header): Header {
  const copy = new Header(header.headerText, header.majorVersion, header.minorVersion, header.variant, header.fileName)
  copy.reserved = header.reserved.slice()
  copy.fileNameBytes = header.fileNameBytes ? header.fileNameBytes.slice() : null
  return copy
}

/** A row with all 10 words (and the editor-only fields), at a new index. */
export function copyRow(row: Row, index: number): Row {
  const copy = new Row(
    index,
    new Source(row.source.type, row.source.function, row.source.extra),
    new Destination(row.destination.type, row.destination.function, row.destination.extra),
    row.channel, row.minValue, row.maxValue, row.offset,
  )
  copy.unused1 = row.unused1
  copy.unused2 = row.unused2
  copy.unused3 = row.unused3
  copy.unused4 = row.unused4
  return copy
}

function rowNumber(field: string, value: number): void {
  if (!Number.isInteger(value) || value < 0 || value >= ROW_COUNT) {
    throw new Error(`Import: ${field} ${value} is not a row number (0-${ROW_COUNT - 1})`)
  }
}
