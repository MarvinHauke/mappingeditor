import { describe, it, expect } from 'vitest';
import { EMPTY_KEY, SOURCE_BASE } from '@/core';
import { fieldLines, isPacked, markScope, shownBy, valueLine } from './selectionView';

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

describe('the marked rows', () => {
  it('are named with the mark\'s size', () => {
    expect(markScope(mark, String, '3 whole rows')).toBe('rows 2–4 (3 whole rows)');
    expect(markScope({ ...mark, lastRow: 2 }, String, '1 whole row')).toBe('row 2 (1 whole row)');
  });
});

describe('a packed extra', () => {
  it('is told from a plain one', () => {
    expect(isPacked('source', { base: SOURCE_BASE.CALC, function: 0, extra: 0 }, version)).toBe(true);
    expect(isPacked('source', { base: SOURCE_BASE.CV, function: 0, extra: EMPTY_KEY }, version)).toBe(false);
  });
  it('shows no value, a SKIP its answer', () => {
    expect(valueLine({ kind: 'value', value: 38015 }, null, false, true)).toMatchObject({ text: '—', percent: 0 });
    expect(valueLine({ kind: 'value', value: 38015 }, 'TRUE', false, true).text).toBe('TRUE');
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
  it('shows decimal, hex, bits and truth', () => {
    expect(valueLine({ kind: 'value', value: 100 }, null, false)).toEqual({ text: '100 · 0x064 · 0b000001100100 · TRUE', percent: 2, help: undefined });
    expect(valueLine({ kind: 'value', value: 0 }, null, false).text).toMatch(/FALSE$/);
  });
  it('ends a SKIP half in its condition\'s answer', () => {
    expect(valueLine({ kind: 'value', value: 5 }, '?', false).text).toMatch(/\?$/);
  });
  it('shows nothing for an empty half or word', () => {
    expect(valueLine({ kind: 'value', value: 3 }, null, true).text).toBe('—');
    expect(valueLine({ kind: 'value', value: EMPTY_KEY }, null, false).text).toBe('—');
  });
  it('says why a value is unknown', () => {
    expect(valueLine({ kind: 'unknown', label: '?', title: 'only while running' }, null, false)).toEqual({ text: '?', percent: 0, help: 'only while running' });
  });
});
