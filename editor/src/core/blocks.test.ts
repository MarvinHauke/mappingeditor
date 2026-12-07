// Mark mode's block operations (plan 0012 step 1, Decisions 2, 5, 10).
import { describe, it, expect } from 'vitest';
import {
  copyBlock, pasteBlock, emptyBlock, PasteFitError, readMap, writeMap, MappingDocument, SOURCE_BASE as S, DESTINATION_BASE as D, EMPTY_KEY as E,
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
