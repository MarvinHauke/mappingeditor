import { describe, expect, it } from 'vitest';
import { withManual, variableHelp } from './helpLine';

const uses = { reads: [], writes: [] };

describe('variableHelp', () => {
  it('names the start value of a variable no row writes', () => {
    expect(variableHelp(0, 5, uses)).toBe('Variable A · start value 5');
  });
  it('says a written variable changes while running', () => {
    expect(variableHelp(1, 0, { reads: [], writes: [30, 33] })).toMatch(/^Variable B · start value 0 · written by rows .+ while running$/);
  });
});

describe('withManual', () => {
  it('ends a line with a link in the F1 hint and leaves others', () => {
    expect(withManual('MUL: Multiply', 'https://xor.eu/manual/#mapping')).toBe('MUL: Multiply · F1: XOR manual ↗');
    expect(withManual('----', null)).toBe('----');
  });
});
