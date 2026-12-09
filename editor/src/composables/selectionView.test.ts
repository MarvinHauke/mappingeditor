import { describe, it, expect } from 'vitest';
import { EMPTY_KEY, SOURCE_BASE } from '@/core';
import { FIT_STEPS, clearLabel, fieldLines, fitAt, markScope, shownBy, valueLine } from './selectionView';

const mark = { firstRow: 2, lastRow: 4, firstColumn: 0, lastColumn: 2 };
const version = { majorVersion: 3, minorVersion: 3 };

describe('which row the panel shows', () => {
  it('the mark before the selected row before the cursor', () => {
    expect(shownBy(mark, 7, 9)).toEqual({ kind: 'mark', rows: [2, 3, 4] });
    expect(shownBy(null, 7, 9)).toEqual({ kind: 'selected', rows: [7] });
    expect(shownBy(null, null, 9)).toEqual({ kind: 'cursor', rows: [9] });
    expect(shownBy(null, 0, 9)).toEqual({ kind: 'selected', rows: [0] });
  });
});

describe('what gives way for height', () => {
  it('is the spacing, then Warnings, Values and Comment', () => {
    const given = (step: number) => Object.entries(fitAt(step)).filter(([, on]) => on).map(([name]) => name);
    expect(given(0)).toEqual([]);
    expect(given(1)).toEqual(['compact']);
    expect(given(3)).toEqual(['compact', 'warnings', 'values']);
    expect(given(FIT_STEPS)).toEqual(['compact', 'warnings', 'values', 'comment']);
  });
});

describe('the marked rows', () => {
  it('are named with the mark\'s size', () => {
    expect(markScope(mark, String, '3 whole rows')).toBe('rows 2–4 (3 whole rows)');
    expect(markScope({ ...mark, lastRow: 2 }, String, '1 whole row')).toBe('row 2 (1 whole row)');
  });
});

describe('the fields of a half', () => {
  it('are base, function and extra with the table\'s text and a long name', () => {
    const lines = fieldLines('source', { base: SOURCE_BASE.CV, function: 0, extra: EMPTY_KEY }, version, 0);
    expect(lines.map((l) => l.field)).toEqual(['base', 'function', 'extra']);
    expect(lines[0].short).toBe('CV');
    expect(lines[0].long).not.toBe('—');
    expect(lines[2]).toMatchObject({ short: '----', long: '—' });
  });
});

describe('a half\'s value', () => {
  it('is drawn like a variable: flag, decimal, hex, bar; binary in the help', () => {
    const line = valueLine({ kind: 'value', value: 100 }, null, false);
    expect(line).toMatchObject({ flag: 'T', text: '100', hex: '064', help: 'binary 000001100100 · true' });
    expect(line?.fill).toBeCloseTo(100 / 4095);
    expect(valueLine({ kind: 'value', value: 0 }, null, false)).toMatchObject({ flag: 'F', text: '0', hex: '000', fill: 0 });
  });
  it('is a SKIP\'s answer, without flag or bar', () => {
    expect(valueLine(null, '?', false)).toMatchObject({ text: '?', fill: null });
    expect(valueLine(null, 'TRUE', false)).toEqual({ text: 'TRUE', fill: null, help: 'SKIP: whether its condition holds' });
  });
  it('is a CALC\'s result with start values, drawn as a number, the words in the help', () => {
    expect(valueLine(null, null, false, '104 with start values')).toMatchObject({ flag: 'T', text: '104', hex: '068', help: expect.stringContaining('104 with start values') });
  });
  it('is nothing, a live value, where only a run would tell', () => {
    expect(valueLine(null, null, false)).toBeNull();
    expect(valueLine({ kind: 'value', value: EMPTY_KEY }, null, false)).toBeNull();
  });
  it('shows nothing for an empty half', () => {
    expect(valueLine({ kind: 'value', value: 3 }, null, true)).toBeNull();
  });
  it('says why a value is unknown, without a bar', () => {
    expect(valueLine({ kind: 'unknown', label: '?', title: 'only while running' }, null, false)).toEqual({ text: '?', fill: null, help: 'only while running' });
  });
});

describe('the Clear button', () => {
  const name = (row: number): string => row.toString(16).toUpperCase().padStart(2, '0');
  it('names what it clears', () => {
    expect(clearLabel(null, false, [4], name)).toBe('Clear row 04');
    expect(clearLabel(null, false, [4, 5, 6, 7], name)).toBe('Clear rows 04–07');
    expect(clearLabel({ firstRow: 4, lastRow: 7, firstColumn: 0, lastColumn: 5 }, false, [4, 5, 6, 7], name)).toBe('Clear rows 04–07');
    expect(clearLabel({ firstRow: 4, lastRow: 7, firstColumn: 1, lastColumn: 2 }, true, [4, 5, 6, 7], name)).toBe('Clear fields');
  });
});
