// The link into XOR's manual (plan 0004 Decision 60); offline, on the generated file.
import { describe, it, expect } from 'vitest';
import { manualLink, choicesFor, packExtra, pickHelp, fieldHelp, MappingDocument, SOURCE_BASE as S, DESTINATION_BASE as D, EMPTY_KEY as E } from './index';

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

// Decision 61: where the manual has an entry, the help line shows its short text
describe('the manual\'s text on the help line', () => {
  const doc = new MappingDocument();
  const MUL = 'Multiply operand A with operand B. No overflow.';
  it('takes the place of the effect text, in the picker and on a cell', () => {
    expect(pickHelp('source', 'function', t(S.CALC, 4), V, doc)).toBe('MUL Multiply · ' + MUL);
    expect(fieldHelp('source', 'function', t(S.CALC, 4), V).split(' · ')[1]).toBe(MUL);
  });
  it("Appendix A's effect text stays where the manual has no entry", () => {
    expect(pickHelp('source', 'function', t(S.CALC, 50), V, doc)).toBe(
      'INCW Increment and wrap inside the inclusive range A..B · (A > B swaps them, a value outside the range restarts at the low end)',
    );
  });
  it('a long entry: its first sentence when that fits', () => {
    // "Subtract: Operand Y minus Operand Z. If the result is smaller than 0 then …"
    expect(pickHelp('source', 'function', t(S.CALC, 2), V, doc)).toBe('SUB Subtract · Subtract: operand A minus operand B.');
  });
  it('a long first sentence: no text', () => {
    expect(pickHelp('source', 'extra', t(S.CV, 0, 2), V, doc)).toBe('TH 1 if the value is above the threshold (Nerd Menu), else 0');
  });
  it("EVRY keeps Appendix A's words: the manual contradicts them", () => {
    expect(pickHelp('source', 'function', t(S.CALC, 55), V, doc)).toBe('EVRY 1 on one execution out of every B, 0 on the others (B < 2 is always 1)');
    expect(manualLink('source', 'function', t(S.CALC, 55), V)).toContain('text=EVRY');
  });
  it('a label with two long names in one base: no text and no text to find', () => {
    const found = choicesFor('destination', 'function', { base: D.GLOB });
    const scal = (found.kind === 'list' ? found.entries : []).find((e) => e.label === 'SCAL')!;
    expect(manualLink('destination', 'function', t(D.GLOB, scal.value), V)).toBe(manualLink('destination', 'base', t(D.GLOB), V));
    expect(pickHelp('destination', 'function', t(D.GLOB, scal.value), V, doc)).not.toContain('0 – 90');
  });
  it("a cut entry never replaces Appendix A's effect text", () => {
    expect(pickHelp('source', 'function', t(S.CALC, 62), V, doc)).toContain('A is the curve: 800 is linear');
  });
  it('SQRW and TICK keep Appendix A, which says more than the manual', () => {
    const found = choicesFor('source', 'function', { base: S.GLOB });
    const help = (label: string) => {
      const f = (found.kind === 'list' ? found.entries : []).find((e) => e.label === label)!;
      return pickHelp('source', 'function', t(S.GLOB, f.value), V, doc);
    };
    expect(help('SQRW')).toContain('use TICK');
    expect(help('TICK')).toContain('6 ticks per main clock row');
  });
  it('a text that points elsewhere is left out', () => {
    const found = choicesFor('source', 'function', { base: S.CTRL });
    const xlod = (found.kind === 'list' ? found.entries : []).find((e) => e.label === 'XLOD')!;
    expect(pickHelp('source', 'function', t(S.CTRL, xlod.value), V, doc)).not.toContain('Same as');
  });
  it('both operands of "Operand Y and Z" are renamed', () => {
    expect(pickHelp('source', 'function', t(S.CALC, 44), V, doc)).toContain('Generates a random value between operand A and B.');
  });
  it('a text that only repeats the long name is left out', () => {
    expect(pickHelp('destination', 'extra', t(D.ENV, 0, 2), V, doc)).toBe('DECY Decay · 0–FFF → 0–254');
  });
});
