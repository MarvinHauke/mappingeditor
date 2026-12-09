import { describe, expect, it } from 'vitest';
import { noteName } from './index';

describe('noteName', () => {
  it('names a note as the device does', () => {
    expect(noteName(0)).toBe('C-0');
    expect(noteName(36)).toBe('C-3');
    expect(noteName(37)).toBe('C#3');
    expect(noteName(119)).toBe('B-9');
  });
  it('has no name above 119', () => {
    expect([120, 125, 127].map(noteName)).toEqual([null, null, null]);
  });
});
