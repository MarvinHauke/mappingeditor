// Mark mode's block operations (plan 0012 step 1, Decisions 2, 5, 10).
import { describe, it, expect } from 'vitest';
import {
  copyBlock, pasteBlock, emptyBlock, deleteRows, PasteFitError, RowsInUseError, packExtra, readMap, writeMap, MappingDocument, SOURCE_BASE as S, DESTINATION_BASE as D, EMPTY_KEY as E,
  type Mark, type BlockResult, type MappingWithAnnotations,
} from './index';

/** A mapping from the words 0-5 of some rows, read back through a .MAP so labels are the reader's. */
function mapping(rows: Record<number, number[]>, minorVersion = 3): MappingWithAnnotations {
  const bytes = writeMap(new MappingDocument());
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  for (const [row, words] of Object.entries(rows)) words.forEach((w, i) => view.setUint16(70 + Number(row) * 20 + i * 2, w, true));
  const { document } = readMap(bytes);
  document.header.minorVersion = minorVersion;
  return { document, annotations: { rowComments: {}, rowColors: {}, globalComment: 'g' } };
}
const words = (r: { source: any; destination: any }) => [r.source, r.destination].flatMap((s) => [s.type.key, s.function.key, s.extra.keyOrValue]);
const labels = (r: { source: any; destination: any }) => [r.source, r.destination].flatMap((s) => [s.type, s.function, s.extra].map((f) => [f.abbr, f.description]));
const apply = (m: MappingWithAnnotations, result: BlockResult) => {
  for (const row of result.rows) m.document.rows[row.index] = row;
  m.annotations = result.annotations;
  return m;
};
const mark = (firstRow: number, lastRow = firstRow, firstColumn = 0, lastColumn = 5): Mark => ({ firstRow, lastRow, firstColumn, lastColumn });

const A = [S.CALC, 0, 0x0a64, D.I2C, 0, 0x3101];
const B = [S.CV, 1, 2, D.SETV, 0, 0];
const EMPTY = [E, E, E, E, E, E];

