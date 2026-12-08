// Mark mode's block operations (plan 0012, Decisions 2, 5, 10; 0004 Decision 51). Plain data in and
// out: the inputs are never changed. A block keeps its columns; only the row it lands on is chosen.

import {
  Row, Source, SourceType, SourceFunction, SourceExtra, Destination, DestinationType, DestinationFunction, DestinationExtra,
} from './documentModel';
import { copyRow, convertOldI2c, rewriteRow, isRowInUse, type MappingWithAnnotations } from './importMapping';
import { referencesOf } from './references';
import { describeTriplet, type Side, type FieldName, type Triplet, type Version } from './lookup';
import { setField } from './setField';
import { EMPTY_LABEL } from './bases';
import { ROW_COUNT, EMPTY_KEY } from './mapLayout';
import type { Annotations } from './annotations';

/**
 * A rectangle of fields, ends included. Rows 0-69; columns 0-5: source base, function, extra,
 * destination base, function, extra (a two-value extra is one column). All six columns = whole rows.
 */
export interface Mark { firstRow: number; lastRow: number; firstColumn: number; lastColumn: number }

/** What copyBlock took: the columns it keeps, and per row a copy of the row as it was. */
export interface Block {
  firstColumn: number;
  lastColumn: number;
  /** The version of the mapping copied from (old-form I2C values convert on paste). */
  version: Version;
  /** Comment and colour only in a block of whole rows. */
  rows: { row: Row; comment?: string; color?: string }[];
}

export interface BlockResult {
  /** The rows whose words, comment or colour change, as new rows with their index; empty when nothing does. */
  rows: Row[];
  /** The mapping's Annotations after the operation, all rows; a comment or colour not in them is gone. */
  annotations: Annotations;
  warnings: string[];
}

const SIDES: Side[] = ['source', 'destination'];
const FIELDS: FieldName[] = ['base', 'function', 'extra'];
const COLUMNS = SIDES.length * FIELDS.length;

/** How a message names a row; the app passes its Row Index Format, the default is the device's hex. */
type RowName = (row: number) => string;
const hexRow: RowName = (n) => n.toString(16).toUpperCase().padStart(2, '0');

/** A paste that would run past the last row; the numbers too, for an app that words its own message. */
export class PasteFitError extends Error {
  constructor(readonly atRow: number, readonly rowCount: number, readonly overflow: number, rowName: RowName = hexRow) {
    super(`Paste: ${overflow} of ${rowCount} rows do not fit from row ${rowName(atRow)} (the last row is ${rowName(ROW_COUNT - 1)})`);
    this.name = 'PasteFitError';
  }
}

export function copyBlock(mapping: MappingWithAnnotations, mark: Mark): Block {
  checkMark(mark);
  const { firstRow, lastRow, firstColumn, lastColumn } = mark;
  const whole = isWholeRows(mark);
  const rows = mapping.document.rows.slice(firstRow, lastRow + 1).map((row, n) => ({
    row: copyRow(row, firstRow + n),
    comment: whole ? mapping.annotations.rowComments[firstRow + n] : undefined,
    color: whole ? mapping.annotations.rowColors[firstRow + n] : undefined,
  }));
  const { majorVersion, minorVersion } = mapping.document.header;
  return { firstColumn, lastColumn, version: { majorVersion, minorVersion }, rows };
}

/**
 * Pastes the block from `atRow`. 'over' writes the block's own columns over the rows there. 'insert'
 * puts whole rows in (all six fields, also from a mark of some; plan 0012, Decision 10) and moves the
 * rows below down, row references following. The pasted rows' own values and references are written as
 * copied. Throws PasteFitError when the block would run past the last row (69, 45 in hex), and
 * RowsInUseError when an insert would push rows in use off the end. `rowName` words row numbers in
 * the warnings and errors (hex by default).
 */
export function pasteBlock(
  mapping: MappingWithAnnotations, block: Block, atRow: number, mode: 'over' | 'insert', rowName: RowName = hexRow,
): BlockResult {
  checkRow('atRow', atRow);
  const over = atRow + block.rows.length - ROW_COUNT;
  if (over > 0) throw new PasteFitError(atRow, block.rows.length, over, rowName);
  if (mode === 'insert') return insert(mapping, block, atRow, rowName);
  const whole = isWholeRows(block);
  const warnings: string[] = [];
  const edit = editor(mapping);
  block.rows.forEach((copied, n) => {
    const index = atRow + n;
    // words 6-9 stay the landing row's: a paste is an edit, not a file load
    const row = copyRow(mapping.document.rows[index], index);
    for (const [s, side] of SIDES.entries()) {
      const next = tripletOf(mapping.document.rows[index], side);
      FIELDS.forEach((field, f) => {
        const column = s * FIELDS.length + f;
        if (column >= block.firstColumn && column <= block.lastColumn) next[field] = tripletOf(copied.row, side)[field];
      });
      setSide(row, side, mapping.document.rows[index], next, mapping.document.header);
    }
    // a pasted destination extra is read under the base it lands under
    if (block.lastColumn === COLUMNS - 1) {
      const warning = convertOldI2c(row, block.version, mapping.document.header, rowName);
      if (warning) warnings.push(warning);
    }
    edit.put(row, whole ? { comment: copied.comment, color: copied.color } : undefined);
  });
  return { ...edit.result(), warnings };
}

