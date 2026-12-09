import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readMap, writeMap, readJson, writeJson, type Annotations } from './index';

const EXAMPLES = fileURLToPath(new URL('../../../examples/', import.meta.url));
const bytesOf = (name: string) => new Uint8Array(readFileSync(EXAMPLES + name));
const textOf = (name: string) => readFileSync(EXAMPLES + name, 'utf8');
const none = (): Annotations => ({ rowComments: {}, rowColors: {}, globalComment: '' });

const EXAMPLE_FILES = [
  'FIVE.MAP', 'FOUR.MAP', 'ONE.MAP', 'SIX.MAP', 'THREE.MAP', 'TWO.MAP',
  'bounce/BOUNCE1.map', 'turing/TURING1.map', 'EMPTY303.MAP', 'TEST303.MAP', 'device-tests/NEWV33.MAP', 'device-tests/EDTEST.MAP',
];

describe('JSON: .MAP → JSON → .MAP gives back the same file (Testing Decision 2)', () => {
  it.each(EXAMPLE_FILES)('%s is byte-identical', (name) => {
    const original = bytesOf(name);
    const json = writeJson(readMap(original).document, none());
    const { document, warnings } = readJson(json);
    expect(writeMap(document)).toEqual(original);
    expect(warnings).toEqual(readMap(original).warnings);
  });
});

describe('JSON: the shape is unchanged', () => {
  it('ExportTest.json read and written again is the same text', () => {
    const text = textOf('Marvs_Tests/ExportTest.json');
    const { document, annotations } = readJson(text);
    expect(writeJson(document, annotations)).toBe(text);
  });

  it('writes the fields the editor has always written, in order', () => {
    const json = JSON.parse(writeJson(readMap(bytesOf('ONE.MAP')).document, none()));
    expect(Object.keys(json)).toEqual([
      'header', 'versionMajor', 'versionMinor', 'filename', 'placeholderBytes', 'mappings', 'variables',
    ]);
    expect(Object.keys(json.mappings[0])).toEqual([
      'sourceType', 'sourceFunction', 'sourceFunctionExtra',
      'destinationType', 'destinationFunction', 'destinationFunctionExtra',
      'unused1', 'unused2', 'unused3', 'unused4',
    ]);
  });
});

describe('JSON: fewer than 70 rows (Testing Decision 5)', () => {
  it('loads as 70 rows, the missing ones empty and written as the device writes them', () => {
    const full = JSON.parse(writeJson(readMap(bytesOf('FIVE.MAP')).document, none()));
    full.mappings = full.mappings.slice(0, 3);
    const { document } = readJson(JSON.stringify(full));
    expect(document.rows).toHaveLength(70);
    expect(document.rows.map((r) => r.index)).toEqual([...Array(70).keys()]);
    const out = writeMap(document);
    const original = bytesOf('FIVE.MAP');
    expect(Array.from(out.slice(70, 70 + 3 * 20))).toEqual(Array.from(original.slice(70, 70 + 3 * 20)));
    const row3 = new DataView(out.buffer, 70 + 3 * 20, 20);
    expect([...Array(10).keys()].map((w) => row3.getUint16(w * 2, true)))
      .toEqual([0xffff, 0xffff, 0xffff, 0xffff, 0xffff, 0xffff, 0xffff, 0xffff, 0xffff, 0]);
  });

  it('loads a file with no mappings at all', () => {
    expect(readJson('{}').document.rows).toHaveLength(70);
  });

  it('ignores rows after 70 and says so', () => {
    const json = JSON.parse(writeJson(readMap(bytesOf('ONE.MAP')).document, none()));
    json.mappings.push(json.mappings[0]);
    const { document, warnings } = readJson(JSON.stringify(json));
    expect(document.rows).toHaveLength(70);
    expect(warnings.join('\n')).toMatch(/71 rows/);
  });
});

describe('JSON: Annotations (Testing Decision 9)', () => {
  const annotations: Annotations = {
    rowComments: { 0: 'kick', 7: 'bass ü' },
    rowColors: { 0: 'red', 69: '#123456' },
    globalComment: 'A mapping for the live set',
  };

  it('survive a JSON round trip', () => {
    const doc = readMap(bytesOf('TWO.MAP')).document;
    expect(readJson(writeJson(doc, annotations)).annotations).toEqual(annotations);
  });

  it('never change the .MAP bytes', () => {
    const original = bytesOf('TWO.MAP');
    const { document } = readJson(writeJson(readMap(original).document, annotations));
    expect(writeMap(document)).toEqual(original);
  });

  it('are empty for a file without them', () => {
    expect(readJson(writeJson(readMap(bytesOf('ONE.MAP')).document, none())).annotations).toEqual(none());
  });

  it('drop a comment for a row that does not exist, and say so', () => {
    const { annotations: a, warnings } = readJson(JSON.stringify({ editorMetadata: { rowComments: { 70: 'x', 3: 'y' } } }));
    expect(a.rowComments).toEqual({ 3: 'y' });
    expect(warnings.join('\n')).toMatch(/70/);
  });
});

