// What a SKIP half says (Appendix A SOURCE / DESTINATION base SKIP; guide §5.1: function (N-1)*6 + condition).
import { describe, it, expect } from 'vitest';
import { skipOf, skipHolds, operandOf, packExtra, SOURCE_BASE as S, DESTINATION_BASE as D, EMPTY_KEY as E, type Triplet } from './index';

const VAR_A = 10, ROW_1 = 27, TH = 9, C100 = 96 + 100 - 9;
const skip = (fn: number, a: number, b: number, base: number = S.SKIP): Triplet =>
  ({ base, function: fn, extra: packExtra('operands', [a, b]) });

describe('skipOf', () => {
  it('reads the rows, the condition and both operands', () => {
    expect(skipOf('source', skip(7, ROW_1, 1))).toEqual({ rows: 2, condition: '<=', a: operandOf(ROW_1), b: operandOf(1) });
    expect(skipOf('destination', skip(95, VAR_A, TH, D.SKIP))).toEqual({ rows: 16, condition: '<>', a: operandOf(VAR_A), b: operandOf(TH) });
  });
  it('has no operands while the extra is empty', () => {
    expect(skipOf('source', { base: S.SKIP, function: 0, extra: E })).toEqual({ rows: 1, condition: '<', a: null, b: null });
  });
  it('is null for anything but a SKIP with a known function', () => {
    expect(skipOf('source', skip(0, 1, 1, S.CALC))).toBeNull();
    // source base 11 is SKIP, destination base 11 is not
    expect(skipOf('destination', skip(0, 1, 1, S.SKIP))).toBeNull();
    expect(skipOf('source', skip(E, 1, 1))).toBeNull();
    expect(skipOf('source', skip(96, 1, 1))).toBeNull();
  });
});

describe('skipHolds', () => {
  const holds = (a: number, b: number) => [0, 1, 2, 3, 4, 5].map((c) => skipHolds('source', skip(c, a, b)));
  it('decides each condition on two constants', () => {
    expect(holds(1, 2)).toEqual([true, true, false, false, false, true]);
    expect(holds(2, 2)).toEqual([false, true, false, true, true, false]);
    expect(holds(C100, 8)).toEqual([false, false, true, true, false, true]);
  });
  it('is null when an operand is not a constant, or there is none', () => {
    for (const code of [VAR_A, ROW_1, TH]) {
      expect(skipHolds('source', skip(4, code, 1))).toBeNull();
      expect(skipHolds('destination', skip(4, 1, code, D.SKIP))).toBeNull();
    }
    expect(skipHolds('source', { base: S.SKIP, function: 4, extra: E })).toBeNull();
    expect(skipHolds('source', skip(0, 1, 2, S.CALC))).toBeNull();
  });
});
