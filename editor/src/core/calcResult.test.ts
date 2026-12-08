// What a CALC gives from the variables' start values (plan 0004 step 8, Decisions 24, 57; guide §4.2).
import { describe, it, expect } from 'vitest';
import { calcResult, packExtra, MappingDocument, SOURCE_BASE as S, DESTINATION_BASE as D, EMPTY_KEY as E } from './index';

const VA = 10, VB = 11, TH = 9, ROW = 26;
const k = (n: number) => (n <= 8 ? n : 96 + n - 9);
const doc = new MappingDocument();
doc.variables[0].value = 4000;
doc.variables[1].value = 100;
const run = (fn: number, a: number, b: number) => calcResult('source', { base: S.CALC, function: fn, extra: packExtra('operands', [a, b]) }, doc);

describe('calcResult', () => {
  it.each([
    ['ADD clamps', 0, VA, VB, 4095], ['ADD! wraps', 1, VA, VB, 4], ['SUB clamps', 2, VB, VA, 0], ['SUB! wraps', 3, VB, VA, 196],
    ['MUL', 4, k(12), k(12), 144], ['MUL! wraps', 5, VB, k(100), 1808], ['MUL. truncates', 6, k(5), 3, 1], ['MUL:', 7, VA, k(100), 3136],
    ['DIV', 8, VB, 3, 33], ['DIV by 0', 8, VB, 0, 0], ['DIV.', 9, k(5), 3, 16], ['DIV: wraps', 10, VA, 1, 3136], ['MOD', 11, VB, 7, 2],
    ['BAND', 12, 6, 3, 2], ['B OR', 13, 6, 3, 7], ['BXOR', 14, 6, 3, 5], ['LSFT', 15, VA, 1, 3904], ['LSFT far', 15, 1, k(40), 0],
    ['RSFT', 16, VB, 2, 25], ['LAND', 17, VB, 0, 0], ['L OR', 18, VB, 0, 1], ['LXOR', 19, 1, 1, 0],
    ['IF <', 20, VB, VA, 1], ['IF<=', 21, 3, 3, 1], ['IF >', 22, 3, 3, 0], ['IF>=', 23, 3, 4, 0], ['IF =', 24, 3, 3, 1], ['IF<>', 25, 3, 3, 0],
    ['DINV', 33, 0, 0, 1], ['INV', 34, 0, 0, 4095], ['SHTR', 35, 1, 8, 128], ['SHTL', 36, k(128), 8, 1], ['SHTR width 0', 35, 1, 0, 0],
    ['INC', 37, VB, 0, 101], ['DEC', 38, 0, 0, 0], ['MIN', 39, VA, VB, 100], ['MAX', 40, VA, VB, 4000], ['AVRG', 41, 5, 4, 4],
    ['NT2P', 43, k(60), 0, 2047], ['DIFF', 56, VB, VA, 3900],
  ])('%s', (_name, fn, a, b, expected) => {
    expect(run(fn, a, b)).toBe(expected + ' with start values');
  });
  it('a pitch to note names the note', () => {
    expect(run(42, VA, 0)).toBe('117 (A-9) with start values');
  });
  it('null when it cannot be known without running', () => {
    expect(run(0, TH, 1)).toBeNull();
    expect(run(0, ROW, 1)).toBeNull();
    expect(run(44, 1, 2)).toBeNull(); // random
    expect(run(52, 1, 2)).toBeNull(); // slew: holds a value
    expect(run(35, VB, 2)).toBeNull(); // bits outside the rotated field
    expect(calcResult('source', { base: S.CALC, function: 0, extra: E }, doc)).toBeNull();
    expect(calcResult('source', { base: S.SKIP, function: 0, extra: 0 }, doc)).toBeNull();
    const big = new MappingDocument();
    big.variables[0].value = 5000;
    expect(calcResult('source', { base: S.CALC, function: 0, extra: packExtra('operands', [VA, 1]) }, big)).toBeNull();
  });
  it('the destination CALC computes the same', () => {
    expect(calcResult('destination', { base: D.CALC, function: 0, extra: packExtra('operands', [VB, 1]) }, doc)).toBe('101 with start values');
  });
});
