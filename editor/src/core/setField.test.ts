// The device's field rule (plan 0004 step 2; guide §3.1): what setting one field does to the half.
import { describe, it, expect } from 'vitest';
import { setField, SOURCE_BASE, EMPTY_KEY as E } from './index';

const t = { base: SOURCE_BASE.CALC, function: 0, extra: 0x0a64 };

describe('setField', () => {
  it('a changed base clears function and extra', () => {
    expect(setField('source', 'base', t, SOURCE_BASE.CV)).toEqual({ base: SOURCE_BASE.CV, function: E, extra: E });
  });
  it('a changed function keeps the extra, also one the new function does not take', () => {
    expect(setField('source', 'function', t, 2)).toEqual({ ...t, function: 2 });
    expect(setField('source', 'function', { base: SOURCE_BASE.CTRL, function: 0, extra: 4000 }, 1).extra).toBe(4000);
  });
  it('an extra changes alone', () => {
    expect(setField('source', 'extra', t, 0x0b64)).toEqual({ ...t, extra: 0x0b64 });
  });
  it('the value already there returns the same triplet', () => {
    expect(setField('source', 'base', t, t.base)).toBe(t);
    expect(setField('source', 'function', t, t.function)).toBe(t);
    expect(setField('source', 'extra', t, t.extra)).toBe(t);
  });
  it('clearing a field clears the fields after it', () => {
    expect(setField('source', 'base', t, E)).toEqual({ base: E, function: E, extra: E });
    expect(setField('source', 'function', t, E)).toEqual({ base: t.base, function: E, extra: E });
    expect(setField('source', 'extra', t, E)).toEqual({ ...t, extra: E });
  });
  it('clearing an empty field still clears what a file left after it', () => {
    expect(setField('destination', 'base', { base: E, function: 3, extra: 7 }, E)).toEqual({ base: E, function: E, extra: E });
    expect(setField('destination', 'function', { base: 1, function: E, extra: 7 }, E)).toEqual({ base: 1, function: E, extra: E });
  });
  it('does not touch the input', () => {
    const input = { ...t };
    setField('source', 'base', input, SOURCE_BASE.CV);
    expect(input).toEqual(t);
  });
  it('keeps unknown words and refuses what is not a word', () => {
    expect(setField('source', 'base', t, 999).base).toBe(999);
    for (const bad of [-1, 0x10000, 1.5, NaN]) expect(() => setField('source', 'function', t, bad)).toThrow(/source function/);
  });
});
