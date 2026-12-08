import { describe, it, expect } from 'vitest';
import { listFolds, choicesFor, type Side, type FieldName } from './index';

// Plan 0004 step 7, Decisions 23 and 56: a list longer than the Destination base list folds by
// Appendix A's ranges of 4 or more values; entries outside every fold stay loose.
const SRC = { TRIG: 1, TRCK: 2, MIDI: 5, MCC: 6, NRPN: 7, I2C: 8, VAR: 9, CALC: 10, SKIP: 11 };
const DST = { CV: 0, TRCK: 2, SETV: 8, GLOB: 10, CV16: 11, DUAL: 14, VISU: 16, CTRL: 17 };
const spans = (side: Side, field: FieldName, context: { base?: number; function?: number }) =>
  listFolds(side, field, context)?.map((f) => [f.first, f.last, f.name]) ?? null;

describe('listFolds', () => {
  it('MIDI channels fold per port, LRN stays loose', () => {
    expect(spans('source', 'function', { base: SRC.MIDI })).toEqual([
      [0, 15, 'TRS Midi Channel 1-16'], [16, 31, 'USB Host Channel 1-16'], [32, 47, 'USB Device Channel 1-16'],
    ]);
  });
  it('TRIG source: the dual chord pairs are too short to fold', () => {
    expect(listFolds('source', 'function', { base: SRC.TRIG })!.map((f) => [f.first, f.last])).toEqual([
      [0, 5], [6, 21], [22, 37], [38, 53], [54, 69], [78, 81],
    ]);
  });
  it('MIDI source extras: the three note groups, named without the label span and remarks', () => {
    expect(spans('source', 'extra', { base: SRC.MIDI, function: 0 })).toEqual([
      [6, 125, 'Selected Midi Note 0-119 On/Off'], [126, 245, 'Selected Midi Note 0-119 Velocity'],
      [246, 365, 'Selected Midi Note 0-119 Aftertouch'],
    ]);
  });
  it('variables and rows', () => {
    expect(spans('source', 'function', { base: SRC.VAR })).toEqual([[0, 15, 'Variable A - P'], [16, 85, 'Mapping rows 00 - 45h']]);
    expect(listFolds('destination', 'function', { base: DST.SETV })!.map((f) => [f.first, f.last])).toEqual([[0, 15], [16, 85]]);
  });
  it('CV16 functions: envelopes and LFOs 1-8, each its five', () => {
    const folds = listFolds('destination', 'function', { base: DST.CV16 })!;
    expect(folds.map((f) => f.name)).toEqual([
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => 'Envelope ' + n), ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => 'LFO ' + n),
    ]);
    expect(folds[0]).toEqual({ name: 'Envelope 1', first: 2, last: 6 });
    expect(folds[8]).toEqual({ name: 'LFO 1', first: 42, last: 46 });
  });
  it('lists without ranges, or one range over the whole list, stay flat', () => {
    expect(listFolds('source', 'function', { base: SRC.CALC })).toBeNull();
    expect(listFolds('source', 'function', { base: SRC.SKIP })).toBeNull();
    expect(listFolds('destination', 'function', { base: DST.GLOB })).toBeNull();
    expect(listFolds('destination', 'extra', { base: DST.VISU, function: 3 })).toBeNull();
    expect(listFolds('destination', 'extra', { base: DST.CTRL, function: 0 })).toBeNull();
    expect(listFolds('source', 'extra', { base: SRC.I2C, function: 0 })).toBeNull();
  });
  it('bases, numbers, two-value extras and unknown bases have no folds', () => {
    expect(listFolds('source', 'base', {})).toBeNull();
    expect(listFolds('destination', 'base', {})).toBeNull();
    expect(listFolds('source', 'extra', { base: SRC.NRPN, function: 0 })).toBeNull();
    expect(listFolds('source', 'extra', { base: SRC.CALC, function: 0 })).toBeNull();
    expect(listFolds('source', 'function', { base: 999 })).toBeNull();
    expect(listFolds('source', 'function', {})).toBeNull();
  });
  it('every fold of every list is a run of 4 or more of its entries, in order, in a list longer than 19', () => {
    const limit = (choicesFor('destination', 'base', {}) as { entries: unknown[] }).entries.length;
    let checked = 0;
    for (const side of ['source', 'destination'] as Side[]) {
      const bases = choicesFor(side, 'base', {}) as { entries: { value: number }[] };
      for (const { value: base } of bases.entries) {
        const fns = choicesFor(side, 'function', { base });
        const contexts: [FieldName, { base: number; function?: number }][] = [['function', { base }]];
        if (fns.kind === 'list') for (const f of fns.entries) contexts.push(['extra', { base, function: f.value }]);
        for (const [field, context] of contexts) {
          const folds = listFolds(side, field, context);
          if (!folds) continue;
          const c = choicesFor(side, field, context);
          expect(c.kind).toBe('list');
          const values = c.kind === 'list' ? c.entries.map((e) => e.value) : [];
          expect(values.length).toBeGreaterThan(limit);
          let after = -1;
          for (const f of folds) {
            const from = values.indexOf(f.first), to = values.indexOf(f.last);
            expect(from).toBeGreaterThan(after);
            expect(to - from).toBeGreaterThanOrEqual(3);
            expect(f.name).toMatch(/^[A-Z][^([]*[^ ([.]$/);
            after = to;
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(50);
  });
  it('a caller changing the answer changes no later one', () => {
    listFolds('source', 'function', { base: SRC.VAR })![0].name = 'x';
    expect(listFolds('source', 'function', { base: SRC.VAR })![0].name).toBe('Variable A - P');
  });
});
