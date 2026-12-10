import { describe, it, expect } from 'vitest';
import { problemKey, problemLines, problemCounts, pruneSeen, toggleSeen, loadSeen, saveSeen } from './problemSeen';

const p = (rowIndex: number, message = 'm', type = 'skip-always-true') =>
  ({ id: `id${rowIndex}${message}`, key: `${type}|${rowIndex}|${message}`, rowIndex, message });

describe('seen marks', () => {
  it('belong to a problem by its key, not its id or its text', () => {
    const reworded = { ...p(3, 'x'), id: 'other', message: 'Row 1E is unreachable' };
    expect(problemKey(reworded)).toBe(problemKey(p(3, 'x')));
  });
  it('move seen problems to the bottom, each part in order', () => {
    const seen = new Set([problemKey(p(1)), problemKey(p(3))]);
    expect(problemLines([p(1), p(2), p(3), p(4)], seen).map((l) => [l.problem.rowIndex, l.seen])).toEqual([[2, false], [4, false], [1, true], [3, true]]);
  });
  it('count the unseen and the seen', () => {
    expect(problemCounts([p(1), p(2), p(3)], new Set([problemKey(p(2))]))).toEqual({ unseen: 2, seen: 1 });
  });
  it('toggle a mark on and off', () => {
    const on = toggleSeen(new Set(), p(1));
    expect(on.has(problemKey(p(1)))).toBe(true);
    expect(toggleSeen(on, p(1)).size).toBe(0);
  });
  it('drop the marks of problems that are gone', () => {
    const seen = new Set([problemKey(p(1)), problemKey(p(2))]);
    expect(Array.from(pruneSeen(seen, [p(2), p(5)]))).toEqual([problemKey(p(2))]);
  });
  it('keep all marks on an empty list only when asked (a slot not analysed yet)', () => {
    expect(pruneSeen(new Set(['a']), [], true).size).toBe(1);
    expect(pruneSeen(new Set(['a']), []).size).toBe(0);
  });
  it('are stored per slot, and a broken store reads as none', () => {
    const data: Record<string, string> = {};
    const storage = { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => { data[k] = v; } };
    saveSeen(storage, 'A', new Set(['x']));
    expect(Array.from(loadSeen(storage, 'A'))).toEqual(['x']);
    expect(loadSeen(storage, 'B').size).toBe(0);
    data['problems-seen-B'] = '{not json';
    expect(loadSeen(storage, 'B').size).toBe(0);
  });
});