describe('JSON: the name padding (0001 Decision 17, 0002 Decision 23)', () => {
  // JSON carries the name, not its 12 bytes: the name comes back padded as the firmware of the
  // mapping's version pads it. These two hand-made files are marked 2.02 / 3.00 but have v3.03
  // padding, so only their bytes 18-29 change, to the old form.
  it.each(['device-tests/OLDV22.MAP', 'device-tests/OLDV30.MAP'])('%s changes only in bytes 18-29', (name) => {
    const original = bytesOf(name);
    const out = writeMap(readJson(writeJson(readMap(original).document, none())).document);
    expect(Array.from(out.slice(0, 18))).toEqual(Array.from(original.slice(0, 18)));
    expect(Array.from(out.slice(30))).toEqual(Array.from(original.slice(30)));
    expect(Array.from(out.slice(18, 30))).toEqual([...Array.from(original.slice(18, 24)), 0, ...new Array(5).fill(0x20)]);
  });
});

describe('JSON: unknown values survive', () => {
  it('keeps an unknown source base and reports it as readMap does', () => {
    const json = JSON.parse(writeJson(readMap(bytesOf('FIVE.MAP')).document, none()));
    json.mappings[0].sourceType = 0x99;
    const { document, warnings } = readJson(JSON.stringify(json));
    expect(document.rows[0].source.type.key).toBe(0x99);
    expect(warnings.join('\n')).toMatch(/source base 153/);
  });

  it('keeps header bytes 30-69 (placeholderBytes)', () => {
    const bytes = bytesOf('FIVE.MAP');
    bytes.set([1, 2, 3], 30);
    expect(writeMap(readJson(writeJson(readMap(bytes).document, none())).document)).toEqual(bytes);
  });
});

describe('writeJson: bad values', () => {
  it('throws an error naming the field and value, as writeMap does', () => {
    const doc = readMap(bytesOf('FIVE.MAP')).document;
    doc.variables[2].value = -5;
    expect(() => writeJson(doc, none())).toThrow(/Variable C.*-5/);
  });
});

describe('JSON: the old shape (header object, rows with source/destination)', () => {
  it('reads it', () => {
    const { document } = readJson(JSON.stringify({
      header: { headerText: 'NerdSEQ Mapping', majorVersion: 3, minorVersion: 0, fileName: 'OLD' },
      rows: [{ source: { type: 11, function: 4, extra: 0 }, destination: { type: 0, function: 0, extra: 0 } }],
      variables: [{ name: 'Variable A', value: 12 }],
    }));
    expect(document.header.fileName).toBe('OLD');
    expect(document.rows[0].source.type.key).toBe(11);
    expect(document.rows[0].source.function.key).toBe(4);
    expect(document.variables[0].value).toBe(12);
  });
});

describe('JSON: bad input', () => {
  it('throws an error for text that is not JSON', () => {
    expect(() => readJson('{ not json')).toThrow(/not valid JSON/);
  });
  it('throws an error naming the field and value for a word out of range', () => {
    expect(() => readJson(JSON.stringify({ mappings: [{ sourceType: 70000 }] })))
      .toThrow(/mappings\/0\/sourceType.*65535/);
  });
  it('throws an error naming the field for a variable that is not a number', () => {
    expect(() => readJson(JSON.stringify({ variables: ['x'] }))).toThrow(/variables\/0/);
  });
  it('names at most 5 problems and says what to do', () => {
    const mappings = Array.from({ length: 8 }, () => ({ sourceType: -1 }));
    const message = (() => { try { readJson(JSON.stringify({ mappings })); return ''; } catch (e) { return (e as Error).message; } })();
    expect(message).toMatch(/mappings\/4\/sourceType/);
    expect(message).not.toMatch(/mappings\/5\/sourceType/);
    expect(message).toMatch(/\+3 more/);
    expect(message).toMatch(/Export the mapping again/);
  });
  it('throws an error for JSON that is not an object', () => {
    expect(() => readJson('[1, 2]')).toThrow(/object/);
  });
});
