import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readMap, describeTriplet, describeRow, choicesFor, packExtra, unpackExtra, defaultI2cAddress, type Choices, type Version } from './index';

// A Header fits as it is (Decision 24)
const EXAMPLES = fileURLToPath(new URL('../../../examples/', import.meta.url));
const V303: Version = { majorVersion: 3, minorVersion: 3 };
const V202: Version = { majorVersion: 2, minorVersion: 2 };
const EMPTY = 0xffff;
const src = (base: number, fn = EMPTY, extra = EMPTY, version = V303) => describeTriplet('source', { base, function: fn, extra }, version);
const dst = (base: number, fn = EMPTY, extra = EMPTY, version = V303) => describeTriplet('destination', { base, function: fn, extra }, version);
const entries = (c: Choices) => (c.kind === 'list' ? c.entries : []);
const labels = (c: Choices) => entries(c).map((e) => e.label);

describe('describe: device facts (plan 0002, Decisions 7, 8, 10)', () => {
  it('DUAL PSET is 160, 150 is EDCY', () => {
    expect(dst(14, 0, 160).extra.label).toBe('PSET');
    expect(dst(14, 0, 150).extra.label).toBe('EDCY');
  });
  it('CALC 71 is PROB on both sides, destination base 18 is CALC', () => {
    expect(src(10, 71).function.label).toBe('PROB');
    expect(dst(18, 71).function.label).toBe('PROB');
    expect(dst(18).base.label).toBe('CALC');
    expect(dst(17).base.label).toBe('CTRL');
  });
  it('CTRL source extra 3 is 3RW', () => {
    expect(src(14, 0, 3).extra.label).toBe('3RW');
    expect(src(14, 0, 0).extra.label).toBe('0RW');
    expect(src(14, 0, 69).extra.label).toBe('69RW');
  });
  it('labels as the device shows them', () => {
    expect(src(12, 9).function.label).toBe('PLSE');
    expect(dst(2, 0, 19).extra.label).toBe('PTCH');
    expect(src(5, 0).function.label).toBe('TC 1');
    expect(src(5, 15).function.label).toBe('TC16');
    expect(src(0).base.label).toBe('CV');
    expect(dst(11).base.label).toBe('CV16');
    expect(src(5, 0, 6).extra.label).toBe('C-0N');
  });
  it('gives long names and help from Appendix A', () => {
    const plse = src(12, 9).function;
    expect(plse.longName).toBe('Create Pulse from Command');
    expect(plse.help).toMatch(/mailbox/);
    expect(src(0).base.longName).toBe('CV/MOD in- and outputs');
  });
  it('FIVE.MAP row 16: ENV selected by variable has a label', () => {
    const f = dst(4, 8).function;
    expect(f.known).toBe(true);
    expect(f.label).toBe('V  A');
    expect(f.reference).toEqual({ kind: 'variable', index: 0 });
  });
});

describe('describe: operands (Decisions 8, 10, 13)', () => {
  it('9 is TH, 10-25 variables, 26-95 rows, 96-254 inverted constants 9-167', () => {
    const e = src(10, 0, (9 << 8) | 20).extra;
    expect(e.label).toBe('THVK');
    expect(e.parts?.map((p) => p.label)).toEqual(['TH', 'VK']);
    expect(e.parts?.[1].reference).toEqual({ kind: 'variable', index: 10 });
    const rows = src(11, 0, (26 << 8) | 95).extra;
    expect(rows.parts?.map((p) => p.label)).toEqual(['00', '45']);
    expect(rows.parts?.[1].reference).toEqual({ kind: 'row', index: 69 });
    const consts = dst(18, 0, (96 << 8) | 254).extra;
    expect(consts.parts?.map((p) => [p.label, p.inverted])).toEqual([['09', true], ['A7', true]]);
    expect(src(10, 0, 0x0008).extra.label).toBe('=0=8');
  });
  it('an FF half is constant 168, with a note', () => {
    const e = src(10, 0, 0x14ff).extra;
    expect(e.known).toBe(true);
    expect(e.parts?.[1]).toMatchObject({ label: 'A8', inverted: true });
    expect(e.note).toMatch(/168/);
  });
});

