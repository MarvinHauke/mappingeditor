// The CALC / SKIP sentences and operand categories (plan 0004 step 5, Decisions 9, 21, 45).
import { describe, it, expect } from 'vitest';
import {
  halfSentence, operandGroups, operandOf, choicesFor, describeTriplet, packExtra,
  SOURCE_BASE as S, DESTINATION_BASE as D, EMPTY_KEY as E, type Side, type Triplet,
} from './index';

const V = { majorVersion: 3, minorVersion: 3 };
const VAR_A = 10, ROW_1 = 27, C100 = 96 + 100 - 9, TH = 9;
const calc = (fn: number, a: number, b: number): Triplet => ({ base: S.CALC, function: fn, extra: packExtra('operands', [a, b]) });
const say = (side: Side, t: Triplet, row?: number) => halfSentence(side, t, V, row);

describe('halfSentence', () => {
  it('reads the photographed rows as the device does', () => {
    expect(say('source', calc(0, VAR_A, C100))).toBe('Add VarA + 100');
    expect(say('source', { base: S.SKIP, function: 7, extra: packExtra('operands', [ROW_1, 1]) })).toBe('Skip 2 rows if Row01<=1');
    expect(say('source', calc(8, 4, 12))).toBe('Divide 4 by VarC');
    expect(say('source', calc(57, 96 + 61 - 9, 0), 0x0d)).toBe('Scale RW0C to 61 key 0');
  });
  it('one row is singular; the threshold and unset operands', () => {
    expect(say('destination', { base: D.SKIP, function: 5, extra: packExtra('operands', [TH, 0]) })).toBe('Skip 1 row if Threshold<>0');
    expect(say('source', { base: S.CALC, function: 0, extra: E })).toBe('Add A + B');
  });
  it('names the chained value', () => {
    expect(say('source', calc(59, 0, 1), 0)).toBe('Clamp RW45 to 0..1');
    expect(say('source', calc(59, 0, 1))).toBe('Clamp the row above to 0..1');
    expect(say('destination', { ...calc(59, 0, 1), base: D.CALC }, 5)).toBe('Clamp SRC to 0..1');
  });
  it('has a sentence for every CALC and SKIP function on both sides', () => {
    for (const [side, base] of [['source', S.CALC], ['source', S.SKIP], ['destination', D.CALC], ['destination', D.SKIP]] as const) {
      const c = choicesFor(side, 'function', { base });
      const entries = c.kind === 'list' ? c.entries : [];
      expect(entries.length).toBeGreaterThan(70);
      for (const f of entries) {
        const s = say(side, { base, function: f.value, extra: packExtra('operands', [VAR_A, ROW_1]) }, 3);
        expect(s, f.label).toBeTruthy();
        expect(s, f.label).not.toMatch(/[{}]|undefined/);
      }
    }
  });
  it('is null for other bases and an empty or unknown function', () => {
    for (const t of [{ base: S.CV, function: 0, extra: 0 }, calc(999, 0, 0), { base: S.CALC, function: E, extra: E }, { base: E, function: E, extra: E }]) {
      expect(say('source', t)).toBeNull();
    }
  });
});

describe('long names', () => {
  it('no CALC long name only repeats its label', () => {
    const c = choicesFor('source', 'function', { base: S.CALC });
    const entries = c.kind === 'list' ? c.entries : [];
    expect(entries.filter((e) => e.longName.replace(/\s/g, '') === e.label.replace(/\s/g, ''))).toEqual([]);
    expect(entries[20].longName).toBe('If A < B');
    expect(describeTriplet('destination', { base: D.CALC, function: 25, extra: E }, V).function.longName).toBe('If A <> B');
  });
});

describe('operandGroups', () => {
  const groups = operandGroups();
  it('Variables, Rows, Nerd menu, Constants: every operand once, FF not offered', () => {
    expect(groups.map((g) => g.name)).toEqual(['Variables', 'Rows', 'Nerd menu', 'Constants']);
    expect(groups.map((g) => g.entries.length)).toEqual([16, 70, 1, 168]);
    expect(groups.flatMap((g) => g.entries.map((e) => e.value)).sort((a, b) => a - b)).toEqual(Array.from({ length: 255 }, (_, i) => i));
    expect(groups.every((g) => g.entries.every((e) => operandOf(e.value).groupName === g.name))).toBe(true);
  });
  it('the constants run 0..167 in order', () => {
    expect(groups[3].entries.map((e) => operandOf(e.value).value)).toEqual(Array.from({ length: 168 }, (_, i) => i));
  });
  it('the threshold says what it is', () => {
    expect(groups[2].entries[0].help).toMatch(/Nerd Menu/);
  });
});
