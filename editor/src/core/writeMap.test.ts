import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readMap, writeMap, MappingDocument } from './index';

const EXAMPLES = fileURLToPath(new URL('../../../examples/', import.meta.url));
const bytesOf = (name: string) => new Uint8Array(readFileSync(EXAMPLES + name));
const word = (bytes: Uint8Array, offset: number) => bytes[offset] | (bytes[offset + 1] << 8);
const rowWord = (bytes: Uint8Array, row: number, w: number) => word(bytes, 70 + row * 20 + w * 2);
const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));

const EXAMPLE_FILES = [
  'FIVE.MAP', 'FOUR.MAP', 'ONE.MAP', 'SIX.MAP', 'THREE.MAP', 'TWO.MAP',
  'bounce/BOUNCE1.map', 'turing/TURING1.map',
];

describe('writeMap: load → save gives back the same file (Testing Decision 1)', () => {
  it.each(EXAMPLE_FILES)('%s is byte-identical', (name) => {
    const original = bytesOf(name);
    expect(writeMap(readMap(original).document)).toEqual(original);
  });
});

describe('writeMap: layout (Testing Decision 3)', () => {
  const doc = readMap(bytesOf('FIVE.MAP')).document;
  doc.variables[0].value = 0x0abc;
  doc.variables[15].value = 0x0fff;
  const out = writeMap(doc);

  it('is 1502 bytes', () => {
    expect(out).toBeInstanceOf(Uint8Array);
    expect(out.length).toBe(1502);
  });
  it('has the header text at 0..15', () => {
    expect(Array.from(out.slice(0, 16))).toEqual([...ascii('NerdSEQ Mapping'), 0]);
  });
  it('has the version at 16 (major) and 17 (minor)', () => {
    expect([out[16], out[17]]).toEqual([3, 0]);
  });
  it('has the filename at 18..29', () => {
    expect(Array.from(out.slice(18, 30))).toEqual([...ascii('RANDOM'), 0, ...ascii('     ')]);
  });
  it('has the variables at 1470..1501, little-endian', () => {
    expect([out[1470], out[1471]]).toEqual([0xbc, 0x0a]);
    expect(word(out, 1470 + 15 * 2)).toBe(0x0fff);
  });
});

describe('writeMap: empty fields (Testing Decision 4)', () => {
  it('writes empty fields as 0xFFFF', () => {
    const out = writeMap(new MappingDocument());
    for (let w = 0; w < 6; w++) expect(rowWord(out, 69, w)).toBe(0xffff);
  });

  it('reads a device empty row (words 0-5 0xFFFF, word 9 0) as empty and writes it back', () => {
    const original = bytesOf('FOUR.MAP');
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((w) => rowWord(original, 20, w)))
      .toEqual([0xffff, 0xffff, 0xffff, 0xffff, 0xffff, 0xffff, 0xffff, 0xffff, 0xffff, 0]);
    const { document, warnings } = readMap(original);
    expect(document.rows[20].source.type.key).toBe(0xffff);
    expect(document.rows[20].destination.type.key).toBe(0xffff);
    expect(warnings).toEqual([]);
    expect(Array.from(writeMap(document).slice(70 + 20 * 20, 70 + 21 * 20)))
      .toEqual(Array.from(original.slice(70 + 20 * 20, 70 + 21 * 20)));
  });

  it('keeps a function and extra stored under an empty base', () => {
    const bytes = bytesOf('FOUR.MAP');
    const view = new DataView(bytes.buffer);
    view.setUint16(70 + 20 * 20 + 2, 3, true); // row 20, source function
    view.setUint16(70 + 20 * 20 + 10, 7, true); // row 20, destination extra
    expect(writeMap(readMap(bytes).document)).toEqual(bytes);
  });

  it('round-trips a row of ten 0xFFFF words', () => {
    const bytes = bytesOf('FIVE.MAP');
    bytes.fill(0xff, 70, 90); // row 0, all ten words
    const { document } = readMap(bytes);
    expect(document.rows[0].source.type.key).toBe(0xffff);
    expect(writeMap(document)).toEqual(bytes);
  });
});

describe('writeMap: a new mapping is written as the device writes one (Testing Decision 8)', () => {
  const out = writeMap(new MappingDocument());

  it('pads the filename with one 0x00 and then spaces', () => {
    expect(Array.from(out.slice(18, 30))).toEqual([...ascii('DEFAULT'), 0, ...ascii('    ')]);
  });
  it('fills header bytes 30..69 with 0xFF', () => {
    expect(Array.from(out.slice(30, 70))).toEqual(new Array(40).fill(0xff));
  });
  it('writes row words 6..8 as 0xFFFF and word 9 (SPECIALS) as 0', () => {
    for (let row = 0; row < 70; row++) {
      expect([6, 7, 8, 9].map((w) => rowWord(out, row, w))).toEqual([0xffff, 0xffff, 0xffff, 0]);
    }
  });
  it('writes the variables as 0', () => {
    expect(Array.from(out.slice(1470))).toEqual(new Array(32).fill(0));
  });
});

describe('writeMap: renaming', () => {
  it('pads a new name with one 0x00 and then spaces, and changes nothing else', () => {
    const original = bytesOf('ONE.MAP');
    const { document } = readMap(original);
    document.header.fileName = 'LOOP';
    const out = writeMap(document);
    expect(Array.from(out.slice(18, 30))).toEqual([...ascii('LOOP'), 0, ...ascii('       ')]);
    expect(Array.from(out.slice(0, 18))).toEqual(Array.from(original.slice(0, 18)));
    expect(Array.from(out.slice(30))).toEqual(Array.from(original.slice(30)));
  });

  it('cuts a name longer than 11 characters so the 0x00 still fits', () => {
    const doc = new MappingDocument();
    doc.header.fileName = 'ABCDEFGHIJKLMN';
    expect(Array.from(writeMap(doc).slice(18, 30))).toEqual([...ascii('ABCDEFGHIJK'), 0]);
  });

  it('keeps the bytes as read when the name is set back to the same text', () => {
    const original = bytesOf('SIX.MAP');
    const { document } = readMap(original);
    document.header.fileName = 'OTHER';
    document.header.fileName = 'UNTITLED';
    expect(writeMap(document)).toEqual(original);
  });
});

describe('writeMap: bad values', () => {
  it('throws an error naming the field and value for a word out of 16-bit range', () => {
    const doc = readMap(bytesOf('FIVE.MAP')).document;
    doc.variables[2].value = 70000;
    expect(() => writeMap(doc)).toThrow(/Variable C.*70000/);
  });
});