describe('describe: I2C destination extra by version (Decision 16)', () => {
  it('below 3.03 an old-form value is shown with the address the device converts it to', () => {
    const e = dst(6, 0, 0x0005, V202).extra;
    expect(e.label).toBe('31|05');
    expect(e.note).toMatch(/converted by the NerdSEQ when loading/);
    // Decision 16 as corrected: address 31 for every function (Appendix A line 1790)
    expect(dst(6, 8, 0x0005, { majorVersion: 3, minorVersion: 0 }).extra.label).toBe('31|05');
  });
  it('from 3.03 on it is address 00', () => {
    const e = dst(6, 0, 0x0005, V303).extra;
    expect(e.label).toBe('00|05');
    expect(e.note).toBeUndefined();
  });
  it('a packed value is the same in every version', () => {
    expect(dst(6, 0, 0x3105, V202).extra.label).toBe('31|05');
    expect(dst(6, 0, 0x3105, V303).extra.parts?.map((p) => p.value)).toEqual([0x31, 5]);
  });
});

describe('defaultI2cAddress: a new I2C extra is written in packed form (Decisions 5, 16)', () => {
  it('0x41 for AESC/BESC (functions 8-9), 0x31 for every other function', () => {
    expect(defaultI2cAddress(8)).toBe(0x41);
    expect(defaultI2cAddress(9)).toBe(0x41);
    for (const fn of [0, 1, 7, 10, EMPTY]) expect(defaultI2cAddress(fn)).toBe(0x31);
  });
});

describe('describe: ranges and packed words', () => {
  it('MIDI CC source: level and event word', () => {
    expect(src(6, 0, 5).extra.label).toBe('#  5');
    expect(src(6, 0, 0x8000).extra.label).toBe('0000');
    expect(src(6, 0, 0x8000 | (32 << 8) | 12).extra.label).toBe('200C');
  });
  it('NRPN, VAR and MIDI CC destination', () => {
    // Unconfirmed on the device: what the NerdSEQ shows for NRPN 1000-9999 (asked, STATUS)
    expect(src(7, 0, 9999).extra.label).toBe('#9999');
    expect(src(9, 0, 0).extra.label).toBe('SRC');
    expect(src(9, 0, 1).extra.label).toBe('#000');
    expect(src(9, 0, 4096).extra.label).toBe('#FFF');
    expect(dst(5, 0, 127).extra.label).toBe('#127');
    expect(dst(5, 0, 128).extra.label).toBe('N  0');
    expect(dst(5, 0, 10127).extra.label).toBe('9999');
  });
});

describe('describe: unknown and empty values are kept, never thrown (Decision 24)', () => {
  it('labels unknown values B?, F?, E?', () => {
    expect(dst(19).base).toMatchObject({ value: 19, label: 'B?19', known: false, longName: 'Unknown base 19' });
    expect(src(0, 99).function).toMatchObject({ value: 99, label: 'F?99', known: false });
    expect(src(0, 0, 9).extra).toMatchObject({ value: 9, label: 'E?9', known: false });
    expect(src(9, 0, 4097).extra.label).toBe('E?4097');
    expect(dst(19, 3, 7).function.label).toBe('F?3');
  });
  it('notes an extra under a function that takes none: not used, kept', () => {
    expect(dst(10, 0, 0x123).extra).toMatchObject({ label: 'E?291', known: false, note: 'Not used by TPS; kept as read' });
    // GLOB SYNC (6) after a function change from FILL with 52 (plan 0002 step 8 check)
    expect(dst(10, 6, 52).extra).toMatchObject({ label: 'E?52', known: false, note: 'Not used by SYNC; kept as read' });
  });
  it('notes an extra out of range for its function: kept until edited', () => {
    expect(dst(10, 11, 52).extra).toMatchObject({ label: 'E?52', known: false, note: 'Out of range for MODE; kept until edited' });
    expect(src(9, 0, 4097).extra).toMatchObject({ label: 'E?4097', known: false, note: 'Out of range for #  A; kept until edited' });
  });
  it('labels empty fields ----', () => {
    const t = src(EMPTY);
    expect([t.base, t.function, t.extra].map((f) => [f.label, f.empty, f.known])).toEqual([
      ['----', true, true], ['----', true, true], ['----', true, true],
    ]);
  });
  it('notes that an empty CV or ENV source extra reads as VAL', () => {
    expect(src(0, 0).extra.note).toMatch(/VAL/);
    expect(src(4, 0).extra.note).toMatch(/VAL/);
  });
  it('describes a whole row', () => {
    const r = describeRow({ source: { base: 10, function: 71, extra: 0x0102 }, destination: { base: 14, function: 0, extra: 160 } }, V303);
    expect([r.source.function.label, r.destination.extra.label]).toEqual(['PROB', 'PSET']);
  });
});

