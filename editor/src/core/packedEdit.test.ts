import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readMap, editPackedExtra, choicesFor, EMPTY_KEY, type Side, type Triplet, type Version } from './index';

// Plan 0002 step 5, Decisions 5, 8, 13, 16, 27, 28: one part of a packed extra edited, the word the device writes.
const EXAMPLES = fileURLToPath(new URL('../../../examples/', import.meta.url));
const V303: Version = { majorVersion: 3, minorVersion: 3 };
const V202: Version = { majorVersion: 2, minorVersion: 2 };
const E = EMPTY_KEY;
const CALC = 10, MCC = 6, I2C_DST = 6;
const load = (name: string) => readMap(new Uint8Array(readFileSync(EXAMPLES + name))).document;
// The old I2C form (Decision 16): high byte 00 in a file below 3.03
const oldFormI2c = (extra: number, v: Version) => extra !== EMPTY_KEY && extra >> 8 === 0 && v.majorVersion * 100 + v.minorVersion < 303;
const tripletOf = (t: { type: { key: number }; function: { key: number }; extra: { keyOrValue: number } }): Triplet =>
  ({ base: t.type.key, function: t.function.key, extra: t.extra.keyOrValue });

describe('operands (Decision 13)', () => {
  const calc = (extra: number): Triplet => ({ base: CALC, function: 0, extra });
  it('TEST303 row 00: A = constant 20 on an empty extra writes 6B00, as the device', () => {
    const row = load('TEST303.MAP').rows[0];
    expect(editPackedExtra('source', calc(E), V303, 0, 0x6b)).toBe(row.source.extra.keyOrValue);
    expect(row.source.extra.keyOrValue).toBe(0x6b00);
  });
  it('a new half alone is 00 on the other side', () => {
    expect(editPackedExtra('source', calc(E), V303, 1, 0x0a)).toBe(0x000a);
  });
  it('editing one half never changes the other', () => {
    expect(editPackedExtra('source', calc(0x6b00), V303, 1, 0x0a)).toBe(0x6b0a);
    expect(editPackedExtra('source', calc(0x6b0a), V303, 0, 0x14)).toBe(0x140a);
  });
  it('OLDV22 row 04: an FF read is kept unless that half is edited', () => {
    const doc = load('device-tests/OLDV22.MAP');
    const t = tripletOf(doc.rows[4].source);
    expect(t.extra).toBe(0x6bff);
    expect(editPackedExtra('source', t, doc.header, 0, 0x10)).toBe(0x10ff);
    expect(editPackedExtra('source', t, doc.header, 1, 0x05)).toBe(0x6b05);
  });
  it('the destination CALC (base 18) packs the same way', () => {
    expect(editPackedExtra('destination', { base: 18, function: 0, extra: E }, V303, 0, 0x6b)).toBe(0x6b00);
  });
  it('FF|FF would be the empty field: refused, naming the field', () => {
    expect(() => editPackedExtra('source', calc(0x6bff), V303, 0, 0xff)).toThrow(/FF\|FF/);
  });
});

describe('I2C (Decisions 5, 16, 27)', () => {
  const i2c = (fn: number, extra: number): Triplet => ({ base: I2C_DST, function: fn, extra });
  it('a new extra starts at the default address: port 5 = 3105, ES.CO (functions 8-9) 4105', () => {
    expect(editPackedExtra('destination', i2c(0, E), V303, 1, 5)).toBe(0x3105);
    expect(editPackedExtra('destination', i2c(8, E), V303, 1, 5)).toBe(0x4105);
    expect(editPackedExtra('destination', i2c(9, E), V303, 1, 5)).toBe(0x4105);
  });
  it('a new address alone has port 0', () => {
    expect(editPackedExtra('destination', i2c(0, E), V303, 0, 0x40)).toBe(0x4000);
  });
  it('editing one part never changes the other', () => {
    expect(editPackedExtra('destination', i2c(0, 0x3105), V303, 0, 0x40)).toBe(0x4005);
    expect(editPackedExtra('destination', i2c(0, 0x3105), V303, 1, 7)).toBe(0x3107);
  });
  it('OLDV22: an old-form 0005 below 3.03, edited, is written packed with address 31', () => {
    const doc = load('device-tests/OLDV22.MAP');
    const row = doc.rows.find((r) => r.destination.type.key === I2C_DST && oldFormI2c(r.destination.extra.keyOrValue, doc.header))!;
    const t = tripletOf(row.destination);
    expect(t.extra).toBe(0x0005);
    expect(editPackedExtra('destination', t, doc.header, 1, 6)).toBe(0x3106);
    expect(editPackedExtra('destination', t, doc.header, 1, 5)).toBe(0x3105);
    expect(editPackedExtra('destination', t, doc.header, 0, 0x40)).toBe(0x4005);
  });
  it('the old form is address 31 for every function, also 8-9 (Appendix A line 1790)', () => {
    expect(editPackedExtra('destination', i2c(8, 0x0005), V202, 1, 6)).toBe(0x3106);
  });
  it('from 3.03 on, 0005 is address 00 and kept so', () => {
    expect(editPackedExtra('destination', i2c(0, 0x0005), V303, 1, 6)).toBe(0x0006);
  });
  it('an address or port above 127 is refused, naming the part', () => {
    expect(() => editPackedExtra('destination', i2c(0, E), V303, 1, 128)).toThrow(/I2C port: 128/);
  });
});

