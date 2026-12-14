import { describe, it, expect } from 'vitest';
import { fieldHelp, scalingOf, choicesFor, describeTriplet, packExtra, SOURCE_BASE, DESTINATION_BASE } from './index';
import { manualText } from './manualLink';

const V = { majorVersion: 3, minorVersion: 3 };
const E = 0xffff;
const t = (base: number, fn = E, extra = E) => ({ base, function: fn, extra });

describe('fieldHelp: the help line text of one field (plan 0003, Decisions 3, 13)', () => {
  it('a list value: field, label, long name', () => {
    expect(fieldHelp('source', 'extra', t(SOURCE_BASE.CALC, E, 160), V)).toContain('Source extra · ');
    expect(fieldHelp('source', 'base', t(SOURCE_BASE.CALC), V)).toBe('Source base · CALC Calculate from two operands');
  });
  it('a function with an effect text says it once', () => {
    const text = fieldHelp('source', 'function', t(SOURCE_BASE.CALC, 70), V);
    expect(text.startsWith('Normalize the row above from A..B · The chained value scaled')).toBe(true);
    expect(text.split('The chained value scaled').length).toBe(2);
  });
  it('a help that is not the long name continued gets its own part', () => {
    expect(fieldHelp('source', 'function', t(SOURCE_BASE.CALC, 26), V)).toBe('Flipflop: A sets, B resets · logical flipflop 1st set, 2nd reset');
  });
  it('a range value', () => {
    expect(fieldHelp('source', 'extra', t(SOURCE_BASE.NRPN, 0, 300), V)).toBe('Midi NRPN #300 TRS Channel 1');
  });
  it('operands list both parts', () => {
    expect(fieldHelp('source', 'extra', t(SOURCE_BASE.CALC, 0, packExtra('operands', [9, 4])), V))
      .toBe('Add Threshold + 4');
  });
  it('I2C lists address and port', () => {
    expect(fieldHelp('destination', 'extra', t(DESTINATION_BASE.I2C, 0, packExtra('i2c', [0x41, 2])), V))
      .toBe('I2CA SET.CV Slew, address 41, port 2 · 0–FFF → 0–16380');
  });
  it('a MIDI CC event lists event, controller and value', () => {
    expect(fieldHelp('source', 'extra', t(SOURCE_BASE.MCC, 0, packExtra('mccEvent', [1, 32, 12])), V))
      .toBe('Midi CC #32 = 12 TRS Channel 1');
  });
  it('an empty field', () => {
    expect(fieldHelp('destination', 'function', t(DESTINATION_BASE.CV), V)).toBe('Destination function · empty');
  });
  it('an unknown value is kept as read', () => {
    expect(fieldHelp('source', 'function', t(SOURCE_BASE.CV, 99), V)).toBe('Source function · F?99 unknown value 99, kept as read');
    expect(fieldHelp('destination', 'base', t(99), V)).toBe('Destination base · B?99 unknown value 99, kept as read');
  });
  it('a field note goes last', () => {
    expect(fieldHelp('destination', 'extra', t(DESTINATION_BASE.GLOB, 6, 52), V))
      .toBe('Destination extra · E?52 unknown value 52 · Not used by SYNC; kept as read');
    expect(fieldHelp('source', 'extra', t(SOURCE_BASE.CV), V)).toBe('Source extra · empty · Read as VAL by the NerdSEQ');
  });
  it('a comparison reads as a sentence after its label', () => {
    expect(fieldHelp('source', 'function', t(SOURCE_BASE.CALC, 25), V)).toBe('If A<>B');
  });
  it('an empty CALC/SKIP operand word says how to fill it', () => {
    const hint = 'Source extra · empty · pick operand A or B; changing the base clears it';
    expect(fieldHelp('source', 'extra', t(SOURCE_BASE.CALC, 0), V)).toBe(hint);
    expect(fieldHelp('source', 'extra', t(SOURCE_BASE.SKIP, 0), V)).toBe(hint);
    expect(fieldHelp('destination', 'extra', t(DESTINATION_BASE.CALC, 0), V)).toBe(hint.replace('Source', 'Destination'));
    expect(fieldHelp('destination', 'extra', t(DESTINATION_BASE.SKIP, 0), V)).toBe(hint.replace('Source', 'Destination'));
    expect(fieldHelp('source', 'extra', t(SOURCE_BASE.CV, 0), V)).not.toContain('operand');
  });
});

