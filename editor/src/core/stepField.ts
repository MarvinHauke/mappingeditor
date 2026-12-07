// Stepping a field as the encoder does (plan 0004 step 6, Decisions 39, 44, 51, 53).

import { choicesFor, describeTriplet, unpackExtra, convertOldI2cExtra, type Side, type FieldName, type Triplet, type Version, type Choices, type Entry } from './lookup';
import { setField } from './setField';
import { fitExtra } from './fieldRules';
import { editPackedExtra } from './packedEdit';
import { EMPTY_KEY, isV303OrLater } from './mapLayout';

type Packed = Extract<Choices, { kind: 'packed' }>;

const within = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/**
 * The triplet after stepping one field by `delta` (±1, or ±16 for the large step). `value` is the
 * drawn value of a two-value extra (the index in `cellText(...).values`), ignored elsewhere.
 * Lists step in device order (not onto the editor's own entries), numbers in their range; nothing
 * wraps. From ---- a step up gives the first value, from an unknown value any step gives the nearest
 * known one; a step never reaches ----. A stepped base clears like a pick (setField).
 * MIDI CC source: in level mode the large step up switches to event (value 0), in event mode the
 * value stepped below 0 returns to level; there `value` (0 controller, 1 value; Decision 39) decides
 * what is stepped, not the size of the step. When nothing changes the same object comes back.
 */
export function stepField(side: Side, field: FieldName, triplet: Triplet, version: Version, value: 0 | 1, delta: number): Triplet {
  if (delta === 0) return triplet;
  const word = field === 'extra' ? steppedExtra(side, triplet, version, value, delta) : steppedEntry(side, field, triplet, delta);
  return word === null ? triplet : setField(side, field, triplet, word);
}

/** The new base or function, or null when there is nothing to step. */
function steppedEntry(side: Side, field: 'base' | 'function', triplet: Triplet, delta: number): number | null {
  const c = choicesFor(side, field, { base: triplet.base });
  return c.kind === 'list' ? inList(c.entries, triplet[field], delta) : null;
}

function inList(entries: Entry[], current: number, delta: number): number | null {
  const values = entries.filter((e) => !e.editorOnly).map((e) => e.value);
  if (!values.length) return null;
  if (current === EMPTY_KEY) return delta > 0 ? values[0] : null;
  const at = values.indexOf(current);
  if (at >= 0) return values[within(at + delta, 0, values.length - 1)];
  return values.reduce((best, v) => (Math.abs(v - current) < Math.abs(best - current) ? v : best));
}

function steppedExtra(side: Side, triplet: Triplet, version: Version, value: 0 | 1, delta: number): number | null {
  const functions = choicesFor(side, 'function', { base: triplet.base });
  if (functions.kind !== 'list' || !functions.entries.some((f) => f.value === triplet.function)) return null;
  const c = choicesFor(side, 'extra', { base: triplet.base, function: triplet.function });
  const x = triplet.extra;
  switch (c.kind) {
    case 'list':
      return inList(c.entries, x, delta);
    case 'range':
      if (x === EMPTY_KEY) return delta > 0 ? c.min : null;
      return x < c.min || x > c.max ? fitExtra(side, triplet, version) : within(x + delta, c.min, c.max);
    case 'packed':
      return steppedPacked(side, triplet, version, c, value, delta);
    default:
      return null;
  }
}

function steppedPacked(side: Side, triplet: Triplet, version: Version, c: Packed, value: 0 | 1, delta: number): number | null {
  const x = triplet.extra;
  const set = (part: number, n: number) => editPackedExtra(side, triplet, version, part, n);
  // the first value of a new word: operand 00, MIDI CC level controller 0, I2C default address port 0
  if (x === EMPTY_KEY) return delta > 0 ? set(c.packing === 'operands' ? 0 : 1, 0) : null;
  if (!describeTriplet(side, triplet, version).extra.known) return fitExtra(side, triplet, version);

  if (c.packing === 'operands') {
    const old = unpackExtra('operands', x)[value];
    // FE is the last operand the device writes; a stored FF only steps down
    const next = delta > 0 ? Math.max(old, Math.min(0xfe, old + delta)) : Math.max(0, old + delta);
    return next === old ? null : set(value, next);
  }
  if (c.packing === 'i2c') {
    const old = unpackExtra('i2c', convertOldI2cExtra(x, version) ?? x)[value];
    const min = value === 0 && !isV303OrLater(version.majorVersion, version.minorVersion) ? 1 : 0;
    const next = within(old + delta, min, 127);
    return next === old ? null : set(value, next);
  }
  const [event, controller, eventValue] = unpackExtra('mccEvent', x);
  if (!event) {
    if (Math.abs(delta) === 1) return set(1, within(controller + delta, 0, 127));
    return delta > 0 ? set(0, 1) : null;
  }
  if (value === 0) return set(1, within(controller + delta, 0, 127));
  return eventValue + delta < 0 ? set(0, 0) : set(2, Math.min(127, eventValue + delta));
}
