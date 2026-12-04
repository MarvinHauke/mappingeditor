import { describe, it, expect } from 'vitest';
import {
  learnedExtra, operandOf, rangeWord, rangeNumber, rangeLimits, fitExtra, editPackedExtra, choicesFor,
  describeTriplet, SOURCE_BASE, DESTINATION_BASE, MIDI_LEARN_FUNCTION, EMPTY_LABEL, EMPTY_KEY,
  type Triplet, type Version, type Side,
} from './index';

// Plan 0002 step 5a (Decisions 19, 30-33): rules that turn a value into stored bytes, at the front door.
const V303: Version = { majorVersion: 3, minorVersion: 3 };
const V300: Version = { majorVersion: 3, minorVersion: 0 };
const E = EMPTY_KEY;
const t = (base: number, fn: number, extra: number): Triplet => ({ base, function: fn, extra });
const cc = (channel: number, n: number, value = 0) => ({ type: 'cc', channel, cc: n, value });
const nrpn = (channel: number, n: number) => ({ type: 'nrpn', channel, nrpn: n, nrpnValue: 0 });
const note = (channel: number, n: number) => ({ type: 'note', channel, note: n, velocity: 100 });

describe('learnedExtra (Decisions 29, 32, 33; Appendix A MCC, NRPN, MCON)', () => {
  const MCON = DESTINATION_BASE.MCON, MCC = SOURCE_BASE.MCC;
  it('MCON: a CC n is n, an NRPN n is 128 + n', () => {
    expect(learnedExtra('destination', t(MCON, 0, E), cc(2, 7))).toEqual({ function: 2, extra: 7 });
    expect(learnedExtra('destination', t(MCON, 0, E), nrpn(0, 5))).toEqual({ function: 0, extra: 0x85 });
  });
  it('the port sets the function: TRS 0-15, USB host 16-31, USB device 32-47', () => {
    expect(learnedExtra('destination', t(MCON, 0, E), cc(2, 7), 'host')?.function).toBe(18);
    expect(learnedExtra('destination', t(MCON, 0, E), cc(2, 7), 'device')?.function).toBe(34);
  });
  it('MCC source: an empty or level cell learns the controller', () => {
    expect(learnedExtra('source', t(MCC, MIDI_LEARN_FUNCTION, E), cc(0, 7, 3))).toEqual({ function: 0, extra: 7 });
    expect(learnedExtra('source', t(MCC, 0, 20), cc(0, 7, 3))).toEqual({ function: 0, extra: 7 });
  });
  it('MCC source: an event cell learns controller and value', () => {
    expect(learnedExtra('source', t(MCC, 0, 0x8000), cc(1, 7, 3))).toEqual({ function: 1, extra: 0x8703 });
  });
  it('NRPN source learns the NRPN number', () => {
    expect(learnedExtra('source', t(SOURCE_BASE.NRPN, 0, E), nrpn(3, 1234))).toEqual({ function: 3, extra: 1234 });
  });
  it('MIDI source: a per-note extra learns the note in its group, any other extra keeps it (Decision 33)', () => {
    const MIDI = SOURCE_BASE.MIDI;
    expect(learnedExtra('source', t(MIDI, 0, 6), note(0, 60))).toEqual({ function: 0, extra: 66 });
    expect(learnedExtra('source', t(MIDI, 0, 200), note(0, 60))).toEqual({ function: 0, extra: 186 });
    expect(learnedExtra('source', t(MIDI, 0, 365), note(0, 0))).toEqual({ function: 0, extra: 246 });
    expect(learnedExtra('source', t(MIDI, 0, 2), note(4, 60))).toEqual({ function: 4, extra: 2 });
    expect(learnedExtra('source', t(MIDI, 0, E), note(4, 60))).toEqual({ function: 4, extra: E });
  });
  it('MIDI source: a note above 119 in a per-note cell keeps the extra', () => {
    expect(learnedExtra('source', t(SOURCE_BASE.MIDI, 0, 6), note(0, 120))).toEqual({ function: 0, extra: 6 });
  });
  it('a message that does not fit the cell is null', () => {
    expect(learnedExtra('source', t(MCC, 0, E), nrpn(0, 5))).toBeNull();
    expect(learnedExtra('source', t(SOURCE_BASE.NRPN, 0, E), cc(0, 5))).toBeNull();
    expect(learnedExtra('destination', t(MCON, 0, E), note(0, 5))).toBeNull();
    expect(learnedExtra('source', t(SOURCE_BASE.MIDI, 0, 6), cc(0, 5))).toBeNull();
  });
  it('a base that does not learn throws, naming it', () => {
    expect(() => learnedExtra('source', t(SOURCE_BASE.CV, 0, E), cc(0, 5))).toThrow(/CV/);
  });
});

