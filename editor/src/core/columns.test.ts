// A mark's columns 0-5 and the field each one is (plan 0012), and the other shared names the app takes from the core.
import { describe, it, expect } from 'vitest';
import { columnOf, fieldOfColumn, tripletOf, hexRow, Row } from './index';

describe('columns', () => {
  const FIELDS = [
    ['source', 'base'], ['source', 'function'], ['source', 'extra'],
    ['destination', 'base'], ['destination', 'function'], ['destination', 'extra'],
  ] as const;
  it('number the six fields of a row left to right, and back', () => {
    FIELDS.forEach(([side, field], column) => {
      expect(columnOf(side, field)).toBe(column);
      expect(fieldOfColumn(column)).toEqual({ side, field });
    });
  });
  it('refuses a number that is no column, naming it', () => {
    for (const column of [-1, 6, 1.5]) expect(() => fieldOfColumn(column)).toThrow(`${column} is not a column`);
  });
});

describe('tripletOf and hexRow', () => {
  it('reads the three words of a half', () => {
    expect(tripletOf(new Row(0).source)).toEqual({ base: 0xffff, function: 0xffff, extra: 0xffff });
    expect(tripletOf({ type: { key: 1 }, function: { key: 2 }, extra: { keyOrValue: 3 } })).toEqual({ base: 1, function: 2, extra: 3 });
  });
  it('names a row as the NerdSEQ does', () => {
    expect([0, 12, 69].map(hexRow)).toEqual(['00', '0C', '45']);
  });
});
