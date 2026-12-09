import { describe, expect, it } from 'vitest';
import { variableHelp } from './helpLine';

const uses = { reads: [], writes: [] };

describe('variableHelp', () => {
  it('names the start value of a variable no row writes', () => {
    expect(variableHelp(0, 5, uses)).toBe('Variable A · start value 5 (005)');
  });
  it('names what the panel shows and the start value of a written variable', () => {
    expect(variableHelp(2, 5, { reads: [], writes: [1] }, '2048')).toContain('Variable C · shows 2048, what a row writes · start value 5 (005) · written by row');
    expect(variableHelp(2, 5, uses, '?')).toContain('shows ?, what a row writes · start value 5');
  });
});