describe('copy and paste over', () => {
  it('pastes rows at another row, the source unchanged, labels as a reader gives them', () => {
    const m = mapping({ 0: A, 1: B });
    const result = pasteBlock(m, copyBlock(m, mark(0, 1)), 10, 'over');
    expect(result.rows.map((r) => r.index)).toEqual([10, 11]);
    expect(result.rows.map(words)).toEqual([A, B]);
    expect(words(m.document.rows[10])).toEqual(EMPTY);
    const read = mapping({ 10: A, 11: B });
    expect(result.rows.map(labels)).toEqual([10, 11].map((i) => labels(read.document.rows[i])));
  });
  it('a block lands in its own columns and leaves the others', () => {
    const m = mapping({ 0: A, 5: B });
    const [row] = pasteBlock(m, copyBlock(m, mark(0, 0, 1, 3)), 5, 'over').rows;
    expect(words(row)).toEqual([S.CV, 0, 0x0a64, D.I2C, 0, 0]);
    expect(labels(row)).toEqual(labels(mapping({ 5: words(row) }).document.rows[5]));
  });
  it('the block is a copy: later edits do not reach it', () => {
    const m = mapping({ 0: A });
    const block = copyBlock(m, mark(0));
    apply(m, emptyBlock(m, mark(0)));
    expect(words(pasteBlock(m, block, 3, 'over').rows[0])).toEqual(A);
  });
  it('whole rows take comment and colour, a partial block does not; words 6-9 stay the landing row\'s', () => {
    const m = mapping({ 0: A });
    m.document.rows[0].unused4 = 7;
    m.document.rows[2].unused4 = 5;
    m.annotations.rowComments[0] = 'hello';
    m.annotations.rowColors[0] = 'red';
    m.annotations.rowComments[2] = 'old';
    const whole = pasteBlock(m, copyBlock(m, mark(0)), 2, 'over');
    expect(whole.rows[0].unused4).toBe(5);
    expect(whole.annotations).toEqual({ rowComments: { 0: 'hello', 2: 'hello' }, rowColors: { 0: 'red', 2: 'red' }, globalComment: 'g' });
    const part = pasteBlock(m, copyBlock(m, mark(0, 0, 0, 2)), 2, 'over');
    expect(part.annotations).toEqual(m.annotations);
    expect(part.rows[0].unused4).toBe(5);
    expect(m.annotations.rowComments[2]).toBe('old');
  });
  it('a whole empty row without comment pasted over removes the target comment', () => {
    const m = mapping({});
    m.annotations.rowComments[2] = 'old';
    const result = pasteBlock(m, copyBlock(m, mark(0)), 2, 'over');
    expect(result.rows.map((r) => r.index)).toEqual([2]);
    expect(result.annotations.rowComments).toEqual({});
  });
  it('rows that do not change are not in the result', () => {
    const m = mapping({ 0: A, 1: A });
    expect(pasteBlock(m, copyBlock(m, mark(0)), 1, 'over').rows).toEqual([]);
  });
  it('keeps unknown values and row references as they are', () => {
    const odd = [999, 999, 999, S.CALC, 0, 0x1a1b];
    const m = mapping({ 0: odd });
    expect(words(pasteBlock(m, copyBlock(m, mark(0)), 9, 'over').rows[0])).toEqual(odd);
  });
  it('refuses a block that runs past row 45', () => {
    const m = mapping({});
    const block = copyBlock(m, mark(0, 2));
    expect(() => pasteBlock(m, block, 68, 'over')).toThrow(/1 of 3 rows .*row 44/);
    expect(() => pasteBlock(m, block, 68, 'over')).toThrow(PasteFitError);
    expect(() => pasteBlock(m, block, 68, 'over')).toThrow(expect.objectContaining({ atRow: 68, rowCount: 3, overflow: 1 }));
    expect(pasteBlock(m, block, 67, 'over').rows).toEqual([]);
  });
  it('an old-form I2C extra converts by the base it lands under', () => {
    const old = mapping({ 0: [E, E, E, D.SETV, 0, 0x0005], 1: [E, E, E, D.I2C, 0, 0x0005] }, 0);
    const target = mapping({ 4: [E, E, E, D.I2C, 0, 0], 5: [E, E, E, D.SETV, 0, 0] });
    const result = pasteBlock(target, copyBlock(old, mark(0, 1, 5, 5)), 4, 'over');
    expect(result.rows.map((r) => r.destination.extra.keyOrValue)).toEqual([0x3105, 0x0005]);
    expect(result.warnings).toEqual([expect.stringContaining('Row 04')]);
  });
  it('converts an old-form I2C extra pasted from a mapping below 3.03 into a 3.03 one', () => {
    const old = mapping({ 0: [E, E, E, D.I2C, 0, 0x0005] }, 0);
    const result = pasteBlock(mapping({}), copyBlock(old, mark(0)), 4, 'over');
    expect(result.rows[0].destination.extra.keyOrValue).toBe(0x3105);
    expect(result.warnings).toEqual([expect.stringContaining('Row 04: I2C extra 0005')]);
    expect(pasteBlock(mapping({}), copyBlock(old, mark(0, 0, 0, 4)), 4, 'over').warnings).toEqual([]);
    expect(pasteBlock(old, copyBlock(old, mark(0)), 4, 'over').rows[0].destination.extra.keyOrValue).toBe(0x0005);
  });
});

