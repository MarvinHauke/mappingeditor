import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readMap, referencesOf, moveRowReferences, choicesFor, operandOf, type Side, type Triplet, type Reference } from './index';

// Where a row refers to another row, and moving rows (plan 0002, Decision 32, step 5b)
const EXAMPLES = fileURLToPath(new URL('../../../examples/', import.meta.url));
const EMPTY = 0xffff;
// Rows 03 and 05 swap places; row 0A moves to 0B
const moved = new Map([[3, 5], [5, 3], [10, 11]]);
const move = (side: Side, base: number, fn: number, extra = EMPTY) => moveRowReferences(side, { base, function: fn, extra }, moved);
const t = (base: number, fn: number, extra = EMPTY): Triplet => ({ base, function: fn, extra });
const ops = (a: number, b: number) => (a << 8) | b;

describe('referencesOf at the front door', () => {
  it('reads the rows and variables a row refers to', () => {
    const { document } = readMap(new Uint8Array(readFileSync(EXAMPLES + 'bounce/BOUNCE1.map')));
    const all = document.rows.map((r) => referencesOf(r));
    expect(all.some((r) => r.rows.length > 0 || r.variables.length > 0)).toBe(true);
  });
});

// The hand-written reference fields agree with the tables (Decision 11): every value the tables mark
// with a reference is read as exactly that one, every other value as none; operands as operandOf says.
describe('referencesOf agrees with the generated tables and operandOf', () => {
  const words = (x: Triplet) => ({ type: { key: x.base }, function: { key: x.function }, extra: { keyOrValue: x.extra } });
  const none = words(t(EMPTY, EMPTY));
  const read = (side: Side, x: Triplet) =>
    referencesOf(side === 'source' ? { source: words(x), destination: none } : { source: none, destination: words(x) });
  const expected = (...refs: (Reference | undefined)[]) => ({
    variables: refs.filter((r) => r?.kind === 'variable').map((r) => r!.index),
    rows: refs.filter((r) => r?.kind === 'row').map((r) => r!.index),
  });
  const entriesOf = (c: ReturnType<typeof choicesFor>) => (c.kind === 'list' || c.kind === 'range' ? c.entries : []);
  let checked = 0;
  for (const side of ['source', 'destination'] as const) {
    for (const base of entriesOf(choicesFor(side, 'base', {}))) {
      it(side + ' ' + base.label + ': functions and extras', () => {
        for (const fn of entriesOf(choicesFor(side, 'function', { base: base.value }))) {
          expect(read(side, t(base.value, fn.value)), base.label + ' ' + fn.label).toEqual(expected(fn.reference));
          const extras = choicesFor(side, 'extra', { base: base.value, function: fn.value });
          for (const x of entriesOf(extras)) {
            expect(read(side, t(base.value, fn.value, x.value)), base.label + ' ' + fn.label + ' ' + x.label)
              .toEqual(expected(fn.reference, x.reference));
            checked++;
          }
          if (extras.kind === 'packed' && extras.packing === 'operands') {
            for (let code = 0; code <= 255; code++) {
              expect(read(side, t(base.value, fn.value, (code << 8) | 0)), base.label + ' operand A ' + code).toEqual(expected(operandOf(code).reference));
              expect(read(side, t(base.value, fn.value, (1 << 8) | code)), base.label + ' operand B ' + code).toEqual(expected(operandOf(code).reference));
            }
          }
        }
      });
    }
  }
  it('walked the marked extras', () => expect(checked).toBeGreaterThan(0));
});

