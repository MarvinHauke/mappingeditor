// Stepping a field like the encoder (plan 0004 step 6, Decisions 39, 51, 53).
import { describe, it, expect } from 'vitest';
import { stepField, choicesFor, SOURCE_BASE as S, DESTINATION_BASE as D, EMPTY_KEY as E, MIDI_LEARN_FUNCTION, type Side, type Triplet, type FieldName } from './index';

const V303 = { majorVersion: 3, minorVersion: 3 };
const V300 = { majorVersion: 3, minorVersion: 0 };
const t = (base: number, fn = E, extra = E): Triplet => ({ base, function: fn, extra });
const step = (side: Side, field: FieldName, tr: Triplet, delta: number, value: 0 | 1 = 0, version = V303) =>
  stepField(side, field, tr, version, value, delta);
const values = (side: Side, field: FieldName, context: { base?: number }) => {
  const c = choicesFor(side, field, context);
  return c.kind === 'list' ? c.entries.filter((e) => !e.editorOnly).map((e) => e.value) : [];
};

describe('base and function', () => {
  const bases = values('source', 'base', {});
  it('steps in list order and a base step clears like a pick', () => {
    expect(step('source', 'base', t(bases[0], 1, 2), 1)).toEqual(t(bases[1]));
    expect(step('source', 'base', t(bases[1]), -1)).toEqual(t(bases[0]));
  });
  it('stops at the ends with the same object', () => {
    const first = t(bases[0], 1, 2), last = t(bases[bases.length - 1], 0, 0);
    expect(step('source', 'base', first, -1)).toBe(first);
    expect(step('source', 'base', last, 16)).toBe(last);
    expect(step('source', 'base', t(bases[1]), 16).base).toBe(bases[Math.min(17, bases.length - 1)]);
  });
  it('a function step keeps the extra', () => {
    expect(step('source', 'function', t(S.CTRL, 0, 4000), 1)).toEqual(t(S.CTRL, 1, 4000));
  });
  it('from ---- a plus step gives the first value, a minus step nothing', () => {
    const none = t(E);
    expect(step('source', 'base', none, 16)).toEqual(t(bases[0]));
    expect(step('source', 'base', none, -1)).toBe(none);
    expect(step('source', 'function', t(S.CV), 1).function).toBe(0);
  });
  it('from an unknown value takes the nearest known one', () => {
    expect(step('source', 'base', t(999), 1).base).toBe(bases[bases.length - 1]);
    expect(step('source', 'function', t(S.CV, 999, 3), -1)).toEqual(t(S.CV, values('source', 'function', { base: S.CV }).at(-1), 3));
  });
  it('does not step into the editor\'s own LRN of the MIDI CC destination', () => {
    const last = t(D.MCON, MIDI_LEARN_FUNCTION - 1, 5);
    expect(step('destination', 'function', last, 1)).toBe(last);
    expect(step('destination', 'function', t(D.MCON, MIDI_LEARN_FUNCTION, 5), 1).function).toBe(MIDI_LEARN_FUNCTION - 1);
  });
  it('no function without a base', () => {
    const none = t(E);
    expect(step('source', 'function', none, 1)).toBe(none);
  });
});

describe('plain extras', () => {
  it('VAR: SRC, then #000, #001', () => {
    expect(step('source', 'extra', t(S.VAR, 0), 1).extra).toBe(0);
    expect(step('source', 'extra', t(S.VAR, 0, 0), 1).extra).toBe(1);
    expect(step('source', 'extra', t(S.VAR, 0, 1), -1).extra).toBe(0);
    expect(step('source', 'extra', t(S.VAR, 0, 4090), 16).extra).toBe(4096);
  });
  it('a number stops at the ends of its range', () => {
    const low = t(S.NRPN, 0, 0), high = t(S.NRPN, 0, 9999);
    expect(step('source', 'extra', low, -16)).toBe(low);
    expect(step('source', 'extra', high, 1)).toBe(high);
    expect(step('source', 'extra', t(S.NRPN, 0, 9990), 16).extra).toBe(9999);
  });
  it('an out-of-range extra goes to the nearest value', () => {
    expect(step('source', 'extra', t(S.CTRL, 0, 200), 1).extra).toBe(69);
    expect(step('source', 'extra', t(S.NRPN, 0, 12000), -1).extra).toBe(9999);
  });
  it('a list stops at the ends', () => {
    const last = t(S.CV, 0, 3);
    expect(step('source', 'extra', last, 1)).toBe(last);
    expect(step('source', 'extra', t(S.CV, 0, 0), 16).extra).toBe(3);
  });
  it('nothing to step: no extra, no or unknown function', () => {
    for (const tr of [t(S.TRIG, 0, 7), t(S.CV, E, 1), t(S.CV, 999, 1), t(E)]) expect(step('source', 'extra', tr, 1)).toBe(tr);
  });
});

