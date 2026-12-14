// The link into XOR's manual (plan 0004 Decision 60); offline, on the generated file.
import { describe, it, expect } from 'vitest';
import { manualLink, choicesFor, packExtra, SOURCE_BASE as S, DESTINATION_BASE as D, EMPTY_KEY as E } from './index';

const V = { majorVersion: 3, minorVersion: 3 };
const t = (base: number, fn = E, extra = E) => ({ base, function: fn, extra });
const URL_ = 'https://xor.eu/manual/#';
const found = (text: string) => ':~:text=' + encodeURIComponent(text).replace(/-/g, '%2D');

describe('manualLink', () => {
  it('a base: its block, per side', () => {
    expect(manualLink('source', 'base', t(S.CALC), V)).toBe(URL_ + 'mapping-blk-11');
    expect(manualLink('destination', 'base', t(D.CALC), V)).toBe(URL_ + 'mapping-blk-34');
  });
  it('a function: the label and the start of its entry', () => {
    expect(manualLink('source', 'function', t(S.CALC, 0), V)).toBe(URL_ + 'mapping-blk-11' + found('ADD → Adds'));
  });
  it('the first entry when the manual repeats a label', () => {
    expect(manualLink('source', 'function', t(S.CALC, 4), V)).toBe(URL_ + 'mapping-blk-11' + found('MUL → Multiply Operand Y with Operand Z.'));
  });
  it('destination CALC: its own block, the text of the source CALC entry', () => {
    expect(manualLink('destination', 'function', t(D.CALC, 0), V)).toBe(URL_ + 'mapping-blk-34' + found('ADD → Adds'));
  });
  it('a hyphen is encoded, it is part of the fragment syntax', () => {
    const texts = (['source', 'destination'] as const).flatMap((side) => {
      const bases = choicesFor(side, 'base', {});
      return (bases.kind === 'list' ? bases.entries : []).flatMap((b) => {
        const fns = choicesFor(side, 'function', { base: b.value });
        return (fns.kind === 'list' ? fns.entries : []).map((f) => manualLink(side, 'function', t(b.value, f.value), V) ?? '');
      });
    }).map((url) => url.split(':~:text=')[1]).filter(Boolean);
    expect(texts.length).toBeGreaterThan(100);
    expect(texts.filter((x) => /[-,&]/.test(x))).toEqual([]);
  });
  it('an extra: found in the manual, else the base alone', () => {
    expect(manualLink('source', 'extra', t(S.CV, 0, 0), V)).toMatch(/#mapping-blk-1:~:text=VAL%20/);
    expect(manualLink('source', 'extra', t(S.NRPN, 0, 300), V)).toBe(URL_ + 'mapping-blk-8');
  });
  it('an unknown base: where the side starts', () => {
    expect(manualLink('source', 'base', t(99), V)).toBe(URL_ + 'mapping-mapping-sources-detailed');
    expect(manualLink('destination', 'base', t(99), V)).toBe(URL_ + 'mapping-mapping-destinations-detailed');
  });
  it('null for an unknown function or extra: it is only kept as read', () => {
    expect(manualLink('source', 'function', t(S.CALC, 999), V)).toBeNull();
    expect(manualLink('source', 'extra', t(S.CV, 0, 999), V)).toBeNull();
    expect(manualLink('destination', 'function', t(99, 1), V)).toBeNull();
  });
  it('null for an empty field, a word without a base, a variable and a row', () => {
    expect(manualLink('source', 'base', t(E), V)).toBeNull();
    expect(manualLink('source', 'extra', t(S.CALC), V)).toBeNull();
    expect(manualLink('source', 'function', t(E, 3), V)).toBeNull();
    expect(manualLink('destination', 'function', t(D.SETV, 0), V)).toBeNull();
    expect(manualLink('destination', 'function', t(D.SETV, 16), V)).toBeNull();
    expect(manualLink('source', 'extra', t(S.CALC, 0, packExtra('operands', [10, 4])), V)).not.toContain('text=');
  });
});