describe('operandOf (Decision 32; Appendix A operand table)', () => {
  it('codes 0-8 are constants, 9 the threshold, 10-25 variables, 26-95 rows, 96-255 inverted constants', () => {
    expect(operandOf(9)).toMatchObject({ kind: 'threshold', value: null, group: 'threshold', label: 'TH' });
    expect(operandOf(10)).toMatchObject({ kind: 'variable', value: 0, group: 'variables', label: 'VA',
      reference: { kind: 'variable', index: 0 } });
    expect(operandOf(26)).toMatchObject({ kind: 'row', value: 0, group: 'rows', label: '00', reference: { kind: 'row', index: 0 } });
    expect(operandOf(3)).toMatchObject({ kind: 'constant', value: 3, group: 'constants', label: '=3' });
    expect(operandOf(100)).toMatchObject({ kind: 'constant', value: 13, group: 'invertedConstants', inverted: true });
    expect(operandOf(255)).toMatchObject({ kind: 'constant', value: 168, group: 'invertedConstants', label: 'A8' });
  });
  it('group names cover the codes they hold', () => {
    expect(operandOf(254).groupName).toBe(operandOf(255).groupName);
    expect(operandOf(255).groupName).toMatch(/9-168/);
    expect(operandOf(95).groupName).toMatch(/00-45/);
  });
  it('the decoder and the describer agree on every code', () => {
    for (let code = 0; code < 255; code++) {
      const parts = describeTriplet('source', t(SOURCE_BASE.CALC, 0, (code << 8) | 0), V303).extra.parts!;
      expect(parts[0].label).toBe(operandOf(code).label);
    }
  });
  it('a code outside 0-255 throws', () => {
    expect(() => operandOf(256)).toThrow(/operand/i);
    expect(() => operandOf(-1)).toThrow(/operand/i);
  });
});

describe('range words (Decision 32; Appendix A MCON, NRPN, VAR)', () => {
  it('MCON: CC n is n, NRPN n is 128 + n, and back', () => {
    expect(rangeWord('mcon', { kind: 'controller', number: 127 })).toBe(127);
    expect(rangeWord('mcon', { kind: 'nrpn', number: 0 })).toBe(128);
    expect(rangeWord('mcon', { kind: 'nrpn', number: 9999 })).toBe(10127);
    expect(rangeNumber('mcon', 10127)).toEqual({ kind: 'nrpn', number: 9999 });
    expect(rangeNumber('mcon', 7)).toEqual({ kind: 'controller', number: 7 });
  });
  it('NRPN source: the number itself', () => {
    expect(rangeWord('nrpn', { kind: 'nrpn', number: 1234 })).toBe(1234);
    expect(rangeNumber('nrpn', 9999)).toEqual({ kind: 'nrpn', number: 9999 });
  });
  it('VAR source: value n is n + 1, word 0 is SRC', () => {
    expect(rangeWord('var', { kind: 'value', number: 4095 })).toBe(4096);
    expect(rangeNumber('var', 4096)).toEqual({ kind: 'value', number: 4095 });
    expect(rangeWord('var', { kind: 'pass' })).toBe(0);
    expect(rangeNumber('var', 0)).toEqual({ kind: 'pass' });
  });
  it('empty and out-of-range words read as null', () => {
    expect(rangeNumber('mcon', E)).toBeNull();
    expect(rangeNumber('mcon', 10128)).toBeNull();
    expect(rangeNumber('nrpn', 10000)).toBeNull();
    expect(rangeNumber('var', 4097)).toBeNull();
  });
  it('out of range throws naming the field; clamp brings it in', () => {
    expect(() => rangeWord('nrpn', { kind: 'nrpn', number: 12000 })).toThrow(/NRPN.*12000/);
    expect(rangeWord('nrpn', { kind: 'nrpn', number: 12000 }, { clamp: true })).toBe(9999);
    expect(rangeWord('mcon', { kind: 'nrpn', number: -3 }, { clamp: true })).toBe(128);
    expect(rangeWord('var', { kind: 'value', number: 5000 }, { clamp: true })).toBe(4096);
  });
  it('a kind the rule lacks throws', () => {
    expect(() => rangeWord('nrpn', { kind: 'controller', number: 1 })).toThrow(/nrpn/);
    expect(() => rangeLimits('var', 'nrpn')).toThrow(/var/);
  });
  it('limits per kind', () => {
    expect(rangeLimits('mcon', 'controller')).toEqual({ min: 0, max: 127 });
    expect(rangeLimits('mcon', 'nrpn')).toEqual({ min: 0, max: 9999 });
    expect(rangeLimits('var', 'value')).toEqual({ min: 0, max: 4095 });
  });
  it("choicesFor's range names its rule", () => {
    expect(choicesFor('destination', 'extra', { base: DESTINATION_BASE.MCON, function: 0 })).toMatchObject({ kind: 'range', rule: 'mcon' });
    expect(choicesFor('source', 'extra', { base: SOURCE_BASE.VAR, function: 0 })).toMatchObject({ kind: 'range', rule: 'var' });
  });
});

