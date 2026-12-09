import { describe, expect, it } from 'vitest';
import { parseRowNumber, rowNumber, setRowNumberFormat } from './rowWords';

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