describe('choices: counts per base match Appendix A', () => {
  const fnCount = (side: 'source' | 'destination', base: number) => entries(choicesFor(side, 'function', { base })).length;
  it('has 15 source and 19 destination bases', () => {
    expect(labels(choicesFor('source', 'base', {}))).toEqual(
      ['CV', 'TRIG', 'TRCK', 'AUTM', 'ENV', 'MIDI', 'MCC', 'NRPN', 'I2C', 'VAR', 'CALC', 'SKIP', 'GLOB', 'EXT', 'CTRL']);
    expect(labels(choicesFor('destination', 'base', {}))).toEqual(
      ['CV', 'TRIG', 'TRCK', 'AUTM', 'ENV', 'MCON', 'I2C', 'AUDI', 'SETV', 'RNDM', 'GLOB', 'CV16', 'TABL', 'MIDI', 'DUAL', 'SKIP', 'VISU', 'CTRL', 'CALC']);
  });
  it('functions per source base', () => {
    expect([...Array(15).keys()].map((b) => fnCount('source', b)))
      .toEqual([16, 82, 8, 8, 8, 49, 49, 49, 2, 86, 72, 96, 12, 5, 4]);
  });
  it('functions per destination base (MCON with the editor LRN)', () => {
    expect([...Array(19).keys()].map((b) => fnCount('destination', b)))
      .toEqual([2, 5, 95, 94, 94, 49, 10, 16, 86, 16, 20, 83, 41, 48, 4, 96, 5, 3, 72]);
  });
  it('extras per base', () => {
    const n = (side: 'source' | 'destination', base: number) => entries(choicesFor(side, 'extra', { base, function: 0 })).length;
    expect([0, 2, 4, 5, 8, 14].map((b) => n('source', b))).toEqual([4, 20, 9, 366, 128, 70]);
    expect([0, 1, 2, 3, 4, 8, 9, 11, 12, 13, 14, 17].map((b) => n('destination', b)))
      .toEqual([76, 198, 192, 10, 9, 6, 2, 64, 17, 7, 161, 70]);
  });
  it('marks the MIDI CC destination LRN as the editor\'s own (Decision 12)', () => {
    const lrn = entries(choicesFor('destination', 'function', { base: 5 })).find((e) => e.value === 48);
    expect(lrn).toMatchObject({ label: 'LRN', editorOnly: true });
    expect(entries(choicesFor('source', 'function', { base: 5 })).find((e) => e.value === 48)?.editorOnly).toBeUndefined();
  });
  it('kinds of extra', () => {
    expect(choicesFor('source', 'extra', { base: 1, function: 0 })).toEqual({ kind: 'none' });
    expect(choicesFor('source', 'extra', { base: 7, function: 0 })).toEqual({ kind: 'range', min: 0, max: 9999, entries: [], rule: 'nrpn' });
    expect(choicesFor('destination', 'extra', { base: 5, function: 0 })).toEqual({ kind: 'range', min: 0, max: 10127, entries: [], rule: 'mcon' });
    const v = choicesFor('source', 'extra', { base: 9, function: 0 });
    expect(v.kind === 'range' && [v.min, v.max, v.entries.map((e) => [e.value, e.label])]).toEqual([0, 4096, [[0, 'SRC']]]);
    const ops = choicesFor('source', 'extra', { base: 10, function: 0 });
    expect(ops.kind === 'packed' && ops.packing).toBe('operands');
    expect(ops.kind === 'packed' && ops.parts.map((p) => entries(p).length)).toEqual([255, 255]);
    const i2c = choicesFor('destination', 'extra', { base: 6, function: 0 });
    expect(i2c).toEqual({ kind: 'packed', packing: 'i2c', parts: [{ kind: 'range', min: 0, max: 127, entries: [] }, { kind: 'range', min: 0, max: 127, entries: [] }] });
  });
  it('an unknown base offers no functions or extras', () => {
    expect(choicesFor('destination', 'function', { base: 19 })).toEqual({ kind: 'none' });
    expect(choicesFor('destination', 'extra', { base: 19, function: 0 })).toEqual({ kind: 'none' });
  });
});

