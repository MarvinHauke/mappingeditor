import { describe, it, expect } from 'vitest';
import { EMPTY_KEY, SOURCE_BASE } from '@/core';
import { FIT_STEPS, fieldLines, fitAt, markScope, shownBy, valueLine } from './selectionView';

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
  it('is Warnings, then Values, then Comment, then the spacing', () => {
    const given = (step: number) => Object.entries(fitAt(step)).filter(([, on]) => on).map(([name]) => name);
    expect(given(0)).toEqual([]);
    expect(given(1)).toEqual(['warnings']);
    expect(given(3)).toEqual(['warnings', 'values', 'comment']);
    expect(given(FIT_STEPS)).toEqual(['warnings', 'values', 'comment', 'compact']);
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
  it('shows a known value as decimal, hex, bits and truth', () => {
    expect(valueLine({ kind: 'value', value: 100 }, null, false)).toEqual({ text: '100 · 0x064 · 0b000001100100 · TRUE', percent: 2 });
    expect(valueLine({ kind: 'value', value: 0 }, null, false).text).toMatch(/FALSE$/);
  });
  it('is a SKIP\'s answer', () => {
    expect(valueLine(null, '?', false).text).toBe('?');
    expect(valueLine(null, 'TRUE', false).text).toBe('TRUE');
  });
  it('is a CALC\'s result with start values', () => {
    expect(valueLine(null, null, false, '104 with start values')).toMatchObject({ text: '104 with start values', percent: 3 });
  });
  it('is nothing, a live value, where only a run would tell', () => {
    expect(valueLine(null, null, false)).toMatchObject({ text: '—', help: expect.stringContaining('a live value') });
    expect(valueLine({ kind: 'value', value: EMPTY_KEY }, null, false).text).toBe('—');
  });
  it('shows nothing for an empty half', () => {
    expect(valueLine({ kind: 'value', value: 3 }, null, true)).toEqual({ text: '—', percent: 0 });
  });
  it('says why a value is unknown', () => {
    expect(valueLine({ kind: 'unknown', label: '?', title: 'only while running' }, null, false)).toEqual({ text: '?', percent: 0, help: 'only while running' });
  });
});
