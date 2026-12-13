// The help line in an open field picker (plan 0004 step 8, Decisions 22, 57): what the list can't say.
import { describe, it, expect } from 'vitest';
import { readMap, writeMap, MappingDocument, pickHelp, operandHelp, packExtra, SOURCE_BASE as S, DESTINATION_BASE as D, EMPTY_KEY as E } from './index';

const V = { majorVersion: 3, minorVersion: 3 };
const t = (base: number, fn = E, extra = E) => ({ base, function: fn, extra });
/** Row 00 reads variable A, row 01 writes it. */
function mapping() {
  const bytes = writeMap(new MappingDocument());
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  const set = (row: number, words: number[]) => words.forEach((w, i) => view.setUint16(70 + row * 20 + i * 2, w, true));
  set(0, [S.CALC, 0, packExtra('operands', [10, 4]), E, E, E]);
  set(1, [E, E, E, D.SETV, 0, 0]);
  return readMap(bytes).document;
}

describe('pickHelp', () => {
  const doc = mapping();
  it('the label and long name, then the effect text and a destination its scaling', () => {
    expect(pickHelp('source', 'function', t(S.CALC, 26), V, doc)).toBe('LFLP Flipflop · logical flipflop 1st set, 2nd reset');
    expect(pickHelp('destination', 'extra', t(D.TRCK, 0, 3), V, doc)).toBe('TPS Transpose · 0–FFF → −60…+60 semitones, centre at 800');
  });
  it('says after the name when XOR has no description (Decision 59)', () => {
    expect(pickHelp('source', 'base', t(S.CALC), V, doc)).toBe('CALC Calculate from two operands · no description from XOR');
    expect(pickHelp('source', 'function', t(S.CALC, 7), V, doc)).toBe('MUL: Multiply 0.1 with overflow · no description from XOR');
  });
  it('an unknown value carries its name, an empty entry only says there is no description', () => {
    expect(pickHelp('source', 'function', t(S.CALC, 999), V, doc)).toBe('F?999 Unknown function 999 · no description from XOR');
    expect(pickHelp('source', 'base', t(E), V, doc)).toBe('no description from XOR');
  });
  it('a variable or row entry says who uses it', () => {
    expect(pickHelp('destination', 'function', t(D.SETV, 0), V, doc)).toBe('read by row 00 · written by row 01');
  });
});

describe('operandHelp', () => {
  const doc = mapping();
  it('a variable: its readers and writers, rows as the app formats them', () => {
    expect(operandHelp(10, doc)).toBe('read by row 00 · written by row 01');
    expect(operandHelp(11, doc)).toBe('read by no row · written by no row');
    expect(operandHelp(10, doc, (n) => '#' + n)).toBe('read by row #0 · written by row #1');
  });
  it('a row: what it does', () => {
    expect(operandHelp(26, doc)).toBe('Add VarA + 4');
    expect(operandHelp(27, doc)).toBe('Set VarA');
    expect(operandHelp(28, doc)).toBe('the row is empty');
  });
  it('a constant in both forms, and the threshold', () => {
    expect(operandHelp(96 + 100 - 9, doc)).toBe('constant 100 (64)');
    expect(operandHelp(4, doc)).toBe('constant 4 (04)');
    expect(operandHelp(9, doc)).toMatch(/Nerd Menu/);
  });
});
