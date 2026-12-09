import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  readMap, writeMap, importMapping, isEmptyMapping, isRowInUse, MappingDocument, ROW_COUNT,
  type Annotations, type MappingWithAnnotations, type ImportChoice,
} from './index';

const EXAMPLES = fileURLToPath(new URL('../../../examples/', import.meta.url));
const bytesOf = (name: string) => new Uint8Array(readFileSync(EXAMPLES + name));
const none = (): Annotations => ({ rowComments: {}, rowColors: {}, globalComment: '' });
const mapping = (bytes: Uint8Array, annotations = none()): MappingWithAnnotations =>
  ({ document: readMap(bytes).document, annotations });
const empty = (): MappingWithAnnotations => ({ document: new MappingDocument(), annotations: none() });
const rowBytes = (bytes: Uint8Array, from: number, count = 1) => Array.from(bytes.slice(70 + from * 20, 70 + (from + count) * 20));
const setWord = (bytes: Uint8Array, row: number, w: number, value: number) =>
  new DataView(bytes.buffer).setUint16(70 + row * 20 + w * 2, value, true);

const WHOLE: ImportChoice = { kind: 'whole-file', rowComments: true, rowColors: true, globalComment: true };
const block = (first: number, last: number, at: number, flags = true): ImportChoice =>
  ({ kind: 'block', first, last, at, rowComments: flags, rowColors: flags });

const EXAMPLE_FILES = [
  'FIVE.MAP', 'FOUR.MAP', 'ONE.MAP', 'SIX.MAP', 'THREE.MAP', 'TWO.MAP',
  'bounce/BOUNCE1.map', 'turing/TURING1.map',
];

describe('importMapping, whole file: the slot takes the file as it is', () => {
  it.each(EXAMPLE_FILES)('%s into an empty slot → writeMap is byte-identical', (name) => {
    const original = bytesOf(name);
    const result = importMapping(empty(), mapping(original), WHOLE);
    expect(writeMap(result.document)).toEqual(original);
    expect(result.rows).toEqual({ first: 0, last: 69 });
    expect(result.cut).toBe(0);
    expect(result.warnings).toEqual([]);
  });

  it('takes everything also into a slot that holds a mapping', () => {
    const original = bytesOf('bounce/BOUNCE1.map');
    expect(writeMap(importMapping(mapping(bytesOf('FIVE.MAP')), mapping(original), WHOLE).document)).toEqual(original);
  });

  it('takes the filename bytes as read for a file named DEFAULT', () => {
    const original = bytesOf('ONE.MAP');
    original.set([...'DEFAULT'].map((c) => c.charCodeAt(0)).concat([0, 0, 0, 0, 0]), 18);
    const result = importMapping(mapping(bytesOf('FIVE.MAP')), mapping(original), WHOLE);
    expect(result.document.header.fileName).toBe('DEFAULT');
    expect(writeMap(result.document)).toEqual(original);
  });

  it('changes neither of its inputs', () => {
    const into = mapping(bytesOf('FIVE.MAP'));
    const from = mapping(bytesOf('TWO.MAP'), { rowComments: { 1: 'x' }, rowColors: {}, globalComment: 'g' });
    importMapping(into, from, WHOLE);
    expect(writeMap(into.document)).toEqual(bytesOf('FIVE.MAP'));
    expect(writeMap(from.document)).toEqual(bytesOf('TWO.MAP'));
    expect(into.annotations).toEqual(none());
  });

  it('takes the Annotations by the flags', () => {
    const from = mapping(bytesOf('TWO.MAP'), { rowComments: { 1: 'c' }, rowColors: { 2: '#123' }, globalComment: 'g' });
    const into = { document: new MappingDocument(), annotations: { rowComments: { 5: 'old' }, rowColors: { 6: '#456' }, globalComment: 'old' } };
    expect(importMapping(into, from, WHOLE).annotations).toEqual(from.annotations);
    const kept = importMapping(into, from, { kind: 'whole-file', rowComments: false, rowColors: false, globalComment: false });
    expect(kept.annotations).toEqual(into.annotations);
  });
});

