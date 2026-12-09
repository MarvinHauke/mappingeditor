import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readMap, writeMap, MappingDocument, EMPTY_KEY } from './index';

const EXAMPLES = fileURLToPath(new URL('../../../examples/', import.meta.url));
const bytesOf = (name: string) => new Uint8Array(readFileSync(EXAMPLES + name));
const load = (name: string) => readMap(bytesOf(name)).document;

// Testing Decision 6: rows with a source (source base != 0xFFFF), as the device counts them.
const ROW_COUNTS: [string, number][] = [
  ['FIVE.MAP', 21],
  ['FOUR.MAP', 28],
  ['ONE.MAP', 9],
  ['SIX.MAP', 9],
  ['THREE.MAP', 28],
  ['TWO.MAP', 33],
  ['bounce/BOUNCE1.map', 12],
  ['turing/TURING1.map', 46],
];

describe('readMap: the example files', () => {
  it.each(ROW_COUNTS)('%s has %i mapping rows with a source', (name, count) => {
    const doc = load(name);
    expect(doc.rows).toHaveLength(70);
    expect(doc.variables).toHaveLength(16);
    expect(doc.rows.filter((r) => r.source.type.key !== EMPTY_KEY)).toHaveLength(count);
  });

  it.each(ROW_COUNTS)('%s reads the header text "NerdSEQ Mapping"', (name) => {
    expect(load(name).header.headerText).toBe('NerdSEQ Mapping');
  });
});

describe('readMap: BOUNCE1 Skip sources (Testing Decision 7)', () => {
  // Appendix A: FUNCTION = (N - 1) * 6 + condition; 0 <, 1 <=, 2 >, 3 >=, 4 =, 5 <>
  const cases: [row: number, fn: number, count: number, cond: string][] = [
    [0, 4, 1, '='],
    [4, 8, 2, '>'],
    [8, 26, 5, '>'],
    [9, 18, 4, '<'],
  ];
  const doc = load('bounce/BOUNCE1.map');

  it.each(cases)('row %i: SKIP function %i = skip %i rows if A %s B', (row, fn, count, cond) => {
    const src = doc.rows[row].source;
    expect(src.type.key).toBe(11);
    expect(src.function.key).toBe(fn);
    expect(src.function.description).toBe(`Skip ${String(count).padStart(2, '0')} rows while ${cond}`);
  });
});

describe('readMap: unknown values survive', () => {
  it('keeps an unknown source base and reports it', () => {
    const bytes = bytesOf('FIVE.MAP');
    new DataView(bytes.buffer).setUint16(70, 0x0099, true); // row 0, word 0 (source base)
    const { document, warnings } = readMap(bytes);
    expect(document.rows[0].source.type.key).toBe(0x99);
    expect(warnings.join('\n')).toMatch(/source base 153/);
  });

  it('keeps an unknown Global destination function with its extra and names it as Global', () => {
    const bytes = bytesOf('FIVE.MAP');
    const view = new DataView(bytes.buffer);
    view.setUint16(70 + 6, 10, true);  // row 0, word 3: destination base GLOB
    view.setUint16(70 + 8, 99, true);  // word 4: destination function 99 (unknown)
    view.setUint16(70 + 10, 5, true);  // word 5: destination extra 5
    const { document, warnings } = readMap(bytes);
    expect(document.rows[0].destination.function.key).toBe(99);
    expect(document.rows[0].destination.extra.keyOrValue).toBe(5);
    expect(warnings).toEqual(['Row 00: unknown destination function 99 of base GLOB, kept as read']);
  });

  it('keeps the extra of a known Global destination function without a warning', () => {
    const bytes = writeMap(new MappingDocument());
    const view = new DataView(bytes.buffer);
    view.setUint16(70 + 6, 10, true);  // row 0: destination base GLOB
    view.setUint16(70 + 8, 0, true);   // function 0, transpose
    view.setUint16(70 + 10, 0x123, true);
    const { document, warnings } = readMap(bytes);
    expect(document.rows[0].destination.extra.keyOrValue).toBe(0x123);
    expect(warnings).toEqual([]);
  });

  it('starts each read with no warnings, even after a read with warnings', () => {
    const bytes = bytesOf('FIVE.MAP');
    new DataView(bytes.buffer).setUint16(70, 0x0099, true);
    expect(readMap(bytes).warnings).not.toEqual([]);
    expect(readMap(bytesOf('bounce/BOUNCE1.map')).warnings).toEqual([]);
  });

  it('reports nothing for a file it fully knows', () => {
    expect(readMap(bytesOf('bounce/BOUNCE1.map')).warnings).toEqual([]);
  });
});

