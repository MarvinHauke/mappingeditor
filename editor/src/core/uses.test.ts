import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readMap, writeMap, usesOf, packExtra, MappingDocument, SOURCE_BASE, DESTINATION_BASE } from './index';

// Who reads and who writes each variable and row (plan 0003, Decisions 10, 13)
const E = 0xffff;
const V = (n: number) => n; // variable A-P code
const R = (n: number) => 16 + n; // row code
type Words = [number, number, number, number, number, number];
const doc = (rows: Record<number, Words>) => {
  const bytes = writeMap(new MappingDocument());
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  for (const [n, words] of Object.entries(rows)) words.forEach((w, i) => view.setUint16(70 + Number(n) * 20 + i * 2, w, true));
  return readMap(bytes).document;
};
const own = (...rows: number[]) => Object.fromEntries(rows.map((n) => [n, [E, E, E, DESTINATION_BASE.CV, 0, E] as Words]));

describe('usesOf', () => {
  it('has 16 variables and 70 rows, nobody using anything in an empty mapping', () => {
    const u = usesOf(new MappingDocument());
    expect(u.variables).toHaveLength(16);
    expect(u.rows).toHaveLength(70);
    expect(u.variables.every((x) => x.reads.length === 0 && x.writes.length === 0)).toBe(true);
    expect(u.rows.every((x) => x.reads.length === 0 && x.writes.length === 0)).toBe(true);
  });
  it('a row in use writes its own result', () => {
    const u = usesOf(doc(own(3, 9)));
    expect(u.rows[3]).toEqual({ reads: [], writes: [3] });
    expect(u.rows[9].writes).toEqual([9]);
    expect(u.rows[4].writes).toEqual([]);
  });
  it('SETV writes its target; a row below can be written too', () => {
    const u = usesOf(doc({ 2: [E, E, E, DESTINATION_BASE.SETV, V(0), E], 5: [E, E, E, DESTINATION_BASE.SETV, R(7), E], 6: [E, E, E, DESTINATION_BASE.SETV, V(0), E] }));
    expect(u.variables[0]).toEqual({ reads: [], writes: [2, 6] });
    expect(u.rows[7].writes).toEqual([5]);
  });
  it('VAR with SRC reads; with a value it writes and reads', () => {
    const u = usesOf(doc({ 1: [SOURCE_BASE.VAR, V(1), 0, E, E, E], 2: [SOURCE_BASE.VAR, V(2), 0x801, E, E, E], 3: [SOURCE_BASE.VAR, V(3), E, E, E, E] }));
    expect(u.variables[1]).toEqual({ reads: [1], writes: [] });
    expect(u.variables[2]).toEqual({ reads: [2], writes: [2] });
    expect(u.variables[3]).toEqual({ reads: [3], writes: [] });
  });
  it('CALC and SKIP operands read', () => {
    const u = usesOf(doc({
      4: [SOURCE_BASE.CALC, 0, packExtra('operands', [10, R(2) + 10]), E, E, E],
      5: [E, E, E, DESTINATION_BASE.SKIP, 0, packExtra('operands', [11, 168])],
    }));
    expect(u.variables[0].reads).toEqual([4]);
    expect(u.rows[2].reads).toEqual([4]);
    expect(u.variables[1].reads).toEqual([5]);
  });
  it('"selected by variable or row" and the encoder step size read', () => {
    const u = usesOf(doc({
      1: [E, E, E, DESTINATION_BASE.TRCK, 9 + V(2), E],
      2: [E, E, E, DESTINATION_BASE.ENV, 8 + R(5), E],
      3: [SOURCE_BASE.EXT, 3, V(4), E, E, E],
    }));
    expect(u.variables[2].reads).toEqual([1]);
    expect(u.rows[5].reads).toEqual([2]);
    expect(u.variables[4].reads).toEqual([3]);
  });
  it('rows reading a row below them, and a VAR on its own row (30-03-26)', () => {
    const u = usesOf(doc({
      0x03: [SOURCE_BASE.VAR, R(0x30), 0, E, E, E],
      0x10: [SOURCE_BASE.VAR, R(0x30), 0, E, E, E],
      0x30: [SOURCE_BASE.VAR, R(0x30), 0xfff, E, E, E],
    }));
    expect(u.rows[0x30]).toEqual({ reads: [0x03, 0x10, 0x30], writes: [0x30] });
  });
  it('a real file gives sorted lists with no repeats', () => {
    const { document } = readMap(new Uint8Array(readFileSync(fileURLToPath(new URL('../../../examples/', import.meta.url)) + 'bounce/BOUNCE1.map')));
    const u = usesOf(document);
    for (const x of [...u.variables, ...u.rows]) {
      for (const l of [x.reads, x.writes]) expect(l).toEqual([...new Set(l)].sort((a, b) => a - b));
    }
    expect(u.rows.some((x) => x.writes.length > 0)).toBe(true);
  });
});
