import { describe, expect, it } from 'vitest';
import { fieldAt, moveCursor } from './tableCursor';

describe('the cursor over the six fields', () => {
  it('Left from the source base stays; Right from the last field walks into the next row', () => {
    expect(moveCursor({ row: 3, col: 1 }, 'cursorLeft')).toEqual({ row: 3, col: 1 });
    expect(moveCursor({ row: 3, col: 6 }, 'cursorRight')).toEqual({ row: 4, col: 1 });
    expect(moveCursor({ row: 4, col: 3 }, 'cursorLeft')).toEqual({ row: 4, col: 2 });
  });
  it('stays at the ends of the table', () => {
    expect(moveCursor({ row: 0, col: 1 }, 'cursorLeft')).toEqual({ row: 0, col: 1 });
    expect(moveCursor({ row: 69, col: 6 }, 'cursorRight')).toEqual({ row: 69, col: 6 });
  });
  it('first and last field of a row', () => {
    expect(moveCursor({ row: 2, col: 4 }, 'firstField')).toEqual({ row: 2, col: 1 });
    expect(moveCursor({ row: 2, col: 4 }, 'lastField')).toEqual({ row: 2, col: 6 });
  });
  it('the row number is no field', () => {
    expect(fieldAt(0)).toBeNull();
    expect(fieldAt(1)).toEqual({ side: 'source', field: 'base' });
  });
});
