// The number box of a number extra (plan 0004 step 3, Decisions 16, 30, 42).
import { describe, it, expect } from 'vitest';
import { numberBox, typedExtra, SOURCE_BASE as S, DESTINATION_BASE as D, EMPTY_KEY as E, type Side, type Triplet } from './index';

const V = { majorVersion: 3, minorVersion: 3 };
const nrpn: Triplet = { base: S.NRPN, function: 0, extra: E };
const vari: Triplet = { base: S.VAR, function: 0, extra: E };
const mcon: Triplet = { base: D.MCON, function: 0, extra: E };
const typed = (side: Side, t: Triplet, text: string) => typedExtra(side, t, V, text);

describe('numberBox', () => {
  it('gives the decimals each number extra takes', () => {
    expect(numberBox('source', nrpn)).toEqual({ min: 0, max: 9999, hex: false, text: '' });
    expect(numberBox('source', vari)).toEqual({ min: 0, max: 4095, hex: true, takesSrc: true, text: '' });
    expect(numberBox('destination', mcon)).toEqual({ min: 0, max: 9999, hex: false, controllerMax: 127, text: '' });
  });
  it('shows the current value as it would be typed', () => {
    expect(numberBox('source', { ...vari, extra: 0 })?.text).toBe('SRC');
    expect(numberBox('source', { ...vari, extra: 43 })?.text).toBe('42');
    expect(numberBox('destination', { ...mcon, extra: 64 })?.text).toBe('64');
    expect(numberBox('destination', { ...mcon, extra: 133 })?.text).toBe('N5');
    expect(numberBox('destination', { ...mcon, extra: 428 })?.text).toBe('300');
    expect(numberBox('source', { ...nrpn, extra: 12000 })?.text).toBe('');
  });
  it('is null for a list, packed or missing extra', () => {
    for (const t of [{ base: S.CV, function: 0, extra: 0 }, { base: S.CALC, function: 0, extra: 0 }, { base: E, function: E, extra: E }]) {
      expect(numberBox('source', t)).toBeNull();
    }
  });
});

describe('typedExtra', () => {
  it('maps a decimal to the stored word and the cell', () => {
    expect(typed('source', vari, '42')).toEqual({ word: 43, cell: '#02A' });
    expect(typed('source', nrpn, '1234')).toEqual({ word: 1234, cell: '1234' });
    expect(typed('source', nrpn, ' 5 ')).toEqual({ word: 5, cell: '#  5' });
    expect(typed('destination', mcon, '64')).toEqual({ word: 64, cell: '# 64' });
  });
  it('MCON: above 127 is an NRPN, N forces a low one', () => {
    expect(typed('destination', mcon, '127').word).toBe(127);
    expect(typed('destination', mcon, '128')).toEqual({ word: 256, cell: 'N128' });
    expect(typed('destination', mcon, '300')).toEqual({ word: 428, cell: 'N300' });
    expect(typed('destination', mcon, 'n5')).toEqual({ word: 133, cell: 'N  5' });
  });
  it('VAR accepts SRC', () => {
    expect(typed('source', vari, 'src')).toEqual({ word: 0, cell: 'SRC' });
  });
  it('what the box shows types back to the same word', () => {
    for (const [side, t, words] of [['source', vari, [0, 1, 4096]], ['destination', mcon, [0, 127, 128, 255, 256, 10127]], ['source', nrpn, [0, 9999]]] as const) {
      for (const extra of words) expect(typed(side, t, numberBox(side, { ...t, extra })!.text).word).toBe(extra);
    }
  });
  it.each([
    ['source', vari, '4096', /VAR source value: 4096 is out of range \(0-4095\)/],
    ['source', nrpn, '10000', /NRPN source number: 10000 is out of range \(0-9999\)/],
    ['destination', mcon, '10000', /MIDI CC NRPN: 10000 is out of range \(0-9999\)/],
    ['source', nrpn, 'SRC', /NRPN source number: "SRC" is not a number \(0-9999\)/],
    ['source', nrpn, 'N5', /NRPN source number: "N5" is not a number/],
    ['source', vari, '-1', /VAR source value: "-1" is not a number \(0-4095, or SRC\)/],
    ['destination', mcon, '1.5', /MIDI CC controller or NRPN: "1.5" is not a number \(0-9999\)/],
    ['source', vari, '', /not a number/],
  ] as const)('refuses %s %o "%s"', (side, t, text, message) => {
    expect(() => typed(side, t, text)).toThrow(message);
  });
  it('refuses an extra that is not a number', () => {
    expect(() => typed('source', { base: S.CV, function: 0, extra: 0 }, '1')).toThrow(/not a number extra/);
  });
});
