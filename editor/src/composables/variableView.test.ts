import { describe, it, expect } from 'vitest';
import { binaryHelp, foldedSummary, valueLine, variableNumber, variableRows, type VariableUse } from './variableView';

const use = (more: Partial<VariableUse>): VariableUse =>
  ({ isWritten: false, lastWriteValue: null, writtenByRows: [], readByRows: [], ...more });

describe('a variable\'s value', () => {
  it('is the start value while no row writes it', () => {
    expect(variableNumber(use({}), 5)).toBe(5);
    expect(variableNumber(undefined, 5)).toBe(5);
  });
  it('is what a row writes, when the rows tell it', () => {
    expect(variableNumber(use({ isWritten: true, lastWriteValue: 7 }), 5)).toBe(7);
  });
  it('is unknown when only a run would tell', () => {
    expect(variableNumber(use({ isWritten: true }), 5)).toBeNull();
  });
});

describe('the value line', () => {
  it('is T, decimal, hex and a bar, as the device draws it', () => {
    const line = valueLine(2747);
    expect(line).toMatchObject({ flag: 'T', decimal: '2747', hex: 'ABB' });
    expect(line.fill).toBeCloseTo(2747 / 4095);
  });
  it('is F with an empty bar at 0, hex padded to three digits', () => {
    expect(valueLine(0)).toEqual({ flag: 'F', decimal: '0', hex: '000', fill: 0 });
  });
  it('fills the bar at 4095 and never past it', () => {
    expect(valueLine(4095).fill).toBe(1);
    expect(valueLine(5000).fill).toBe(1);
  });
  it('is ? without a bar when only a run would tell', () => {
    expect(valueLine(null)).toEqual({ flag: '?', decimal: '?', hex: '', fill: 0 });
  });
  it('has its binary in the help line', () => {
    expect(binaryHelp(100)).toBe('binary 000001100100 · true');
    expect(binaryHelp(0)).toBe('binary 000000000000 · false');
    expect(binaryHelp(null)).toBe('');
  });
});

describe('writers and readers', () => {
  const rows = use({ writtenByRows: [1], readByRows: [2, 3, 4, 5] });
  it('lists the asked ones', () => {
    expect(variableRows(rows, 'writers', 6)).toEqual({ rows: [1], more: 0 });
    expect(variableRows(rows, 'readers', 6)).toEqual({ rows: [2, 3, 4, 5], more: 0 });
  });
  it('counts those that do not fit the line', () => {
    expect(variableRows(rows, 'readers', 2)).toEqual({ rows: [2, 3], more: 2 });
  });
});

describe('the folded line', () => {
  it('names the variables that are not 0', () => {
    expect(foldedSummary([5, 0, null])).toEqual(['A 5', 'C ?']);
  });
});