describe('importMapping, block: the rows only', () => {
  const into = () => mapping(bytesOf('FIVE.MAP'), { rowComments: { 30: 'keep', 41: 'gone' }, rowColors: { 40: '#111' }, globalComment: 'mine' });
  const from = () => mapping(bytesOf('bounce/BOUNCE1.map'), { rowComments: { 2: 'two' }, rowColors: { 3: '#333' }, globalComment: 'theirs' });

  it('copies all 10 words of each row to the target rows and nothing else', () => {
    // into an empty mapping at the same rows: no variable collides, no row number moves
    const result = importMapping({ document: new MappingDocument(), annotations: none() }, from(), block(0, 4, 0));
    const out = writeMap(result.document);
    const blank = writeMap(new MappingDocument());
    expect(rowBytes(out, 0, 5)).toEqual(rowBytes(bytesOf('bounce/BOUNCE1.map'), 0, 5));
    expect(rowBytes(out, 5, 65)).toEqual(rowBytes(blank, 5, 65));
    expect(result.rows).toEqual({ first: 0, last: 4 });
    expect(result.cut).toBe(0);
  });

  it("keeps the target's header (name, version, bytes 30-69) and variables", () => {
    const out = writeMap(importMapping(into(), from(), block(2, 2, 40)).document); // row 2 uses no variable
    const five = bytesOf('FIVE.MAP');
    expect(Array.from(out.slice(0, 70))).toEqual(Array.from(five.slice(0, 70)));
    expect(Array.from(out.slice(1470))).toEqual(Array.from(five.slice(1470)));
  });

  it('gives no warning for rows that use no variables or rows', () => {
    expect(importMapping(into(), from(), block(2, 2, 40)).warnings).toEqual([]);
  });

  it('shifts a row reference inside the block with the rows, without a warning', () => {
    const bytes = bytesOf('bounce/BOUNCE1.map');
    setWord(bytes, 3, 3, 8); setWord(bytes, 3, 4, 16 + 2); setWord(bytes, 3, 5, 0); // row 3: SETV row 02
    const result = importMapping(into(), mapping(bytes), block(2, 3, 30));
    expect(result.document.rows[31].destination.function.key).toBe(16 + 30);
    expect(result.warnings.filter((w) => /refers/.test(w))).toEqual([]);
  });

  it('leaves a reference to a row outside the block as it is, with a warning', () => {
    const bytes = bytesOf('bounce/BOUNCE1.map');
    setWord(bytes, 2, 3, 8); setWord(bytes, 2, 4, 16 + 12); setWord(bytes, 2, 5, 0); // row 2: SETV row 0C
    const result = importMapping(into(), mapping(bytes), block(2, 2, 5));
    expect(result.document.rows[5].destination.function.key).toBe(16 + 12);
    expect(result.warnings).toEqual(['Row 05 refers to row 0C, which was not imported; check it by hand']);
  });

  it("names the rows in the warning as the caller's rowName does", () => {
    const bytes = bytesOf('bounce/BOUNCE1.map');
    setWord(bytes, 2, 3, 8); setWord(bytes, 2, 4, 16 + 12); setWord(bytes, 2, 5, 0); // row 2: SETV row 0C
    const result = importMapping(into(), mapping(bytes), block(2, 2, 5), (n) => `#${n}`);
    expect(result.warnings).toEqual(['Row #5 refers to row #12, which was not imported; check it by hand']);
  });

  it('does not warn about a row reference inside a block imported at the same rows', () => {
    const bytes = bytesOf('bounce/BOUNCE1.map');
    setWord(bytes, 2, 0, 9); setWord(bytes, 2, 1, 16 + 2); setWord(bytes, 2, 2, 0); // row 2: VAR source, row 02
    expect(importMapping(into(), mapping(bytes), block(2, 2, 2)).warnings).toEqual([]);
  });

  // Every place a row refers to a variable or a row (Appendix A, v3.03): words 0-5 as read, then as imported
  // into a mapping whose variables A-D are taken (start value 1): the first free letter is E
  const PLACES: [string, number[], number[]][] = [
    ['VAR source variable', [9, 3, 0, 0xffff, 0xffff, 0xffff], [9, 4, 0, 0xffff, 0xffff, 0xffff]],
    ['VAR source row (outside the block: stays)', [9, 16 + 12, 0, 0xffff, 0xffff, 0xffff], [9, 16 + 12, 0, 0xffff, 0xffff, 0xffff]],
    ['CALC source operands', [10, 0, (11 << 8) | (26 + 12), 0xffff, 0xffff, 0xffff], [10, 0, (14 << 8) | (26 + 12), 0xffff, 0xffff, 0xffff]],
     ['SKIP source operands', [11, 0, (25 << 8) | 10, 0xffff, 0xffff, 0xffff], [11, 0, (25 << 8) | 14, 0xffff, 0xffff, 0xffff]],
    ['SKIP source operand, a free letter stays', [11, 0, (25 << 8) | 0, 0xffff, 0xffff, 0xffff], [11, 0, (25 << 8) | 0, 0xffff, 0xffff, 0xffff]],
    ['EXT encoder step size from a variable', [13, 3, 2, 0xffff, 0xffff, 0xffff], [13, 3, 4, 0xffff, 0xffff, 0xffff]],
    ['EXT PC encoder step size from a row (stays)', [13, 4, 16 + 12, 0xffff, 0xffff, 0xffff], [13, 4, 16 + 12, 0xffff, 0xffff, 0xffff]],
    ['TRCK destination by variable', [0xffff, 0xffff, 0xffff, 2, 9 + 1, 0], [0xffff, 0xffff, 0xffff, 2, 9 + 4, 0]],
    ['TRCK destination by row (stays)', [0xffff, 0xffff, 0xffff, 2, 25 + 12, 0], [0xffff, 0xffff, 0xffff, 2, 25 + 12, 0]],
    ['AUTM destination by variable', [0xffff, 0xffff, 0xffff, 3, 8 + 0, 0], [0xffff, 0xffff, 0xffff, 3, 8 + 4, 0]],
    ['ENV destination by variable', [0xffff, 0xffff, 0xffff, 4, 8 + 2, 0], [0xffff, 0xffff, 0xffff, 4, 8 + 4, 0]],
    ['CALC destination operands, a variable', [0xffff, 0xffff, 0xffff, 18, 0, (11 << 8) | (26 + 12)], [0xffff, 0xffff, 0xffff, 18, 0, (14 << 8) | (26 + 12)]],
    ['ENV destination by row (stays)', [0xffff, 0xffff, 0xffff, 4, 24 + 12, 0], [0xffff, 0xffff, 0xffff, 4, 24 + 12, 0]],
    ['SETV destination variable', [0xffff, 0xffff, 0xffff, 8, 2, 0], [0xffff, 0xffff, 0xffff, 8, 4, 0]],
    ['SKIP destination operands', [0xffff, 0xffff, 0xffff, 15, 0, (10 << 8) | 9], [0xffff, 0xffff, 0xffff, 15, 0, (14 << 8) | 9]],
    ['CALC destination operands', [0xffff, 0xffff, 0xffff, 18, 0, (95 << 8) | 96], [0xffff, 0xffff, 0xffff, 18, 0, (95 << 8) | 96]],
  ];
  const takenAD = () => {
    const bytes = writeMap(new MappingDocument());
    for (let v = 0; v < 4; v++) bytes[1470 + v * 2] = 1;
    return mapping(bytes);
  };
  const wordsOf = (doc: MappingDocument, row: number) => Array.from(rowBytes(writeMap(doc), row)).reduce<number[]>((acc, b, i, all) => {
    if (i % 2 === 0) acc.push(b | (all[i + 1] << 8));
    return acc;
  }, []).slice(0, 6);
  it.each(PLACES)('renames and keeps references: %s', (_, words, expected) => {
    const bytes = bytesOf('bounce/BOUNCE1.map');
    words.forEach((w, i) => setWord(bytes, 2, i, w));
    const result = importMapping(takenAD(), mapping(bytes), block(2, 2, 7));
    expect(wordsOf(result.document, 7)).toEqual(expected);
    expect(wordsOf(readMap(writeMap(result.document)).document, 7)).toEqual(expected);
  });
  it.each([
    ['constants and the threshold', [10, 0, (8 << 8) | 9, 0xffff, 0xffff, 0xffff]],
    ['a track by number', [0xffff, 0xffff, 0xffff, 2, 8, 0]],
    ['an EXT keyboard (not an encoder)', [13, 0, 2, 0xffff, 0xffff, 0xffff]],
    ['a RNDM range (not a variable)', [0xffff, 0xffff, 0xffff, 9, 3, 0]],
  ])('changes nothing in %s', (_, words) => {
    const bytes = bytesOf('bounce/BOUNCE1.map');
    (words as number[]).forEach((w, i) => setWord(bytes, 2, i, w));
    const result = importMapping(takenAD(), mapping(bytes), block(2, 2, 7));
    expect(wordsOf(result.document, 7)).toEqual(words);
    expect(result.renames).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it('cuts the rows that run past row 69 and says how many', () => {
    const result = importMapping(into(), from(), block(60, 69, 65));
    expect(result.rows).toEqual({ first: 65, last: 69 });
    expect(result.cut).toBe(5);
  });

  it('moves row comments and colours with the rows by the flags; the rest stay', () => {
    const { annotations } = importMapping(into(), from(), block(0, 4, 38));
    expect(annotations.rowComments).toEqual({ 30: 'keep', 40: 'two' });
    expect(annotations.rowColors).toEqual({ 41: '#333' });
    expect(annotations.globalComment).toBe('mine');
    const off = importMapping(into(), from(), block(0, 4, 38, false)).annotations;
    expect(off).toEqual(into().annotations);
  });

  it.each([
    [block(5, 4, 0), /first.*5/],
    [block(-1, 4, 0), /first.*-1/],
    [block(0, 70, 0), /last.*70/],
    [block(0, 4, 70), /at.*70/],
    [block(0.5, 4, 0), /first.*0.5/],
  ])('throws an error naming the field and value for a bad range (%o)', (choice, message) => {
    expect(() => importMapping(into(), from(), choice)).toThrow(message);
  });
});

describe('importMapping, block: the variables are merged (plan 0010)', () => {
  const SETV = (v: number) => [0xffff, 0xffff, 0xffff, 8, v, 0]; // SETV variable v
  const VARSRC = (v: number) => [9, v, 0, 0xffff, 0xffff, 0xffff]; // VAR source variable v
  /** A mapping from words per row (row index → words 0-5), start values by letter. */
  const build = (rows: Record<number, number[]>, values: Record<number, number> = {}) => {
    const bytes = writeMap(new MappingDocument());
    for (const [r, words] of Object.entries(rows)) words.forEach((w, i) => setWord(bytes, Number(r), i, w));
    for (const [v, value] of Object.entries(values)) bytes[1470 + Number(v) * 2] = value;
    return mapping(bytes);
  };
  const w = (doc: MappingDocument, row: number) => [0, 1, 2, 3, 4, 5].map((i) =>
    [doc.rows[row].source.type, doc.rows[row].source.function, doc.rows[row].source.extra,
      doc.rows[row].destination.type, doc.rows[row].destination.function, doc.rows[row].destination.extra][i])
    .map((f) => ('key' in f ? f.key : f.keyOrValue));
  const values = (doc: MappingDocument) => doc.variables.map((v) => v.value);

  it('a free letter keeps its place and brings the start value', () => {
    const result = importMapping(build({}), build({ 0: SETV(2) }, { 2: 99 }), block(0, 0, 10));
    expect(result.renames).toEqual([]);
    expect(w(result.document, 10)).toEqual(SETV(2));
    expect(values(result.document)[2]).toBe(99);
  });

  it('a letter in use by a kept row moves to the first free one, start value with it', () => {
    const into = build({ 0: VARSRC(0) });
    const result = importMapping(into, build({ 0: SETV(0) }, { 0: 77 }), block(0, 0, 10));
    expect(result.renames).toEqual([{ from: 0, to: 1 }]);
    expect(w(result.document, 10)).toEqual(SETV(1));
    expect(values(result.document).slice(0, 2)).toEqual([0, 77]);
    expect(w(result.document, 0)).toEqual(VARSRC(0));
  });

  it('a letter with a start value other than 0 counts as in use', () => {
    const result = importMapping(build({}, { 0: 5 }), build({ 0: SETV(0) }, { 0: 9 }), block(0, 0, 10));
    expect(result.renames).toEqual([{ from: 0, to: 1 }]);
    expect(values(result.document).slice(0, 2)).toEqual([5, 9]);
  });

  it('two imported variables: the first free letter is not one the block itself uses', () => {
    // kept row uses A; imported rows use A and B: A must move, to C (B is the block's own)
    const into = build({ 0: VARSRC(0) });
    const from = build({ 0: SETV(0), 1: SETV(1) }, { 0: 10, 1: 20 });
    const result = importMapping(into, from, block(0, 1, 10));
    expect(result.renames).toEqual([{ from: 0, to: 2 }]);
    expect(w(result.document, 10)).toEqual(SETV(2));
    expect(w(result.document, 11)).toEqual(SETV(1));
    expect(values(result.document).slice(0, 3)).toEqual([0, 20, 10]);
  });

  it('moves several letters in order, A to P, onto the free letters in order', () => {
    const into = build({ 0: VARSRC(0), 1: VARSRC(1), 2: VARSRC(3) });
    const result = importMapping(into, build({ 0: SETV(1), 1: SETV(0) }), block(0, 1, 10));
    expect(result.renames).toEqual([{ from: 0, to: 2 }, { from: 1, to: 4 }]);
  });

  it('rows the import overwrites do not count as using a variable', () => {
    const into = build({ 10: VARSRC(0) });
    const result = importMapping(into, build({ 0: SETV(0) }, { 0: 3 }), block(0, 0, 10));
    expect(result.renames).toEqual([]);
    expect(w(result.document, 10)).toEqual(SETV(0));
    expect(values(result.document)[0]).toBe(3);
  });

  it('an overwritten row\'s letter with a start value other than 0 still counts as taken', () => {
    const result = importMapping(build({ 10: VARSRC(0) }, { 0: 5 }), build({ 0: SETV(0) }), block(0, 0, 10));
    expect(result.renames).toEqual([{ from: 0, to: 1 }]);
  });

  it('too few free letters throws and names both counts', () => {
    // 15 letters in use; one free (P); the block needs two moved
    const rows: Record<number, number[]> = {};
    for (let v = 0; v < 15; v++) rows[v] = VARSRC(v);
    expect(() => importMapping(build(rows), build({ 0: SETV(0), 1: SETV(1) }), block(0, 1, 40)))
      .toThrow('needs 2 free variables, 1 is free');
  });

  it('the refusal reads right in the singular', () => {
    const rows: Record<number, number[]> = {};
    for (let v = 0; v < 16; v++) rows[v] = VARSRC(v);
    expect(() => importMapping(build(rows), build({ 0: SETV(0) }), block(0, 0, 40))).toThrow('needs 1 free variable, 0 are free');
    delete rows[15];
    expect(() => importMapping(build(rows), build({ 0: SETV(0), 1: SETV(1) }), block(0, 1, 40))).toThrow('needs 2 free variables, 1 is free');
  });

  it('variables the imported rows do not use are not brought', () => {
    const result = importMapping(build({}), build({ 0: SETV(2) }, { 2: 99, 3: 55 }), block(0, 0, 10));
    expect(values(result.document)[3]).toBe(0);
  });

  it('moves variable and row references in the same row', () => {
    // CALC source: operand A is a variable, operand B row 2; block rows 2-3 land at 20-21
    const into = build({ 0: VARSRC(0) });
    const calc = [10, 0, (10 << 8) | (26 + 2), 0xffff, 0xffff, 0xffff];
    const result = importMapping(into, build({ 2: calc, 3: SETV(0) }), block(2, 3, 20));
    expect(w(result.document, 20)[2]).toBe((11 << 8) | (26 + 20));
    expect(w(result.document, 21)).toEqual(SETV(1));
    expect(result.warnings).toEqual([]);
  });

  it('a whole-file import moves nothing', () => {
    expect(importMapping(build({ 0: VARSRC(0) }), build({ 0: SETV(0) }, { 0: 5 }), WHOLE).renames).toEqual([]);
  });
});

describe('isRowInUse: any of words 0-5 is not 0xFFFF', () => {
  it('is false for a new row and true for each of words 0-5 set alone', () => {
    expect(isRowInUse(new MappingDocument().rows[3])).toBe(false);
    for (let w = 0; w < 6; w++) {
      const bytes = writeMap(new MappingDocument());
      setWord(bytes, 3, w, 0);
      expect(isRowInUse(readMap(bytes).document.rows[3])).toBe(true);
    }
  });
  it('does not count words 6-9', () => {
    const bytes = writeMap(new MappingDocument());
    for (let w = 6; w < 10; w++) setWord(bytes, 3, w, 5);
    expect(isRowInUse(readMap(bytes).document.rows[3])).toBe(false);
  });
  it('takes any object with the six words, not only a Row (e.g. a Vue-unwrapped row)', () => {
    const side = (k: number) => ({ type: { key: k }, function: { key: 0xFFFF }, extra: { keyOrValue: 0xFFFF } });
    expect(isRowInUse({ source: side(0xFFFF), destination: side(0xFFFF) })).toBe(false);
    expect(isRowInUse({ source: side(0xFFFF), destination: side(2) })).toBe(true);
  });
});

describe('ROW_COUNT from the front door', () => {
  it('is the .MAP row count and the model\'s', () => {
    expect(ROW_COUNT).toBe(70);
    expect(MappingDocument.ROW_COUNT).toBe(ROW_COUNT);
    expect(new MappingDocument().rows).toHaveLength(ROW_COUNT);
  });
});

describe('isEmptyMapping: no row in use and all variables 0 (Decision 20)', () => {
  it('is true for a new mapping and false for a file', () => {
    expect(isEmptyMapping(new MappingDocument())).toBe(true);
    expect(isEmptyMapping(readMap(bytesOf('FIVE.MAP')).document)).toBe(false);
  });
  it('counts a row with only a destination as in use', () => {
    const doc = new MappingDocument();
    const bytes = writeMap(doc);
    setWord(bytes, 7, 3, 0);
    expect(isEmptyMapping(readMap(bytes).document)).toBe(false);
  });
  it('does not count words 6-9', () => {
    const bytes = writeMap(new MappingDocument());
    setWord(bytes, 7, 9, 5);
    expect(isEmptyMapping(readMap(bytes).document)).toBe(true);
  });
  it.each([0, 15])('counts a variable that is not 0 (variable %i)', (v) => {
    const bytes = writeMap(new MappingDocument());
    bytes[1470 + v * 2] = 7;
    expect(isEmptyMapping(readMap(bytes).document)).toBe(false);
  });
});

describe('importMapping: old-form I2C in a block import (plan 0002, Decision 17 as corrected)', () => {
  const i2cWord = (doc: MappingDocument, row: number) => doc.rows[row].destination.extra.keyOrValue;
  const NOTE = 'Row 02: I2C extra 0005 → 3105, as the NerdSEQ converts files below 3.03';

  it.each(['device-tests/OLDV22.MAP', 'device-tests/OLDV30.MAP'])('%s rows into a new mapping: 0005 → 3105, listed', (name) => {
    const result = importMapping(empty(), mapping(bytesOf(name)), block(0, 69, 0));
    expect(i2cWord(result.document, 2)).toBe(0x3105);
    expect(result.document.rows[2].destination.extra.abbr).toBe('31|05');
    expect(i2cWord(result.document, 3)).toBe(0x3105);
    expect(result.warnings).toContain(NOTE);
    expect(result.warnings.filter((w) => /I2C/.test(w))).toEqual([NOTE]);
    expect(writeMap(result.document)[70 + 2 * 20 + 10]).toBe(0x05);
    expect(writeMap(result.document)[70 + 2 * 20 + 11]).toBe(0x31);
  });

  it('lists the converted row at its new place', () => {
    const result = importMapping(empty(), mapping(bytesOf('device-tests/OLDV22.MAP')), block(2, 2, 40));
    expect(i2cWord(result.document, 40)).toBe(0x3105);
    expect(result.warnings).toContain('Row 28: I2C extra 0005 → 3105, as the NerdSEQ converts files below 3.03');
  });

  it("names that row as the caller's rowName does", () => {
    const result = importMapping(empty(), mapping(bytesOf('device-tests/OLDV22.MAP')), block(2, 2, 40), (n) => `#${n}`);
    expect(result.warnings).toContain('Row #40: I2C extra 0005 → 3105, as the NerdSEQ converts files below 3.03');
  });

  it('NEWV33 rows: unchanged, no warning', () => {
    const result = importMapping(empty(), mapping(bytesOf('device-tests/NEWV33.MAP')), block(0, 69, 0));
    expect(i2cWord(result.document, 2)).toBe(0x0005);
    expect(result.document.rows[2].destination.extra.abbr).toBe('00|05');
    expect(result.warnings.filter((w) => /I2C/.test(w))).toEqual([]);
  });

  it('a block from a file below 3.03 into a mapping below 3.03: unchanged', () => {
    const into = mapping(bytesOf('FIVE.MAP')); // version 3.00
    const result = importMapping(into, mapping(bytesOf('device-tests/OLDV22.MAP')), block(2, 2, 2));
    expect(i2cWord(result.document, 2)).toBe(0x0005);
    expect(result.warnings.filter((w) => /I2C/.test(w))).toEqual([]);
  });

  it('a 3.03 block with address 00 into a mapping below 3.03: kept, with a warning (Decision 25)', () => {
    const into = mapping(bytesOf('FIVE.MAP')); // version 3.00
    const result = importMapping(into, mapping(bytesOf('device-tests/NEWV33.MAP')), block(2, 3, 2));
    expect(i2cWord(result.document, 2)).toBe(0x0005);
    expect(result.document.rows[2].destination.extra.abbr).toBe('31|05');
    expect(i2cWord(result.document, 3)).toBe(0x3105);
    expect(result.warnings.filter((w) => /I2C/.test(w))).toEqual(['Row 02: I2C extra 0005 reads as address 31 in a mapping below 3.03']);
  });

  it.each(['device-tests/OLDV22.MAP', 'device-tests/OLDV30.MAP', 'device-tests/NEWV33.MAP', 'EMPTY303.MAP', 'TEST303.MAP'])(
    'a whole-file import of %s keeps version and bytes', (name) => {
      const original = bytesOf(name);
      const result = importMapping(empty(), mapping(original), WHOLE);
      expect(writeMap(result.document)).toEqual(original);
      expect(result.warnings).toEqual([]);
    });
});