describe('empty', () => {
  it('empties the marked fields and the fields after them in that half', () => {
    const m = mapping({ 0: A, 1: B });
    const result = emptyBlock(m, mark(0, 1, 1, 3));
    expect(result.rows.map(words)).toEqual([[S.CALC, E, E, E, E, E], [S.CV, E, E, E, E, E]]);
    expect(labels(result.rows[0])).toEqual(labels(mapping({ 0: words(result.rows[0]) }).document.rows[0]));
    expect(words(m.document.rows[0])).toEqual(A);
  });
  it('an extra empties alone', () => {
    expect(words(emptyBlock(mapping({ 0: A }), mark(0, 0, 2, 2)).rows[0])).toEqual([S.CALC, 0, E, D.I2C, 0, 0x3101]);
  });
  it('whole rows also lose comment and colour, partial ones keep them', () => {
    const m = mapping({ 0: A });
    m.annotations.rowComments = { 0: 'c', 1: 'only a comment' };
    m.annotations.rowColors = { 0: 'red' };
    expect(emptyBlock(m, mark(0, 0, 0, 4)).annotations).toEqual(m.annotations);
    const result = emptyBlock(m, mark(0, 2));
    expect(result.rows.map((r) => r.index)).toEqual([0, 1]);
    expect(result.annotations).toEqual({ rowComments: {}, rowColors: {}, globalComment: 'g' });
    expect(m.annotations.rowComments[0]).toBe('c');
  });
});

// Plan 0012 Decision 20: the device does not tell a six-field mark from a row mark.
describe('a mark over all six fields takes comments and colours', () => {
  const sixFields: Mark = { firstRow: 0, lastRow: 1, firstColumn: 0, lastColumn: 5 };
  const annotated = () => {
    const m = mapping({ 0: A, 1: B });
    m.annotations.rowComments = { 0: 'a', 1: 'b' };
    m.annotations.rowColors = { 1: 'red' };
    return m;
  };
  it('on copy and paste over', () => {
    const m = annotated();
    const result = pasteBlock(m, copyBlock(m, sixFields), 4, 'over');
    expect(result.annotations.rowComments).toEqual({ 0: 'a', 1: 'b', 4: 'a', 5: 'b' });
    expect(result.annotations.rowColors).toEqual({ 1: 'red', 5: 'red' });
  });
  it('on empty', () => {
    const m = annotated();
    expect(emptyBlock(m, sixFields).annotations).toEqual({ rowComments: {}, rowColors: {}, globalComment: 'g' });
  });
});

describe('a bad mark or row is refused, naming it', () => {
  const m = mapping({});
  it.each([
    [mark(-1), /firstRow -1/], [mark(0, 70), /lastRow 70/], [mark(3, 2), /firstRow/],
    [mark(0, 0, -1, 2), /firstColumn -1/], [mark(0, 0, 0, 6), /lastColumn 6/], [mark(0, 0, 4, 3), /firstColumn/],
  ])('%o', (bad, message) => {
    expect(() => copyBlock(m, bad)).toThrow(message);
    expect(() => emptyBlock(m, bad)).toThrow(message);
  });
  it('atRow', () => {
    expect(() => pasteBlock(m, copyBlock(m, mark(0)), 70, 'over')).toThrow(/atRow 70/);
  });
});

// Plan 0012 step 2, Decisions 6, 10: insert moves whole rows and renumbers row references.
const rowOp = (n: number) => 26 + n; // CALC operand code of row n
const reads = (a: number, b: number) => [S.CALC, 0, packExtra('operands', [rowOp(a), rowOp(b)]), E, E, E];
const after = (m: MappingWithAnnotations, result: BlockResult) => apply(m, result).document.rows.map(words);

