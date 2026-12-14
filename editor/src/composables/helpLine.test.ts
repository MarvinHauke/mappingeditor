import { describe, expect, it } from 'vitest';
import { variableHelp } from './helpLine';

const uses = { reads: [], writes: [] };

describe('variableHelp', () => {
  it('names the start value of a variable no row writes', () => {
    expect(variableHelp(0, 5, uses)).toBe('Variable A · start value 5');
  });
  it('says a written variable changes while running', () => {
    expect(variableHelp(1, 0, { reads: [], writes: [30, 33] })).toMatch(/^Variable B · start value 0 · written by rows .+ while running$/);
  });
});

