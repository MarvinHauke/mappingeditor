import { describe, expect, it } from 'vitest';
import { parseRowNumber, resolveRows, rowListText, rowLabel, rowNumber, rowsLabel, setRowNumberFormat } from './rowWords';

describe('a typed row number', () => {
  it('reads hex by default, as the table names rows', () => {
    setRowNumberFormat(true);
    expect(parseRowNumber('0D')).toBe(13);
    expect(parseRowNumber(' 3f ')).toBe(63);
    expect(parseRowNumber('G1')).toBeNull();
    expect(parseRowNumber('')).toBeNull();
    expect(rowNumber(13)).toBe('0D');
  });
  it('reads decimal when Row Index Format says so', () => {
    setRowNumberFormat(false);
    expect(parseRowNumber('13')).toBe(13);
    expect(parseRowNumber('0D')).toBeNull();
    setRowNumberFormat(true);
  });
});

describe('a stored label keeps row indices', () => {
  it('shows them in the current Row Index Format', () => {
    const label = 'Clear source of row ' + rowLabel(24) + '; Colour ' + rowsLabel([0, 1, 24]) + '; Colour ' + rowsLabel([10, 11]);
    setRowNumberFormat(true);
    expect(resolveRows(label)).toBe('Clear source of row 18; Colour 3 rows; Colour rows 0A–0B');
    setRowNumberFormat(false);
    expect(resolveRows(label)).toBe('Clear source of row 24; Colour 3 rows; Colour rows 10–11');
    setRowNumberFormat(true);
  });
  it('leaves an old stored text as it is', () => {
    expect(resolveRows('Colour rows 0–24')).toBe('Colour rows 0–24');
  });
});

describe('a short list of rows', () => {
  it('ends in +n past three rows', () => {
    setRowNumberFormat(true);
    expect(rowListText([10, 11, 12])).toBe('0A, 0B, 0C');
    expect(rowListText([10, 11, 12, 13, 14])).toBe('0A, 0B, 0C +2');
    expect(rowListText([4])).toBe('04');
  });
});
