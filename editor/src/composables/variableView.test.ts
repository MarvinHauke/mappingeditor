import { describe, it, expect } from 'vitest';
import { foldedSummary, formatValue, variableRows, variableValue, type VariableUse } from './variableView';

const use = (more: Partial<VariableUse>): VariableUse =>
  ({ isWritten: false, lastWriteValue: null, writtenByRows: [], readByRows: [], ...more });

describe('a variable\'s value', () => {
  it.each([['decimal', '100'], ['hex', '0x064'], ['binary', '0b000001100100'], ['boolean', 'true:1']] as const)(
    'in %s', (format, text) => { expect(formatValue(100, format)).toBe(text); },
  );
  it('is the start value while no row writes it', () => {
    expect(variableValue(use({}), 5, 'decimal')).toBe('5');
    expect(variableValue(undefined, 5, 'decimal')).toBe('5');
  });
  it('is what a row writes, when the rows tell it', () => {
    expect(variableValue(use({ isWritten: true, lastWriteValue: 7 }), 5, 'decimal')).toBe('7');
  });
  it('is unknown when only a run would tell', () => {
    expect(variableValue(use({ isWritten: true }), 5, 'hex')).toBe('?');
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
    expect(foldedSummary(['5', '0', '?'], 'decimal')).toEqual(['A 5', 'C ?']);
    expect(foldedSummary(['0x000', '0x001'], 'hex')).toEqual(['B 0x001']);
  });
});
