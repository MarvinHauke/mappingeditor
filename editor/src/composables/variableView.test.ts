import { describe, it, expect } from 'vitest';
import { binaryHelp, foldedSummary, deviceLine, usesLine, usedRows, variableLine, variableFinding, type VariableUse } from './variableView';

const use = (more: Partial<VariableUse>): VariableUse =>
  ({ isWritten: false, lastWriteValue: null, writtenByRows: [], readByRows: [], ...more });

describe('the Values line', () => {
  it('is the start value, bright, while no row writes it', () => {
    const { line, dim } = variableLine(use({}), 5);
    expect(line).toMatchObject({ flag: 'T', decimal: '5', hex: '005' });
    expect(dim).toBe(false);
  });
  it('is the start value, dim, with ~ for a flag when a row writes it', () => {
    const { line, dim } = variableLine(use({ isWritten: true, lastWriteValue: 7 }), 0);
    expect(line).toMatchObject({ flag: '~', decimal: '0', hex: '000', fill: 0 });
    expect(dim).toBe(true);
  });
});

describe('the value line', () => {
  it('is T, decimal, hex and a bar, as the device draws it', () => {
    const line = deviceLine(2747);
    expect(line).toMatchObject({ flag: 'T', decimal: '2747', hex: 'ABB' });
    expect(line.fill).toBeCloseTo(2747 / 4095);
  });
  it('is F with an empty bar at 0, hex padded to three digits', () => {
    expect(deviceLine(0)).toEqual({ flag: 'F', decimal: '0', hex: '000', fill: 0 });
  });
  it('fills the bar at 4095 and never past it', () => {
    expect(deviceLine(4095).fill).toBe(1);
    expect(deviceLine(5000).fill).toBe(1);
  });
  it('is ? without a bar when only a run would tell', () => {
    expect(deviceLine(null)).toEqual({ decimal: '?', fill: null });
  });
  it('has its binary in the help line', () => {
    expect(binaryHelp(100)).toBe('binary 000001100100 · true');
    expect(binaryHelp(0)).toBe('binary 000000000000 · false');
    expect(binaryHelp(null)).toBe('');
  });
});

describe('the Uses line', () => {
  const rows = use({ writtenByRows: [1], readByRows: [2, 3, 4, 5] });
  it('lists writes and reads', () => {
    expect(usesLine(rows, 6)).toEqual({ writes: { rows: [1], more: 0 }, reads: { rows: [2, 3, 4, 5], more: 0 } });
  });
  it('counts those that do not fit the line', () => {
    expect(usesLine(rows, 2).reads).toEqual({ rows: [2, 3], more: 2 });
  });
  it('has no rows for an unused variable', () => {
    expect(usesLine(undefined, 2)).toEqual({ writes: { rows: [], more: 0 }, reads: { rows: [], more: 0 } });
  });
});

describe('the finding', () => {
  it('is read but never written', () => {
    expect(variableFinding(use({ readByRows: [2] }))).toMatch(/^read but never written/);
  });
  it('is written but never read', () => {
    expect(variableFinding(use({ writtenByRows: [2] }))).toBe('set but never read by a row');
  });
  it('is none when both, or neither', () => {
    expect(variableFinding(use({ writtenByRows: [1], readByRows: [2] }))).toBeNull();
    expect(variableFinding(undefined)).toBeNull();
  });
});

describe('the rows a variable lights', () => {
  it('are the writers and readers, once each, in order', () => {
    expect(usedRows(use({ writtenByRows: [5, 1], readByRows: [5, 2] }))).toEqual([1, 2, 5]);
    expect(usedRows(undefined)).toEqual([]);
  });
});

describe('the folded line', () => {
  it('names the variables that are not 0', () => {
    expect(foldedSummary([5, 0, null])).toEqual(['A 5', 'C ?']);
  });
});