describe('MIDI CC source event word (Decision 8)', () => {
  const mcc = (extra: number, fn = 0): Triplet => ({ base: MCC, function: fn, extra });
  it('TEST303 rows 04-06: event mode on an empty extra = 8000, level mode = 0000', () => {
    const doc = load('TEST303.MAP');
    for (const r of [4, 5]) {
      const t = tripletOf(doc.rows[r].source);
      expect(editPackedExtra('source', { ...t, extra: E }, V303, 0, 1)).toBe(t.extra);
      expect(t.extra).toBe(0x8000);
    }
    const t6 = tripletOf(doc.rows[6].source);
    expect(editPackedExtra('source', { ...t6, extra: E }, V303, 0, 0)).toBe(t6.extra);
    expect(editPackedExtra('source', { ...t6, extra: E }, V303, 1, 0)).toBe(0x0000);
    expect(t6.extra).toBe(0x0000);
  });
  it('level mode: the controller is the word', () => {
    expect(editPackedExtra('source', mcc(5), V303, 1, 74)).toBe(74);
  });
  it('event mode: controller and value each kept when the other is edited', () => {
    expect(editPackedExtra('source', mcc(0x8507), V303, 1, 9)).toBe(0x8907);
    expect(editPackedExtra('source', mcc(0x8507), V303, 2, 0x7f)).toBe(0x857f);
  });
  it('switching modes keeps the controller; level drops the value, event starts it at 0', () => {
    expect(editPackedExtra('source', mcc(0x8507), V303, 0, 0)).toBe(0x0005);
    expect(editPackedExtra('source', mcc(0x0005), V303, 0, 1)).toBe(0x8500);
  });
  it('a value in level mode is refused (the part does not exist there)', () => {
    expect(() => editPackedExtra('source', mcc(5), V303, 2, 3)).toThrow(/level mode/);
  });
  it('a level word above 127 (unknown, kept as read) is clamped to 127 on its next edit', () => {
    expect(editPackedExtra('source', mcc(0x0200), V303, 0, 1)).toBe(0x8000 | (127 << 8));
  });
});

describe('every packing', () => {
  it('EMPTY_KEY clears the whole extra', () => {
    expect(editPackedExtra('source', { base: CALC, function: 0, extra: 0x6b00 }, V303, 0, E)).toBe(E);
    expect(editPackedExtra('destination', { base: I2C_DST, function: 0, extra: 0x3105 }, V303, 1, E)).toBe(E);
  });
  it('an extra that is not a packed word is refused, naming base and function', () => {
    expect(() => editPackedExtra('destination', { base: 14, function: 0, extra: 160 }, V303, 0, 1)).toThrow(/base 14 function 0/);
  });
  it('a part index the packing does not have is refused', () => {
    expect(() => editPackedExtra('source', { base: CALC, function: 0, extra: E }, V303, 2, 1)).toThrow(/part 2/);
  });

  // Unknown values survive: setting a part to the value it holds gives back the word as stored
  const files = ['FIVE.MAP', 'FOUR.MAP', 'ONE.MAP', 'SIX.MAP', 'THREE.MAP', 'TWO.MAP', 'bounce/BOUNCE1.map',
    'turing/TURING1.map', 'EMPTY303.MAP', 'TEST303.MAP', 'device-tests/OLDV22.MAP', 'device-tests/OLDV30.MAP', 'device-tests/NEWV33.MAP'];
  it.each(files)('%s: each part set to its stored value keeps every packed word (old-form I2C aside)', (name) => {
    const doc = load(name);
    let seen = 0;
    doc.rows.forEach((row) => {
      for (const side of ['source', 'destination'] as Side[]) {
        const t = tripletOf(row[side]);
        const c = choicesFor(side, 'extra', t);
        if (c.kind !== 'packed' || t.extra === E) continue;
        if (c.packing === 'i2c' && oldFormI2c(t.extra, doc.header)) continue;
        const parts = c.packing === 'operands' ? [t.extra >> 8, t.extra & 0xff]
          : c.packing === 'i2c' ? [t.extra >> 8, t.extra & 0xff]
          : t.extra & 0x8000 ? [1, (t.extra >> 8) & 0x7f, t.extra & 0xff] : [0, t.extra];
        parts.forEach((p, i) => expect(editPackedExtra(side, t, doc.header, i, p)).toBe(t.extra));
        seen++;
      }
    });
    if (name === 'TEST303.MAP') expect(seen).toBeGreaterThan(0);
  });
});