describe('choices: per-function extras (GLOB FILL, AUDI sample slots, EXT)', () => {
  const ex = (side: 'source' | 'destination', base: number, fn: number) => choicesFor(side, 'extra', { base, function: fn });
  it('GLOB destination', () => {
    expect(entries(ex('destination', 10, 19)).length).toBe(53);
    expect(labels(ex('destination', 10, 19)).slice(0, 2)).toEqual(['FI 1', 'FI 2']);
    expect(entries(ex('destination', 10, 9)).length).toBe(16);
    expect(entries(ex('destination', 10, 10)).length).toBe(22);
    expect(entries(ex('destination', 10, 11)).length).toBe(8);
    expect(ex('destination', 10, 12)).toEqual({ kind: 'none' });
    expect(ex('destination', 10, 8)).toEqual({ kind: 'none' });
  });
  it('AUDI sample slots have START, END, POS', () => {
    expect(entries(ex('destination', 7, 0)).length).toBe(23);
    for (const fn of [4, 15]) expect(labels(ex('destination', 7, fn))).toEqual(['START', 'END', 'POS']);
  });
  it('EXT source', () => {
    expect([0, 1, 2, 3, 4].map((fn) => entries(ex('source', 13, fn)).length)).toEqual([16, 12, 19, 86, 86]);
    expect(entries(ex('source', 13, 3))[16]).toMatchObject({ label: 'RW00', reference: { kind: 'row', index: 0 } });
  });
  it('VISU destination', () => {
    expect([0, 1, 2, 3, 4].map((fn) => entries(ex('destination', 16, fn)).length)).toEqual([20, 4, 16, 48, 48]);
  });
});

describe('packExtra / unpackExtra', () => {
  it('operands: (A << 8) | B', () => {
    expect(packExtra('operands', [9, 20])).toBe(0x0914);
    expect(unpackExtra('operands', 0x0914)).toEqual([9, 20]);
  });
  it('i2c: address << 8 | port', () => {
    expect(packExtra('i2c', [0x31, 5])).toBe(0x3105);
    expect(unpackExtra('i2c', 0x4105)).toEqual([0x41, 5]);
  });
  it('MIDI CC event word: [event, controller, value]', () => {
    expect(packExtra('mccEvent', [1, 32, 12])).toBe(0x8000 | (32 << 8) | 12);
    expect(unpackExtra('mccEvent', 0xa00c)).toEqual([1, 32, 12]);
    expect(packExtra('mccEvent', [0, 5, 0])).toBe(5);
    expect(unpackExtra('mccEvent', 5)).toEqual([0, 5, 0]);
  });
  it('throws naming the part for a part out of range', () => {
    expect(() => packExtra('operands', [256, 0])).toThrow(/operand A.*256/);
    expect(() => packExtra('i2c', [128, 0])).toThrow(/I2C address.*128/);
    expect(() => packExtra('mccEvent', [1, 0, 128])).toThrow(/value.*128/);
  });
  it('keeps an FF operand half, but never packs the empty field', () => {
    expect(packExtra('operands', [20, 255])).toBe(0x14ff);
    expect(() => packExtra('operands', [255, 255])).toThrow(/empty field/);
  });
});

describe('every device file is described with known values (plan 0002, Testing decisions)', () => {
  const files = ['FIVE.MAP', 'FOUR.MAP', 'ONE.MAP', 'SIX.MAP', 'THREE.MAP', 'TWO.MAP', 'bounce/BOUNCE1.map',
    'turing/TURING1.map', 'EMPTY303.MAP', 'TEST303.MAP', 'device-tests/OLDV22.MAP', 'device-tests/OLDV30.MAP', 'device-tests/NEWV33.MAP'];
  it.each(files)('%s', (name) => {
    const { document } = readMap(new Uint8Array(readFileSync(EXAMPLES + name)));
    const unknownFields: string[] = [];
    document.rows.forEach((row, r) => {
      const meaning = describeRow({
        source: { base: row.source.type.key, function: row.source.function.key, extra: row.source.extra.keyOrValue },
        destination: { base: row.destination.type.key, function: row.destination.function.key, extra: row.destination.extra.keyOrValue },
      }, document.header);
      for (const side of ['source', 'destination'] as const) for (const f of ['base', 'function', 'extra'] as const) {
        if (!meaning[side][f].known) unknownFields.push(r + ' ' + side + ' ' + f + ' ' + meaning[side][f].label);
      }
    });
    expect(unknownFields).toEqual([]);
  });
});