describe('readMap: the bases (ticket 03 check 6)', () => {
  // Appendix A (v3.03): source bases 0-14, destination bases 0-18; 17 CTRL and 18 CALC come with
  // the 0002 tables. A base outside the tables is kept and reported (see "unknown values survive").
  const withRow0 = (sourceBase: number, destinationBase: number) => {
    const bytes = bytesOf('FIVE.MAP');
    const view = new DataView(bytes.buffer);
    view.setUint16(70, sourceBase, true);
    view.setUint16(76, destinationBase, true);
    return readMap(bytes);
  };
  const baseWarnings = (warnings: string[]) => warnings.filter((w) => /unknown (source|destination) base/i.test(w));

  it.each(Array.from({ length: 15 }, (_, i) => i))('source base %i is known', (base) => {
    const { document, warnings } = withRow0(base, 0);
    expect(document.rows[0].source.type.key).toBe(base);
    expect(baseWarnings(warnings)).toEqual([]);
  });
  it.each(Array.from({ length: 19 }, (_, i) => i))('destination base %i is known', (base) => {
    const { document, warnings } = withRow0(0, base);
    expect(document.rows[0].destination.type.key).toBe(base);
    expect(baseWarnings(warnings)).toEqual([]);
  });
  it('keeps destination base 19, not in the tables, and reports it', () => {
    const { document, warnings } = withRow0(0, 19);
    expect(document.rows[0].destination.type.key).toBe(19);
    expect(baseWarnings(warnings)).toEqual(['Row 00: unknown destination base 19, kept as read']);
  });
});

describe('readMap: partial files (Decision 19)', () => {
  // Appendix A bytes 30-32: partial flag, first row, last row
  const withHeader = (b30: number, b31: number, b32: number) => {
    const bytes = bytesOf('FIVE.MAP');
    bytes.set([b30, b31, b32], 30);
    return bytes;
  };
  const partialWarnings = (warnings: string[]) => warnings.filter((w) => /partial/.test(w));

  it('warns that a partial file only replaces its rows, named in hex', () => {
    expect(partialWarnings(readMap(withHeader(0x01, 0x05, 0x0a)).warnings)).toEqual([
      'This file is partial: on the NerdSEQ it only replaces rows 05–0A, without variables or name.',
    ]);
  });

  it('names the last row 45 (69) in hex', () => {
    expect(partialWarnings(readMap(withHeader(0x01, 0x00, 0x45)).warnings)[0]).toMatch(/rows 00–45,/);
  });

  it.each([[0x01, 0x46], [0xff, 0x0a], [0xff, 0xff]])('says so when the row range %i–%i is not 0–69', (first, last) => {
    const warnings = partialWarnings(readMap(withHeader(0x01, first, last)).warnings);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/partial/);
    expect(warnings[0]).toMatch(/not 00–45/);
  });

  it.each([0x00, 0xff, 0x02, 0x80])('flag %i counts as a complete file: no warning', (flag) => {
    expect(partialWarnings(readMap(withHeader(flag, 0x05, 0x0a)).warnings)).toEqual([]);
  });

  it('keeps the header bytes as read', () => {
    const { document } = readMap(withHeader(0x01, 0x05, 0x0a));
    expect(Array.from(document.header.reserved.slice(0, 3))).toEqual([0x01, 0x05, 0x0a]);
  });

  it.each(ROW_COUNTS)('%s is not partial', (name) => {
    expect(partialWarnings(readMap(bytesOf(name)).warnings)).toEqual([]);
  });
});

describe('readMap: bad input', () => {
  it('throws an error naming the size for a short file', () => {
    expect(() => readMap(new Uint8Array(10))).toThrow(/10 bytes/);
  });
  it('throws an error naming the size for a file that ends inside the rows', () => {
    expect(() => readMap(new Uint8Array(500).fill(0xff))).toThrow(/500 bytes.*1502/);
  });
  it('throws an error naming the size when the variables are missing', () => {
    expect(() => readMap(new Uint8Array(1470).fill(0xff))).toThrow(/1470 bytes/);
  });
});

