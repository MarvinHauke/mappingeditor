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
  it('is null for an empty or unknown base or function', () => {
    for (const t of [{ base: 999, function: 0, extra: 0 }, calc(999, 0, 0), { base: S.CALC, function: E, extra: E }, { base: E, function: E, extra: E }]) {
      expect(say('source', t)).toBeNull();
    }
  });
});

// Plan 0004 step 8, Decisions 43, 45: every other base. Hand patterns where long names read badly.
describe('halfSentence: MIDI, variables and I2C', () => {
  const t = (base: number, fn: number, extra = E): Triplet => ({ base, function: fn, extra });
  it('MIDI NRPN as photographed, with each port', () => {
    expect(say('source', t(S.NRPN, 15, 1235))).toBe('Midi NRPN #1235 TRS Channel 16');
    expect(say('source', t(S.NRPN, 16, 0))).toBe('Midi NRPN #0 USB Host Channel 1');
    expect(say('source', t(S.NRPN, 47))).toBe('Midi NRPN USB Device Channel 16');
    expect(say('source', t(S.NRPN, 48, 5))).toBe('Midi NRPN #5 Learn');
  });
  it('MIDI CC source: level, and event with its value', () => {
    expect(say('source', t(S.MCC, 0, 21))).toBe('Midi CC #21 TRS Channel 1');
    expect(say('source', t(S.MCC, 0, packExtra('mccEvent', [1, 20, 127])))).toBe('Midi CC #20 = 127 TRS Channel 1');
    expect(say('source', t(S.MCC, 0))).toBe('Midi CC TRS Channel 1');
    expect(say('source', t(S.MCC, 0, 0x200))).toBe('Midi CC TRS Channel 1');
  });
  it('MIDI CC destination: controller or NRPN', () => {
    expect(say('destination', t(D.MCON, 1, 64))).toBe('Midi CC #64 TRS Channel 2');
    expect(say('destination', t(D.MCON, 32, 128 + 300))).toBe('Midi NRPN #300 USB Device Channel 1');
    expect(say('destination', t(D.MCON, 0))).toBe('Midi CC TRS Channel 1');
  });
  it('MIDI notes, without saying Midi twice', () => {
    expect(say('source', t(S.MIDI, 0, 1))).toBe('Midi Gate TRS Channel 1');
    expect(say('source', t(S.MIDI, 0))).toBe('Midi TRS Channel 1');
  });
  it('a selected note says its name', () => {
    expect(say('source', t(S.MIDI, 0, 6 + 60))).toBe('Midi Note 60 (C-5) On/Off TRS Channel 1');
    expect(say('source', t(S.MIDI, 0, 126 + 4))).toBe('Midi Note 4 (E-0) Velocity TRS Channel 1');
  });
  it('variables and rows', () => {
    expect(say('source', t(S.VAR, 0, 0))).toBe('Pass VarA');
    expect(say('source', t(S.VAR, 0))).toBe('Pass VarA');
    expect(say('source', t(S.VAR, 17, 101))).toBe('Set Row01 to 100');
    expect(say('destination', t(D.SETV, 2))).toBe('Set VarC');
    expect(say('destination', t(D.SETV, 2, 0))).toBe('Set VarC'); // SRC: the row's value, nothing to add
  });
  it('I2C: the command, address and port as the cell has them', () => {
    expect(say('destination', t(D.I2C, 0, packExtra('i2c', [0x31, 1])))).toBe('I2CA SET.CV Slew, address 31, port 1');
    expect(halfSentence('destination', t(D.I2C, 0, 5), { majorVersion: 2, minorVersion: 2 })).toBe('I2CA SET.CV Slew, address 31, port 5');
    expect(say('destination', t(D.I2C, 0))).toBe('I2CA SET.CV Slew');
  });
  it('any other base: the long names of function and extra', () => {
    expect(say('destination', t(D.DUAL, 0, 160))).toBe(describeTriplet('destination', t(D.DUAL, 0, 160), V).function.longName + ', Set Preset');
    expect(say('source', t(S.CV, 0, 999))).toBe(describeTriplet('source', t(S.CV, 0), V).function.longName);
  });
  it('every base and function of both sides has one', () => {
    for (const side of ['source', 'destination'] as Side[]) {
      const bases = choicesFor(side, 'base', {});
      for (const b of bases.kind === 'list' ? bases.entries : []) {
        const fns = choicesFor(side, 'function', { base: b.value });
        for (const f of fns.kind === 'list' ? fns.entries : []) {
          const c = choicesFor(side, 'extra', { base: b.value, function: f.value });
          const extra = c.kind === 'list' ? c.entries[0].value : 0;
          for (const x of [E, extra]) {
            const s = say(side, t(b.value, f.value, x), 3);
            expect(s, b.label + ' ' + f.label).toBeTruthy();
            expect(s, b.label + ' ' + f.label).not.toMatch(/[{}\[\]]|undefined|null/);
          }
        }
      }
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