describe('moveRowReferences: function fields selected by row', () => {
  it('SETV row 03 -> 05; a variable stays', () => {
    expect(move('destination', 8, 16 + 3)).toEqual(t(8, 16 + 5));
    expect(move('destination', 8, 2)).toEqual(t(8, 2));
  });
  it('VAR source row 05 -> 03, extra untouched', () => {
    expect(move('source', 9, 16 + 5, 0x123)).toEqual(t(9, 16 + 3, 0x123));
  });
  it('TRCK (first 9), AUTM and ENV (first 8) selected by row', () => {
    expect(move('destination', 2, 9 + 16 + 3, 7)).toEqual(t(2, 9 + 16 + 5, 7));
    expect(move('destination', 3, 8 + 16 + 10)).toEqual(t(3, 8 + 16 + 11));
    expect(move('destination', 4, 8 + 16 + 5)).toEqual(t(4, 8 + 16 + 3));
    // a plain track / envelope number is no reference
    expect(move('destination', 2, 3)).toEqual(t(2, 3));
    expect(move('destination', 4, 5)).toEqual(t(4, 5));
  });
});

describe('moveRowReferences: extras', () => {
  it('EXT encoder step size from a row (functions 3, 4); other EXT functions untouched', () => {
    expect(move('source', 13, 3, 16 + 3)).toEqual(t(13, 3, 16 + 5));
    expect(move('source', 13, 4, 16 + 10)).toEqual(t(13, 4, 16 + 11));
    expect(move('source', 13, 5, 16 + 3)).toEqual(t(13, 5, 16 + 3));
  });
  it('CALC / SKIP source operands: one half, the other untouched', () => {
    expect(move('source', 10, 0, ops(26 + 3, 4))).toEqual(t(10, 0, ops(26 + 5, 4)));
    expect(move('source', 11, 0, ops(10, 26 + 5))).toEqual(t(11, 0, ops(10, 26 + 3)));
  });
  it('SKIP and CALC 18 destination operands: both halves', () => {
    expect(move('destination', 15, 0, ops(26 + 3, 26 + 10))).toEqual(t(15, 0, ops(26 + 5, 26 + 11)));
    expect(move('destination', 18, 0, ops(26 + 5, 26 + 3))).toEqual(t(18, 0, ops(26 + 3, 26 + 5)));
  });
  it('keeps an empty word, an FF half, constants, threshold, variables and inverted constants', () => {
    expect(move('source', 10, 0, EMPTY)).toEqual(t(10, 0, EMPTY));
    expect(move('source', 10, 0, ops(26 + 3, 0xff))).toEqual(t(10, 0, ops(26 + 5, 0xff)));
    for (const code of [0, 8, 9, 10, 25, 96, 254]) {
      expect(move('destination', 15, 0, ops(code, code))).toEqual(t(15, 0, ops(code, code)));
    }
  });
});

describe('moveRowReferences: everything else unchanged', () => {
  it('a row not in the map stays', () => {
    expect(move('destination', 8, 16 + 4)).toEqual(t(8, 16 + 4));
    expect(move('source', 10, 0, ops(26 + 69, 26))).toEqual(t(10, 0, ops(26 + 69, 26)));
  });
  it('bases without row references are not touched, nor the other side', () => {
    expect(move('source', 0, 16 + 3, ops(26 + 3, 26 + 3))).toEqual(t(0, 16 + 3, ops(26 + 3, 26 + 3)));
    // SETV is a destination base; base 8 on the source side is I2C
    expect(move('source', 8, 16 + 3)).toEqual(t(8, 16 + 3));
    // CALC 18 only exists as a destination; SKIP source is 11, SKIP destination 15
    expect(move('source', 18, 0, ops(29, 29))).toEqual(t(18, 0, ops(29, 29)));
    expect(move('destination', 10, 0, ops(29, 29))).toEqual(t(10, 0, ops(29, 29)));
    expect(move('destination', EMPTY, EMPTY)).toEqual(t(EMPTY, EMPTY));
  });
  it('returns a new triplet and leaves its input as it was', () => {
    const input = t(8, 16 + 3);
    const out = moveRowReferences('destination', input, moved);
    expect(out).not.toBe(input);
    expect(input).toEqual(t(8, 16 + 3));
  });
  it('throws naming the value for a target that is no row', () => {
    expect(() => moveRowReferences('destination', t(8, 19), new Map([[3, 70]]))).toThrow(/70/);
    expect(() => moveRowReferences('destination', t(8, 19), new Map([[3, -1]]))).toThrow(/-1/);
  });
});