/** An insert that would push rows in use off the end; the numbers too, as PasteFitError has. */
export class RowsInUseError extends Error {
  constructor(readonly atRow: number, readonly rowCount: number, readonly rows: number[], rowName: RowName = hexRow) {
    super(`Insert: ${rows.length > 1 ? 'rows' : 'row'} ${rows.map((n) => rowName(n)).join(', ')} would be pushed off the end`);
    this.name = 'RowsInUseError';
  }
}

function insert(mapping: MappingWithAnnotations, block: Block, atRow: number, rowName: RowName): BlockResult {
  const count = block.rows.length;
  const used = mapping.document.rows.slice(ROW_COUNT - count).flatMap((row, n) => (isRowInUse(row) ? [ROW_COUNT - count + n] : []));
  if (used.length) throw new RowsInUseError(atRow, count, used, rowName);
  const warnings: string[] = [];
  const pasted = block.rows.map((copied, n): Slot => {
    // a new row's words 6-9: a paste is an edit, not a file load
    const row = new Row(atRow + n);
    const empty = new Row(atRow + n);
    for (const side of SIDES) setSide(row, side, empty, tripletOf(copied.row, side), mapping.document.header);
    const warning = convertOldI2c(row, block.version, mapping.document.header, rowName);
    if (warning) warnings.push(warning);
    return { row, comment: copied.comment, color: copied.color };
  });
  const old = [...Array(ROW_COUNT - count).keys()];
  const result = rearrange(mapping, [...old.slice(0, atRow), ...pasted, ...old.slice(atRow)], 'pushed off the end', rowName);
  return { ...result, warnings: [...warnings, ...result.warnings] };
}

/**
 * Removes the marked rows (whole rows, whatever columns the mark has) and moves the rows below up;
 * row references follow. A reference to a deleted row keeps its number and is warned about (plan
 * 0012, Decision 9). `rowName` words row numbers in the warnings (hex by default).
 */
export function deleteRows(
  mapping: MappingWithAnnotations, mark: Pick<Mark, 'firstRow' | 'lastRow'>, rowName: RowName = hexRow,
): BlockResult {
  checkMark({ firstRow: mark.firstRow, lastRow: mark.lastRow, firstColumn: 0, lastColumn: COLUMNS - 1 });
  const kept = [...Array(ROW_COUNT).keys()].filter((i) => i < mark.firstRow || i > mark.lastRow);
  const empty = Array.from({ length: ROW_COUNT - kept.length }, (_, n): Slot => ({ row: new Row(kept.length + n) }));
  return rearrange(mapping, [...kept, ...empty], 'deleted', rowName);
}

/** What a row position holds after a move: an old row (its index), or a new one. */
type Slot = number | { row: Row; comment?: string; color?: string };

/**
 * The mapping with its rows laid out as `slots` says: moved rows keep all ten words, comment and
 * colour, and every reference to a moved row follows it. `lost` words the warnings about rows left out.
 */
function rearrange(mapping: MappingWithAnnotations, slots: Slot[], lost: string, rowName: RowName): BlockResult {
  const { rows, header } = mapping.document;
  const { rowComments, rowColors } = mapping.annotations;
  const moves = new Map<number, number>();
  slots.forEach((slot, to) => { if (typeof slot === 'number') moves.set(slot, to); });
  const warnings: string[] = [];
  const edit = editor(mapping);
  slots.forEach((slot, index) => {
    if (typeof slot !== 'number') {
      edit.put(slot.row, { comment: slot.comment, color: slot.color });
      return;
    }
    for (const target of referencesOf(rows[slot]).rows) {
      if (!moves.has(target)) warnings.push(`Row ${rowName(index)} reads row ${rowName(target)}, which was ${lost}; check it by hand`);
    }
    const row = copyRow(rows[slot], index);
    rewriteRow(row, new Map(), moves, header);
    edit.put(row, { comment: rowComments[slot], color: rowColors[slot] });
  });
  // a pushed-off row is not in use, but may hold a comment or colour
  if (lost !== 'deleted') {
    rows.forEach((_, i) => {
      if (moves.has(i)) return;
      const what = [rowComments[i] !== undefined && 'comment', rowColors[i] !== undefined && 'colour'].filter(Boolean).join(' and ');
      if (what) warnings.push(`The ${what} of row ${rowName(i)} was dropped with the row pushed off the end`);
    });
  }
  return { ...edit.result(), warnings };
}