describe('insert', () => {
  it('writes the block at the row and moves the rows below down, with their comments and colours', () => {
    const m = mapping({ 0: A, 1: B, 5: A });
    m.annotations.rowComments = { 0: 'a', 1: 'b' };
    m.annotations.rowColors = { 5: 'red' };
    const rows = after(m, pasteBlock(m, copyBlock(m, mark(5)), 1, 'insert'));
    expect(rows.slice(0, 7)).toEqual([A, A, B, EMPTY, EMPTY, EMPTY, A]);
    expect(rows).toHaveLength(70);
    expect(m.annotations).toEqual({ rowComments: { 0: 'a', 2: 'b' }, rowColors: { 1: 'red', 6: 'red' }, globalComment: 'g' });
    expect(m.document.rows.map((r) => r.index)).toEqual([...Array(70).keys()]);
  });
  it('inserts whole rows also from a mark of some fields (Decision 10), without comment', () => {
    const m = mapping({ 0: A });
    m.annotations.rowComments = { 0: 'a' };
    const rows = after(m, pasteBlock(m, copyBlock(m, mark(0, 0, 1, 1)), 3, 'insert'));
    expect(rows[3]).toEqual(A);
    expect(m.annotations.rowComments).toEqual({ 0: 'a' });
  });
  it('row references of the mapping follow; the inserted rows keep theirs as copied', () => {
    const m = mapping({ 0: reads(1, 2), 1: B, 2: B, 3: reads(2, 3) });
    const copied = copyBlock(m, mark(3));
    const result = pasteBlock(m, copied, 2, 'insert');
    const rows = after(m, result);
    expect(rows[0]).toEqual(reads(1, 3));
    expect(rows[2]).toEqual(reads(2, 3));
    expect(rows[4]).toEqual(reads(3, 4));
    expect(result.warnings).toEqual([]);
    expect(labels(m.document.rows[4])).toEqual(labels(mapping({ 4: reads(3, 4) }).document.rows[4]));
  });
  it('returns only the rows that change', () => {
    const m = mapping({ 0: A, 1: B });
    expect(pasteBlock(m, copyBlock(m, mark(0)), 1, 'insert').rows.map((r) => r.index)).toEqual([1, 2]);
  });
  it('moves words 6-9 with their row; an inserted row gets a new row\'s', () => {
    const m = mapping({ 0: A, 1: B });
    m.document.rows[0].unused1 = 5;
    m.document.rows[1].unused1 = 6;
    after(m, pasteBlock(m, copyBlock(m, mark(0)), 1, 'insert'));
    expect(m.document.rows.slice(0, 3).map((r) => r.unused1)).toEqual([5, E, 6]);
  });
  it('is refused when rows in use would fall off the end, naming them', () => {
    const m = mapping({ 0: A, 68: B });
    const insert = () => pasteBlock(m, copyBlock(m, mark(0, 1)), 3, 'insert');
    expect(insert).toThrow(RowsInUseError);
    expect(insert).toThrow('Insert: row 44 would be pushed off the end');
    try { insert(); } catch (e) { expect((e as RowsInUseError).rows).toEqual([68]); }
  });
  it('is refused when the block does not fit from the row', () => {
    const m = mapping({ 0: A });
    expect(() => pasteBlock(m, copyBlock(m, mark(0, 1)), 69, 'insert')).toThrow(PasteFitError);
  });
  it('warns about a reference to a pushed-off row and a comment lost with it', () => {
    const m = mapping({ 0: reads(69, 1) });
    m.annotations.rowComments = { 69: 'end' };
    const result = pasteBlock(m, copyBlock(m, mark(1)), 5, 'insert');
    expect(result.warnings).toEqual([
      'Row 00 reads row 45, which was pushed off the end; check it by hand',
      'The comment of row 45 was dropped with the row pushed off the end',
    ]);
    expect(words(apply(m, result).document.rows[0])).toEqual(reads(69, 1));
    expect(m.annotations.rowComments).toEqual({});
  });
  it('converts an old I2C word as paste over does', () => {
    const old = mapping({ 0: [E, E, E, D.I2C, 0, 5] }, 2);
    const m = mapping({});
    const result = pasteBlock(m, copyBlock(old, mark(0)), 0, 'insert');
    expect(result.rows[0].destination.extra.keyOrValue).toBe(0x3105);
    expect(result.warnings[0]).toMatch(/I2C extra 0005/);
  });
});

