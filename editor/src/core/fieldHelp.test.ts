import { describe, it, expect } from 'vitest';
import { fieldHelp, packExtra, SOURCE_BASE, DESTINATION_BASE } from './index';

const V = { majorVersion: 3, minorVersion: 3 };
const E = 0xffff;
const t = (base: number, fn = E, extra = E) => ({ base, function: fn, extra });

describe('fieldHelp: the help line text of one field (plan 0003, Decisions 3, 13)', () => {
  it('a list value: field, label, long name', () => {
    expect(fieldHelp('destination', 'extra', t(DESTINATION_BASE.DUAL, 0, 160), V)).toBe('Destination extra · PSET Set Preset');
    expect(fieldHelp('source', 'base', t(SOURCE_BASE.CALC), V)).toBe('Source base · CALC Calculate from two operands');
  });
  it('a function with an effect text says it once', () => {
    const text = fieldHelp('source', 'function', t(SOURCE_BASE.CALC, 70), V);
    expect(text.startsWith('Source function · NORM ')).toBe(true);
    expect(text.split('The chained value scaled').length).toBe(2);
  });
  it('a help that is not the long name continued gets its own part', () => {
    expect(fieldHelp('source', 'function', t(SOURCE_BASE.CALC, 26), V)).toBe('Source function · LFLP Flipflop · logical flipflop 1st set, 2nd reset');
  });
  it('a range value', () => {
    expect(fieldHelp('source', 'extra', t(SOURCE_BASE.NRPN, 0, 300), V)).toBe('Source extra · #300 Midi NRPN Controller 300');
  });
  it('operands list both parts', () => {
    expect(fieldHelp('source', 'extra', t(SOURCE_BASE.CALC, 0, packExtra('operands', [9, 4])), V))
      .toBe('Source extra · TH=4 Operand A: threshold (Nerd Menu), Operand B: constant 4');
  });
  it('I2C lists address and port', () => {
    expect(fieldHelp('destination', 'extra', t(DESTINATION_BASE.I2C, 0, packExtra('i2c', [0x41, 2])), V))
      .toBe('Destination extra · 41|02 I2C address 41, port 2');
  });
  it('a MIDI CC event lists event, controller and value', () => {
    expect(fieldHelp('source', 'extra', t(SOURCE_BASE.MCC, 0, packExtra('mccEvent', [1, 32, 12])), V))
      .toBe('Source extra · 200C Event: Midi Controller 32, value 12');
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
  it('a label that is the long name with other spacing is said once', () => {
    expect(fieldHelp('source', 'function', t(SOURCE_BASE.CALC, 25), V)).toBe('Source function · IF<>');
  });
  it('an empty CALC/SKIP operand word says how to fill it', () => {
    const hint = 'Source extra · empty · pick operand A or B; changing the function or base clears it';
    expect(fieldHelp('source', 'extra', t(SOURCE_BASE.CALC, 0), V)).toBe(hint);
    expect(fieldHelp('source', 'extra', t(SOURCE_BASE.SKIP, 0), V)).toBe(hint);
    expect(fieldHelp('destination', 'extra', t(DESTINATION_BASE.CALC, 0), V)).toBe(hint.replace('Source', 'Destination'));
    expect(fieldHelp('destination', 'extra', t(DESTINATION_BASE.SKIP, 0), V)).toBe(hint.replace('Source', 'Destination'));
    expect(fieldHelp('source', 'extra', t(SOURCE_BASE.CV, 0), V)).not.toContain('operand');
  });
});