describe('I2C address 00 below 3.03 (Decision 30)', () => {
  const i2c = (extra: number) => t(DESTINATION_BASE.I2C, 0, extra);
  it('editPackedExtra refuses address 00 below 3.03, naming the field', () => {
    expect(() => editPackedExtra('destination', i2c(0x3105), V300, 0, 0)).toThrow(/I2C address.*00.*3\.03/);
    expect(() => editPackedExtra('destination', i2c(E), V300, 0, 0)).toThrow(/I2C address/);
  });
  it('at 3.03 address 00 is allowed', () => {
    expect(editPackedExtra('destination', i2c(0x3105), V303, 0, 0)).toBe(0x0005);
  });
  it('other edits below 3.03 still work', () => {
    expect(editPackedExtra('destination', i2c(0x0005), V300, 1, 6)).toBe(0x3106);
  });
  it("choicesFor's address part starts at 1 below 3.03, at 0 otherwise", () => {
    const addr = (version?: Version) => {
      const c = choicesFor('destination', 'extra', { base: DESTINATION_BASE.I2C, function: 0, version });
      return c.kind === 'packed' ? c.parts[0] : null;
    };
    expect(addr(V300)).toMatchObject({ kind: 'range', min: 1, max: 127 });
    expect(addr(V303)).toMatchObject({ kind: 'range', min: 0, max: 127 });
    expect(addr()).toMatchObject({ kind: 'range', min: 0, max: 127 });
    const c = choicesFor('destination', 'extra', { base: DESTINATION_BASE.I2C, function: 0, version: V300 });
    expect(c.kind === 'packed' && c.parts[1]).toMatchObject({ min: 0 });
  });
});

describe('fitExtra: the extra as an edit starts from it (Decision 19, Appendix A line 1243)', () => {
  it('an extra in range is kept', () => {
    expect(fitExtra('destination', t(DESTINATION_BASE.MCON, 0, 10127), V303)).toBe(10127);
    expect(fitExtra('source', t(SOURCE_BASE.CTRL, 0, 3), V303)).toBe(3);
  });
  it('empty stays empty', () => {
    expect(fitExtra('source', t(SOURCE_BASE.CTRL, 0, E), V303)).toBe(E);
  });
  it('a list extra above its last value is clamped to it', () => {
    expect(fitExtra('source', t(SOURCE_BASE.CTRL, 0, 200), V303)).toBe(69);
    expect(fitExtra('source', t(SOURCE_BASE.MIDI, 0, 4000), V303)).toBe(365);
  });
  it('a range extra is clamped into its range', () => {
    expect(fitExtra('destination', t(DESTINATION_BASE.MCON, 0, 20000), V303)).toBe(10127);
    expect(fitExtra('source', t(SOURCE_BASE.NRPN, 0, 12000), V303)).toBe(9999);
  });
  it('packed parts are clamped at 127; operands are kept', () => {
    expect(fitExtra('destination', t(DESTINATION_BASE.I2C, 0, 0xff05), V303)).toBe(0x7f05);
    expect(fitExtra('destination', t(DESTINATION_BASE.I2C, 0, 0x0005), V300)).toBe(0x3105);
    expect(fitExtra('source', t(SOURCE_BASE.MCC, 0, 0x80ff), V303)).toBe(0x807f);
    expect(fitExtra('source', t(SOURCE_BASE.MCC, 0, 500), V303)).toBe(127);
    expect(fitExtra('source', t(SOURCE_BASE.CALC, 0, 0x6bff), V303)).toBe(0x6bff);
  });
  it('a function with no extra, or an unknown base, keeps the extra as read', () => {
    expect(fitExtra('source', t(99, 0, 1234), V303)).toBe(1234);
    expect(choicesFor('destination', 'extra', { base: DESTINATION_BASE.GLOB, function: 8 })).toEqual({ kind: 'none' }); // MREC
    expect(fitExtra('destination', t(DESTINATION_BASE.GLOB, 8, 7), V303)).toBe(7);
    expect(fitExtra('source', t(SOURCE_BASE.CV, 999, 7), V303)).toBe(7);
  });
  it('every list extra in the tables runs 0..n without gaps (so a clamp is unambiguous)', () => {
    for (const side of ['source', 'destination'] as Side[]) {
      const bases = choicesFor(side, 'base', {});
      if (bases.kind !== 'list') throw new Error('bases');
      for (const b of bases.entries) {
        const fns = choicesFor(side, 'function', { base: b.value });
        for (const f of fns.kind === 'list' ? fns.entries : []) {
          const x = choicesFor(side, 'extra', { base: b.value, function: f.value });
          if (x.kind === 'list') expect(x.entries.map((e) => e.value), b.label + ' ' + f.label).toEqual(x.entries.map((_, i) => i));
        }
      }
    }
  });
});

describe('base keys and the empty label (Decision 32)', () => {
  it('every key names the base the tables give that value', () => {
    for (const [side, keys] of [['source', SOURCE_BASE], ['destination', DESTINATION_BASE]] as const) {
      const list = choicesFor(side, 'base', {});
      if (list.kind !== 'list') throw new Error('bases');
      expect(list.entries.map((e) => [e.label, e.value])).toEqual(Object.entries(keys));
    }
  });
  it('MIDI learn is function 48, the empty label ----', () => {
    expect(MIDI_LEARN_FUNCTION).toBe(48);
    expect(EMPTY_LABEL).toBe('----');
    expect(describeTriplet('source', t(E, E, E), V303).base.label).toBe(EMPTY_LABEL);
  });
});
