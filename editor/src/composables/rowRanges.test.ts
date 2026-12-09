import { describe, expect, it } from 'vitest';
import { rowRuns } from './rowRanges';

const all = Array.from({ length: 70 }, (_, i) => i);

describe('rowRuns', () => {
  it('keeps a small set one badge per row', () => {
    expect(rowRuns([3, 1, 2])).toEqual([{ from: 1, to: 1 }, { from: 2, to: 2 }, { from: 3, to: 3 }]);
  });
  it('makes one run of a whole slot', () => {
    expect(rowRuns(all)).toEqual([{ from: 0, to: 69 }]);
  });
  it('keeps the gaps of a large set', () => {
    expect(rowRuns([...all.slice(0, 19), 20])).toEqual([{ from: 0, to: 18 }, { from: 20, to: 20 }]);
  });
  it('drops repeats', () => {
    expect(rowRuns([1, 1, 1])).toEqual([{ from: 1, to: 1 }]);
  });
});