describe('CALC operands', () => {
  const calc = (extra: number) => t(S.CALC, 0, extra);
  it('steps A or B and leaves the other half', () => {
    expect(step('source', 'extra', calc(0x0a64), 1, 0).extra).toBe(0x0b64);
    expect(step('source', 'extra', calc(0x0a64), -16, 1).extra).toBe(0x0a54);
  });
  it('stops at 00 and FE; a stored FF only steps down', () => {
    const low = calc(0x0000), ff = calc(0xff05);
    expect(step('source', 'extra', low, -1, 1)).toBe(low);
    expect(step('source', 'extra', calc(0xfe00), 1).extra).toBe(0xfe00);
    expect(step('source', 'extra', ff, 1)).toBe(ff);
    expect(step('source', 'extra', ff, -1).extra).toBe(0xfe05);
    expect(step('source', 'extra', ff, 1, 1).extra).toBe(0xff06);
  });
  it('from ---- gives 00|00', () => {
    const none = calc(E);
    expect(step('source', 'extra', none, 1, 0).extra).toBe(0);
    expect(step('source', 'extra', none, -1, 0)).toBe(none);
  });
});

describe('I2C address and port', () => {
  const i2c = (extra: number) => t(D.I2C, 0, extra);
  it('steps each part inside 0-7F', () => {
    expect(step('destination', 'extra', i2c(0x3101), 16, 0).extra).toBe(0x4101);
    expect(step('destination', 'extra', i2c(0x3101), 1, 1).extra).toBe(0x3102);
    const end = i2c(0x7f00);
    expect(step('destination', 'extra', end, 1, 0)).toBe(end);
    expect(step('destination', 'extra', end, -1, 1)).toBe(end);
  });
  it('below 3.03 the address stops at 01, and an old-form word is written packed', () => {
    const low = i2c(0x0100);
    expect(step('destination', 'extra', low, -1, 0, V300)).toBe(low);
    expect(step('destination', 'extra', i2c(0x0005), 1, 1, V300).extra).toBe(0x3106);
    const old = i2c(0x0000);
    expect(step('destination', 'extra', old, -1, 1, V300)).toBe(old);
  });
  it('from ---- gives the default address, port 0', () => {
    expect(step('destination', 'extra', i2c(E), 1).extra).toBe(0x3100);
  });
});

describe('MIDI CC source', () => {
  const mcc = (extra: number) => t(S.MCC, 0, extra);
  it('level: a small step changes the controller, whichever value is asked for', () => {
    expect(step('source', 'extra', mcc(20), 1).extra).toBe(21);
    expect(step('source', 'extra', mcc(20), -1, 1).extra).toBe(19);
    const end = mcc(127);
    expect(step('source', 'extra', end, 1)).toBe(end);
  });
  it('level: a large step up switches to event with value 0, down does nothing', () => {
    expect(step('source', 'extra', mcc(20), 16).extra).toBe(0x9400);
    const level = mcc(20);
    expect(step('source', 'extra', level, -16)).toBe(level);
  });
  it('event: first value is the controller, second the value', () => {
    expect(step('source', 'extra', mcc(0x9405), 1, 0).extra).toBe(0x9505);
    expect(step('source', 'extra', mcc(0x9405), 1, 1).extra).toBe(0x9406);
    const top = mcc(0xff7f);
    expect(step('source', 'extra', top, 1, 0)).toBe(top);
    expect(step('source', 'extra', top, 1, 1)).toBe(top);
  });
  it('event: the value stepped below 0 returns to level', () => {
    expect(step('source', 'extra', mcc(0x9400), -1, 1).extra).toBe(20);
  });
  it('an unknown word goes to the nearest known one', () => {
    expect(step('source', 'extra', mcc(500), 1).extra).toBe(127);
    expect(step('source', 'extra', mcc(0x94ff), -1, 1).extra).toBe(0x947f);
  });
  it('from ---- gives level controller 0', () => {
    expect(step('source', 'extra', mcc(E), 16).extra).toBe(0);
  });
});
