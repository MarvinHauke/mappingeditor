import { describe, expect, it } from 'vitest';
import { createNrpnAssembler } from './nrpnAssembler';

const run = (steps: [number, number, number, number][]) => {
  const a = createNrpnAssembler();
  return steps.map(([ch, cc, v, t]) => a.feed(ch, cc, v, t));
};

describe('nrpnAssembler', () => {
  it('CC 6 alone is a plain CC', () => {
    expect(run([[0, 6, 10, 1000]])).toEqual([{ kind: 'pass' }]);
  });
  it('CC 38 alone is a plain CC', () => {
    expect(run([[0, 38, 10, 1000]])).toEqual([{ kind: 'pass' }]);
  });
  it('CC 98 alone is a plain CC', () => {
    expect(run([[0, 98, 10, 1000]])).toEqual([{ kind: 'pass' }]);
  });
  it('other CCs pass', () => {
    expect(run([[0, 7, 10, 1000]])).toEqual([{ kind: 'pass' }]);
  });
  it('NRPN: number held, 7-bit on CC 6, 14-bit on CC 38', () => {
    expect(run([[0, 99, 1, 1000], [0, 98, 5, 1001], [0, 6, 16, 1002], [0, 38, 5, 1003]])).toEqual([
      { kind: 'hold' }, { kind: 'hold' },
      { kind: 'nrpn', nrpn: 133, value: 16 },
      { kind: 'nrpn', nrpn: 133, value: (16 << 7) | 5 },
    ]);
  });
  it('a second CC 6 after the first stays in the NRPN', () => {
    const r = run([[0, 99, 0, 0], [0, 98, 3, 1], [0, 6, 1, 2], [0, 6, 2, 50]]);
    expect(r[3]).toEqual({ kind: 'nrpn', nrpn: 3, value: 2 });
  });
  it('the number expires after 100 ms', () => {
    const r = run([[0, 99, 0, 0], [0, 98, 3, 1], [0, 6, 1, 500]]);
    expect(r[2]).toEqual({ kind: 'pass' });
  });
  it('RPN (101/100 + 6) shows CC 6 as a CC', () => {
    expect(run([[0, 101, 0, 0], [0, 100, 0, 1], [0, 6, 12, 2]])[2]).toEqual({ kind: 'pass' });
  });
  it('NRPN then RPN: the RPN\'s CC 6 is a CC', () => {
    const r = run([[0, 99, 0, 0], [0, 98, 3, 1], [0, 6, 1, 2], [0, 101, 0, 3], [0, 100, 0, 4], [0, 6, 5, 5]]);
    expect(r[3]).toEqual({ kind: 'pass' });
    expect(r[5]).toEqual({ kind: 'pass' });
  });
  it('CC 38 right after the number, without CC 6, is a CC', () => {
    expect(run([[0, 99, 0, 0], [0, 98, 3, 1], [0, 38, 1, 2]])[2]).toEqual({ kind: 'pass' });
  });
  it('two channels interleaved stay apart', () => {
    const r = run([[0, 99, 0, 0], [1, 99, 1, 1], [0, 98, 2, 2], [1, 98, 3, 3], [0, 6, 9, 4], [1, 6, 8, 5], [0, 38, 1, 6]]);
    expect(r[4]).toEqual({ kind: 'nrpn', nrpn: 2, value: 9 });
    expect(r[5]).toEqual({ kind: 'nrpn', nrpn: 131, value: 8 });
    expect(r[6]).toEqual({ kind: 'nrpn', nrpn: 2, value: (9 << 7) | 1 });
  });
});