// Plan 0012 Decision 21: delete empties the marked rows; no row moves and no reference changes.
describe('deleteRows', () => {
  it('empties the marked rows, all ten words, comment and colour; the other rows stay where they are', () => {
    const m = mapping({ 0: A, 1: B, 2: A, 3: B, 69: A });
    m.document.rows[1].unused4 = 7;
    m.annotations.rowComments = { 1: 'gone', 3: 'b' };
    m.annotations.rowColors = { 2: 'red', 69: 'red' };
    const result = deleteRows(m, mark(1, 2));
    expect(result.rows.map((r) => r.index)).toEqual([1, 2]);
    expect(result.rows[0].unused4).toBe(new MappingDocument().rows[1].unused4);
    const rows = after(m, result);
    expect(rows.slice(0, 4)).toEqual([A, EMPTY, EMPTY, B]);
    expect(rows[69]).toEqual(A);
    expect(m.annotations).toEqual({ rowComments: { 3: 'b' }, rowColors: { 69: 'red' }, globalComment: 'g' });
  });
  it('changes no reference and warns for every row that reads a deleted row, above or below', () => {
    const m = mapping({ 0: reads(1, 3), 1: reads(2, 2), 2: B, 3: B, 4: reads(1, 2) });
    const result = deleteRows(m, mark(1, 2));
    const rows = after(m, result);
    expect(rows[0]).toEqual(reads(1, 3));
    expect(rows[4]).toEqual(reads(1, 2));
    expect(result.warnings).toEqual([
      'Row 00 reads row 01, which was deleted; check it by hand',
      'Row 04 reads row 01, which was deleted; check it by hand',
      'Row 04 reads row 02, which was deleted; check it by hand',
    ]);
  });
  it('a row holding only a comment is in the result', () => {
    const m = mapping({});
    m.annotations.rowComments = { 5: 'note' };
    const result = deleteRows(m, mark(5));
    expect(result.rows.map((r) => r.index)).toEqual([5]);
    expect(result.annotations.rowComments).toEqual({});
  });
  it('takes every row, and does not change its input', () => {
    const m = mapping({ 0: reads(0, 1) });
    const result = deleteRows(m, mark(0, 69));
    expect(result.warnings).toEqual([]);
    expect(words(m.document.rows[0])).toEqual(reads(0, 1));
    expect(after(m, result).every((w) => w.every((x) => x === E))).toBe(true);
  });
  it('deleting empty rows changes nothing', () => {
    const m = mapping({ 0: A });
    expect(deleteRows(m, mark(60, 69)).rows).toEqual([]);
  });
  it('refuses a range that is not rows, naming it', () => {
    const m = mapping({});
    expect(() => deleteRows(m, mark(3, 70))).toThrow(/lastRow 70/);
    expect(() => deleteRows(m, mark(4, 3))).toThrow(/firstRow \(4\)/);
  });
});

// STATUS "Small items": the app words rows in its Row Index Format.
describe('rowName words every row number in the messages', () => {
  const dec = (n: number) => `#${n}`;
  it('deleteRows', () => {
    const m = mapping({ 11: reads(10, 10), 10: B });
    expect(deleteRows(m, mark(10), dec).warnings).toEqual([
      'Row #11 reads row #10, which was deleted; check it by hand',
    ]);
  });
  it('insert: a pushed-off reference and comment', () => {
    const m = mapping({ 0: reads(69, 1) });
    m.annotations.rowComments = { 69: 'end' };
    expect(pasteBlock(m, copyBlock(m, mark(1)), 5, 'insert', dec).warnings).toEqual([
      'Row #0 reads row #69, which was pushed off the end; check it by hand',
      'The comment of row #69 was dropped with the row pushed off the end',
    ]);
  });
  it.each(['over', 'insert'] as const)('the I2C conversion of paste %s, its values left in hex', (mode) => {
    const old = mapping({ 0: [E, E, E, D.I2C, 0, 0x0005] }, 0);
    expect(pasteBlock(mapping({}), copyBlock(old, mark(0)), 11, mode, dec).warnings).toEqual([
      expect.stringContaining('Row #11: I2C extra 0005 → 3105'),
    ]);
  });
  it('the refusals', () => {
    const m = mapping({ 0: A, 68: B });
    expect(() => pasteBlock(m, copyBlock(m, mark(0, 1)), 3, 'insert', dec)).toThrow('Insert: row #68 would be pushed off the end');
    expect(() => pasteBlock(m, copyBlock(m, mark(0, 1)), 69, 'over', dec)).toThrow('Paste: 1 of 2 rows do not fit from row #69 (the last row is #69)');
  });
});
