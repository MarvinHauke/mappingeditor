import { describe, expect, it } from 'vitest';
import { startRowFor } from './importStart';

describe('where an added block starts', () => {
  it('is the first free row when the block fits after it', () => {
    expect(startRowFor(10, 5)).toBe(10);
    expect(startRowFor(65, 5)).toBe(65);
    expect(startRowFor(0, 70)).toBe(0);
  });
  it('is row 0 when the block would run past the last row', () => {
    expect(startRowFor(66, 5)).toBe(0);
    expect(startRowFor(70, 1)).toBe(0);
    expect(startRowFor(40, 31)).toBe(0);
  });
});