describe('fieldHelp: the half first (plan 0004 Decisions 43, 57)', () => {
  it('a destination adds its scaling, on every field of the half', () => {
    const half = t(DESTINATION_BASE.TRCK, 0, 3);
    for (const field of ['base', 'function', 'extra'] as const) {
      expect(fieldHelp('destination', field, half, V)).toMatch(/Transpose( Track\.)? · 0–FFF → −60…\+60 semitones, centre at 800$/);
    }
  });
  it('names the chained row when the row is given', () => {
    expect(fieldHelp('source', 'base', t(SOURCE_BASE.CALC, 59, packExtra('operands', [0, 1])), V, 3)).toBe('Clamp RW02 to 0..1');
  });
  it('without a sentence it reads as before', () => {
    expect(fieldHelp('source', 'base', t(SOURCE_BASE.CALC), V)).toBe('Source base · CALC Calculate from two operands');
  });
  it('never repeats a name the sentence already has', () => {
    for (const side of ['source', 'destination'] as const) {
      const bases = choicesFor(side, 'base', {});
      for (const b of bases.kind === 'list' ? bases.entries : []) {
        const fns = choicesFor(side, 'function', { base: b.value });
        for (const f of fns.kind === 'list' ? fns.entries : []) {
          // the manual's own text is shown as XOR wrote it (Decision 61)
          if (manualText(side, 'function', t(b.value, f.value), V)) continue;
          const [sentence, effect] = fieldHelp(side, 'function', t(b.value, f.value), V).split(' · ');
          const name = describeTriplet(side, t(b.value, f.value), V).function.longName;
          if (effect && name && sentence.includes(name)) expect(effect.startsWith(name), b.label + ' ' + f.label).toBe(false);
        }
      }
    }
  });
});

describe('scalingOf (guide §11)', () => {
  const D = DESTINATION_BASE;
  it('by function, or by extra, as the base has it', () => {
    expect(scalingOf(t(D.GLOB, 2))).toBe('0–FFF → 1–500 BPM (internal clock only)');
    expect(scalingOf(t(D.MCON, 0, 7))).toBe('0–FFF → CC value 0–127');
    expect(scalingOf(t(D.MCON, 0, 128))).toBe('0–FFF → NRPN value 0–16380');
    expect(scalingOf(t(D.MCON, 0, 128 + 5000))).toBe('0–FFF → NRPN value 0–16380');
    expect(scalingOf(t(D.DUAL, 0, 24))).toBe('0–FFF → 0–255');
  });
  it('null where the guide gives none, or the value that decides is not set', () => {
    expect(scalingOf(t(D.SETV, 0, 0))).toBeNull();
    expect(scalingOf(t(D.MCON, 0))).toBeNull();
    expect(scalingOf(t(D.TRCK, 0))).toBeNull();
    expect(scalingOf(t(D.CV, 99, 0))).toBeNull();
    expect(scalingOf(t(E))).toBeNull();
  });
  it('covers every TRCK, AUDI, DUAL, TABL and ENV extra', () => {
    for (const base of [D.TRCK, D.AUDI, D.DUAL, D.TABL, D.ENV]) {
      const c = choicesFor('destination', 'extra', { base, function: 0 });
      for (const e of c.kind === 'list' ? c.entries : []) expect(scalingOf(t(base, 0, e.value)), base + ' ' + e.label).toBeTruthy();
    }
  });
});