describe('readMap: rows labelled from the v3.03 tables (plan 0002 step 3)', () => {
  const ALL = ['FIVE.MAP', 'FOUR.MAP', 'ONE.MAP', 'SIX.MAP', 'THREE.MAP', 'TWO.MAP', 'bounce/BOUNCE1.map',
    'turing/TURING1.map', 'EMPTY303.MAP', 'TEST303.MAP', 'device-tests/OLDV22.MAP', 'device-tests/OLDV30.MAP',
    'device-tests/NEWV33.MAP', 'device-tests/EDTEST.MAP'];
  const rowWith = (bytes: Uint8Array, row: number, words: number[]) => {
    const view = new DataView(bytes.buffer);
    words.forEach((w, i) => view.setUint16(70 + row * 20 + i * 2, w, true));
    return bytes;
  };

  it.each(ALL)('%s reads with no unknown-value warning', (name) => {
    expect(readMap(bytesOf(name)).warnings.filter((w) => /unknown/i.test(w))).toEqual([]);
  });

  it('FIVE.MAP row 16 has its envelope-by-variable label', () => {
    const fn = load('FIVE.MAP').rows[16].destination.function;
    expect(fn.abbr).not.toMatch(/\?|^$/);
    expect(fn.description).not.toMatch(/Unknown/);
  });

  it('labels as the device: PSET 160, CALC 71 PROB, destination 18 CALC, CTRL 3RW', () => {
    const doc = readMap(rowWith(rowWith(writeMap(new MappingDocument()), 0, [10, 71, 0x0102, 14, 0, 160]), 1, [14, 0, 3, 18, 0, 0x0102])).document;
    expect([doc.rows[0].source.function.abbr, doc.rows[0].destination.extra.abbr]).toEqual(['PROB', 'PSET']);
    expect([doc.rows[1].source.extra.abbr, doc.rows[1].destination.type.abbr]).toEqual(['3RW', 'CALC']);
  });

  it('TEST303 row 00: operand A is constant 20 (inverted 14), B is =0', () => {
    const extra = load('TEST303.MAP').rows[0].source.extra;
    expect(extra.keyOrValue).toBe(0x6b00);
    expect(extra.abbr).toBe('14=0');
  });

  it('I2C old form: 31|05 in OLDV22 and OLDV30, 00|05 in NEWV33 (Decision 16)', () => {
    const i2c = (name: string) => load(name).rows.filter((r) => r.destination.type.key === 6).map((r) => r.destination.extra.abbr);
    expect(i2c('device-tests/OLDV22.MAP')).toContain('31|05');
    expect(i2c('device-tests/OLDV30.MAP')).toContain('31|05');
    expect(i2c('device-tests/NEWV33.MAP')).toContain('00|05');  });

  it('labels unknown values B?/F?/E? with their number, kept', () => {
    const bytes = rowWith(writeMap(new MappingDocument()), 0, [0, 99, 0, 19, 3, 7]);
    const { document, warnings } = readMap(bytes);
    const r = document.rows[0];
    expect([r.source.function.abbr, r.source.function.description]).toEqual(['F?99', 'Unknown function 99']);
    expect([r.destination.type.abbr, r.destination.function.abbr, r.destination.extra.abbr]).toEqual(['B?19', 'F?3', 'E?7']);
    expect(warnings).toEqual([
      'Row 00: unknown source function 99 of base CV, kept as read',
      'Row 00: unknown destination base 19, kept as read',
    ]);
    expect(writeMap(document)).toEqual(bytes);
  });
});

describe('readMap: an operand FF is constant 168, one log line per file (Decision 13)', () => {
  const withOperands = (rows: [number, number][]) => {
    const bytes = writeMap(new MappingDocument());
    const view = new DataView(bytes.buffer);
    for (const [row, extra] of rows) [10, 0, extra].forEach((w, i) => view.setUint16(70 + row * 20 + i * 2, w, true));
    return bytes;
  };

  it('one row: names the row and the operand, as a note, not a warning', () => {
    const { document, warnings, notes } = readMap(withOperands([[4, 0x14ff]]));
    expect(warnings).toEqual([]);
    expect(notes).toEqual(['Row 04: operand B is FF = constant 168 on the NerdSEQ (older editors wrote this for an empty operand)']);
    expect(document.rows[4].source.extra.abbr).toBe('VKA8');
  });

  it('several rows: one line for the file', () => {
    const { notes } = readMap(withOperands([[4, 0x14ff], [7, 0xff03]]));
    expect(notes).toEqual(['Rows 04, 07: an operand is FF = constant 168 on the NerdSEQ (older editors wrote this for an empty operand)']);
  });

  it('none for an old-form I2C row', () => {
    const bytes = writeMap(new MappingDocument());
    [0, 0, 0, 6, 0, 0x0005].forEach((w, i) => new DataView(bytes.buffer).setUint16(70 + i * 2, w, true));
    bytes[16] = 2; bytes[17] = 2; // version 2.02: the extra reads 31|05 with a note
    const { document, notes } = readMap(bytes);
    expect(document.rows[0].destination.extra.abbr).toBe('31|05');
    expect(notes).toEqual([]);
  });

  it('none for a file without FF operands', () => {
    expect(readMap(bytesOf('TEST303.MAP')).notes).toEqual([]);
  });
});
