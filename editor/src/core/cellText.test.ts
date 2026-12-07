import { describe, it, expect } from 'vitest';
import { cellText, describeTriplet, type Side, type FieldName, type Version } from './index';

const V303: Version = { majorVersion: 3, minorVersion: 3 };
const V202: Version = { majorVersion: 2, minorVersion: 2 };
const E = 0xffff;
const cell = (side: Side, field: FieldName, words: number[], version = V303) =>
  cellText(side, field, { base: words[0], function: words[1], extra: words[2] }, version);
const half = (side: Side, words: number[]) =>
  (['base', 'function', 'extra'] as const).map((f) => cell(side, f, words).text);

describe('cellText: the EDTEST rows as the device draws them (plan 0004 Decision 36)', () => {
  // the stored words of examples/device-tests/EDTEST.MAP, built in memory
  const NONE = [E, E, E];
  const rows: [string, number[], string[], number[], string[]][] = [
    ['00', [10, 0, 2747], ['CALC', 'ADD', 'VA|64'], [8, 1, 0], ['SETV', 'V  B', 'SRC']],
    ['01', [10, 22, 6665], ['CALC', 'IF >', '00|TH'], NONE, ['----', '----', '----']],
    ['02', [10, 37, 3072], ['CALC', 'INC', 'VC|=0'], NONE, ['----', '----', '----']],
    ['03', [11, 7, 6913], ['SKIP', '02<=', '01|=1'], NONE, ['----', '----', '----']],
    ['04', [6, 0, 38015], ['MCC', 'TC 1', '14|7F'], [8, 2, 2], ['SETV', 'V  C', 'INC^']],
    ['05', [6, 0, 21], ['MCC', 'TC 1', '# 21'], [8, 3, 0], ['SETV', 'V  D', 'SRC']],
    ['06', NONE, ['----', '----', '----'], [6, 0, 12545], ['I2C', 'A CV', '3101']],
    ['07', NONE, ['----', '----', '----'], [6, 8, 16645], ['I2C', 'AESC', '4105']],
    ['08', NONE, ['----', '----', '----'], [14, 0, 160], ['DUAL', 'NSA1', 'PSET']],
    ['09', NONE, ['----', '----', '----'], [5, 15, 428], ['MCON', 'TC16', 'N300']],
    ['0A', [7, 15, 1234], ['NRPN', 'TC16', '1234'], NONE, ['----', '----', '----']],
    ['0B', [0, 0, 0], ['CV', 'IN 1', 'VAL'], [18, 59, 10], ['CALC', 'CLMP', '=0|VA']],
    ['0C', [9, 27, 0], ['VAR', 'RW0B', 'SRC'], NONE, ['----', '----', '----']],
    ['0D', [5, 15, 42], ['MIDI', 'TC16', 'C-3N'], NONE, ['----', '----', '----']],
    ['0E', [5, 15, 1], ['MIDI', 'TC16', 'GATE'], NONE, ['----', '----', '----']],
  ];
  it.each(rows)('row %s', (_row, source, sourceText, destination, destinationText) => {
    expect(half('source', source)).toEqual(sourceText);
    expect(half('destination', destination)).toEqual(destinationText);
  });
});

describe('cellText: the values of an extra', () => {
  it('CALC operands: two values, parts 0 and 1, divider, the constant 100 inverted', () => {
    expect(cell('source', 'extra', [10, 0, 2747])).toEqual({
      text: 'VA|64', divider: true, known: true, empty: false,
      values: [{ text: 'VA', part: 0, inverted: false }, { text: '64', part: 1, inverted: true }],
    });
  });
  it('inverted from constant 9 to 168, not 8, TH, a variable or a row', () => {
    const inverted = (a: number, b: number) => cell('source', 'extra', [11, 0, (a << 8) | b]).values.map((v) => v.inverted);
    expect(inverted(96, 255)).toEqual([true, true]);
    expect(inverted(8, 9)).toEqual([false, false]);
    expect(inverted(25, 95)).toEqual([false, false]);
  });
  it('MIDI CC event: controller and value are parts 1 and 2, with a divider', () => {
    const c = cell('source', 'extra', [6, 0, 38015]);
    expect(c.divider).toBe(true);
    expect(c.values).toEqual([{ text: '14', part: 1, inverted: false }, { text: '7F', part: 2, inverted: false }]);
  });
  it('MIDI CC level: one value, the controller (part 1)', () => {
    const c = cell('source', 'extra', [6, 0, 21]);
    expect(c.divider).toBe(false);
    expect(c.values).toEqual([{ text: '# 21', part: 1, inverted: false }]);
  });
  it('I2C: two values, parts 0 and 1, no divider', () => {
    const c = cell('destination', 'extra', [6, 0, 12545]);
    expect(c.divider).toBe(false);
    expect(c.values).toEqual([{ text: '31', part: 0, inverted: false }, { text: '01', part: 1, inverted: false }]);
  });
  it('old-form I2C below 3.03 reads as address 31', () => {
    expect(cell('destination', 'extra', [6, 0, 5], V202).text).toBe('3105');
  });
  it('a field with one value has no part', () => {
    expect(cell('source', 'base', [10, 0, 0])).toEqual({
      text: 'CALC', divider: false, known: true, empty: false, values: [{ text: 'CALC', part: null, inverted: false }],
    });
  });
});

describe('cellText: empty and unknown', () => {
  it('an empty packed extra is one ---- cell', () => {
    for (const [side, words] of [['source', [10, 0, E]], ['source', [6, 0, E]], ['destination', [6, 0, E]]] as const) {
      expect(cell(side, 'extra', [...words])).toEqual({
        text: '----', divider: false, known: true, empty: true, values: [{ text: '----', part: null, inverted: false }],
      });
    }
  });
  it('unknown values keep their F?/E?/B? labels', () => {
    expect(cell('source', 'function', [0, 99, E])).toMatchObject({ text: 'F?99', known: false });
    expect(cell('source', 'base', [99, E, E])).toMatchObject({ text: 'B?99', known: false });
    expect(cell('source', 'extra', [99, 0, 9])).toMatchObject({ text: 'E?9', known: false });
  });
  it('a packed word the device cannot read is one unknown value', () => {
    const c = cell('destination', 'extra', [6, 0, 0x8080]);
    expect(c).toMatchObject({ text: 'E?32896', divider: false, known: false });
    expect(c.values).toEqual([{ text: 'E?32896', part: null, inverted: false }]);
  });
});

describe('NRPN source label: 4 characters, no # from 1000 (device photo)', () => {
  it('agrees in describeTriplet', () => {
    const label = (n: number) => describeTriplet('source', { base: 7, function: 0, extra: n }, V303).extra.label;
    expect([label(5), label(999), label(1000), label(9999)]).toEqual(['#  5', '#999', '1000', '9999']);
  });
});