/**
 * Empties the marked fields, and as clearing a field does, the fields after them in that half.
 * Whole rows also lose their comment and colour.
 */
export function emptyBlock(mapping: MappingWithAnnotations, mark: Mark): BlockResult {
  checkMark(mark);
  const edit = editor(mapping);
  for (let index = mark.firstRow; index <= mark.lastRow; index++) {
    const old = mapping.document.rows[index];
    const row = copyRow(old, index);
    for (const [s, side] of SIDES.entries()) {
      const f = FIELDS.findIndex((_, f) => s * FIELDS.length + f >= mark.firstColumn && s * FIELDS.length + f <= mark.lastColumn);
      if (f >= 0) setSide(row, side, old, setField(side, FIELDS[f], tripletOf(old, side), EMPTY_KEY), mapping.document.header);
    }
    edit.put(row, isWholeRows(mark) ? {} : undefined);
  }
  return { ...edit.result(), warnings: [] };
}

/** Collects the rows that change and the Annotations after. `notes` replaces a row's comment and colour. */
function editor(mapping: MappingWithAnnotations) {
  const rows: Row[] = [];
  const rowComments = { ...mapping.annotations.rowComments };
  const rowColors = { ...mapping.annotations.rowColors };
  const write = (record: Record<number, string>, index: number, value: string | undefined) => {
    if (value === record[index]) return false;
    if (value === undefined) delete record[index];
    else record[index] = value;
    return true;
  };
  return {
    put(row: Row, notes?: { comment?: string; color?: string }) {
      const comment = notes ? write(rowComments, row.index, notes.comment) : false;
      const color = notes ? write(rowColors, row.index, notes.color) : false;
      if (comment || color || !sameWords(row, mapping.document.rows[row.index])) rows.push(row);
    },
    result: () => ({ rows, annotations: { rowComments, rowColors, globalComment: mapping.annotations.globalComment } }),
  };
}

const tripletOf = (row: Row, side: Side): Triplet =>
  ({ base: row[side].type.key, function: row[side].function.key, extra: row[side].extra.keyOrValue });

const allWords = (row: Row) => [...SIDES.flatMap((s) => Object.values(tripletOf(row, s))), row.unused1, row.unused2, row.unused3, row.unused4];
const sameWords = (a: Row, b: Row) => allWords(a).every((w, i) => w === allWords(b)[i]);

/** Puts the words into one side of `row`, labelled for this mapping; unchanged words keep the old objects. */
function setSide(row: Row, side: Side, old: Row, next: Triplet, version: Version): void {
  const before = tripletOf(old, side);
  const same = FIELDS.every((f) => next[f] === before[f]);
  const meaning = describeTriplet(side, next, version);
  const label = (f: FieldName): [number, string, string] => [next[f], meaning[f].label, meaning[f].empty ? EMPTY_LABEL : meaning[f].longName];
  if (side === 'source') {
    row.source = same ? new Source(old.source.type, old.source.function, old.source.extra)
      : new Source(new SourceType(...label('base')), new SourceFunction(...label('function')), new SourceExtra(...label('extra')));
  } else {
    row.destination = same ? new Destination(old.destination.type, old.destination.function, old.destination.extra)
      : new Destination(new DestinationType(...label('base')), new DestinationFunction(...label('function')), new DestinationExtra(...label('extra')));
  }
}

const isWholeRows = (m: { firstColumn: number; lastColumn: number }) => m.firstColumn === 0 && m.lastColumn === COLUMNS - 1;

function checkRow(field: string, value: number): void {
  if (!Number.isInteger(value) || value < 0 || value >= ROW_COUNT) throw new Error(`Mark: ${field} ${value} is not a row (0-${ROW_COUNT - 1})`);
}

function checkMark(mark: Mark): void {
  checkRow('firstRow', mark.firstRow);
  checkRow('lastRow', mark.lastRow);
  for (const field of ['firstColumn', 'lastColumn'] as const) {
    const value = mark[field];
    if (!Number.isInteger(value) || value < 0 || value >= COLUMNS) throw new Error(`Mark: ${field} ${value} is not a column (0-${COLUMNS - 1})`);
  }
  if (mark.firstRow > mark.lastRow) throw new Error(`Mark: firstRow (${mark.firstRow}) is after lastRow (${mark.lastRow})`);
  if (mark.firstColumn > mark.lastColumn) throw new Error(`Mark: firstColumn (${mark.firstColumn}) is after lastColumn (${mark.lastColumn})`);
}
