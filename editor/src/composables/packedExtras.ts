/**
 * Packed-word extras edited part by part (plan 0002, step 5; Decisions 5, 13, 16, 27-29): the
 * CALC/SKIP operand pair, the I2C address + port and the MIDI CC source event word. Plain TypeScript:
 * the parts and their choices, from the core's lookup. The word an edit writes is the core's
 * editPackedExtra (Decision 28).
 *
 * - A part shows what the device reads: an operand FF is constant 168 (`A8`), an old-form I2C
 *   value in a file below 3.03 is address 31. An I2C edit writes the packed form.
 */

import {
  choicesFor, describeTriplet, unpackExtra, operandOf, EMPTY_KEY,
  type Choices, type Packing, type Side, type Triplet, type Version,
} from '@/core';
import { option, type FieldOption } from './fieldChoices';

export interface PartOption extends FieldOption {
  /** The option group in the open list (operands: constants, variables, rows …). */
  group?: string;
  /** Shown but not pickable: the "----" of an empty operand word (Decision 31). */
  disabled?: true;
}

export interface PackedPart {
  /** What the part is: 'Operand A', 'Address', 'Mode' … (the select's label for screen readers). */
  name: string;
  /** The part's value as the device reads it; EMPTY_KEY while the word is empty. */
  value: number;
  options: PartOption[];
  /** False for a part the current mode doesn't use (MIDI CC level mode has no value). */
  shown: boolean;
}

export interface PackedState {
  packing: Packing;
  parts: PackedPart[];
  /** What the device does with this word on its own (FF = 168, old-form I2C), from the core. */
  note?: string;
}

const EMPTY_PART: PartOption = option(EMPTY_KEY, '----', '----');
/** An empty operand word shows "----" but a half can't be set empty (Decision 31): clear by function, base or row. */
const EMPTY_OPERAND: PartOption = { ...EMPTY_PART, disabled: true, title: 'Empty: pick an operand; clear the word by changing the function or base' };
const hex2 = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');

/** The packing of the row's extra, or null when the extra isn't a packed word. */
export function packingOf(side: Side, triplet: Triplet): Packing | null {
  const c = choicesFor(side, 'extra', { base: triplet.base, function: triplet.function });
  return c.kind === 'packed' ? c.packing : null;
}

// ---------------------------------------------------------------- part options

/** One operand half's options (codes 0-254), the long name without its "Operand A:" prefix. */
function operandOptions(part: Choices, decimalRows: boolean): PartOption[] {
  if (part.kind !== 'list') return [];
  return part.entries.map((e) => {
    // The row number in the long name follows the user's row-index setting; the label stays the device's hex
    const longName = decimalRows && e.reference?.kind === 'row' ? 'row ' + e.reference.index : e.longName;
    return { ...option(e.value, e.label, longName, e.help), group: operandOf(e.value).groupName };
  });
}

const byteOptions = (name: (n: number) => string, label: (n: number) => string, min = 0, max = 127): PartOption[] =>
  Array.from({ length: max - min + 1 }, (_, i) => option(min + i, label(min + i), name(min + i)));

const CACHE = new Map<string, PartOption[]>();
function cached(key: string, build: () => PartOption[]): PartOption[] {
  let o = CACHE.get(key);
  if (!o) { o = build(); CACHE.set(key, o); }
  return o;
}

/** The row's value added when the list lacks it (operand FF), labelled as the device reads it. */
function withValue(options: PartOption[], value: number, label: string, longName: string, note?: string, group = 'As read'): PartOption[] {
  if (value === EMPTY_KEY || options.some((o) => o.key === value)) return options;
  const extra = option(value, label, longName);
  return [...options, { ...extra, title: note ? extra.title + ' (' + note + ')' : extra.title, group }];
}

// ---------------------------------------------------------------- state

/**
 * The parts of the row's packed extra, each with its value and choices. `decimalRows`: the user's
 * row-index setting, for the long names of row operands.
 */
export function packedState(side: Side, triplet: Triplet, version: Version, decimalRows = false): PackedState | null {
  const packing = packingOf(side, triplet);
  if (!packing) return null;
  const empty = triplet.extra === EMPTY_KEY;
  const meaning = describeTriplet(side, triplet, version).extra;
  const note = meaning.note;
  const known = meaning.known && meaning.parts;

  if (packing === 'operands') {
    const c = choicesFor(side, 'extra', { base: triplet.base, function: triplet.function });
    const list = c.kind === 'packed' ? c.parts : [];
    // No "----" to pick in a half (Decision 31); an empty word shows it, disabled
    const codes = cached('operands|' + decimalRows, () => operandOptions(list[0], decimalRows));
    const base = empty ? [EMPTY_OPERAND, ...codes] : codes;
    const raw = empty ? [EMPTY_KEY, EMPTY_KEY] : unpackExtra('operands', triplet.extra);
    return {
      packing, note,
      parts: ['Operand A', 'Operand B'].map((name, i) => {
        const p = meaning.parts?.[i];
        const longName = p ? p.longName.replace(/^Operand [AB]: /, '') : 'code ' + raw[i];
        const group = raw[i] <= 255 ? operandOf(raw[i]).groupName : undefined;
        return { name, value: raw[i], shown: true, options: withValue(base, raw[i], p?.label ?? hex2(raw[i]), longName, note, group) };
      }),
    };
  }

  if (packing === 'i2c') {
    // The parts as the device reads them: an old-form value below 3.03 has address 31 (Decision 16)
    const values = empty ? [EMPTY_KEY, EMPTY_KEY]
      : known ? meaning.parts!.map((p) => p.value) : unpackExtra('i2c', triplet.extra);
    // The part ranges from the core, by version: no address 00 below 3.03 (Decision 30)
    const c = choicesFor(side, 'extra', { base: triplet.base, function: triplet.function, version });
    const range = (i: number) => {
      const p = c.kind === 'packed' ? c.parts[i] : undefined;
      return p && p.kind === 'range' ? { min: p.min, max: p.max } : { min: 0, max: 127 };
    };
    const a = range(0), pr = range(1);
    const address = cached('i2c-address|' + a.min + '-' + a.max,
      () => [EMPTY_PART, ...byteOptions((n) => 'I2C address ' + hex2(n), hex2, a.min, a.max)]);
    const port = cached('i2c-port|' + pr.min + '-' + pr.max, () => [EMPTY_PART, ...byteOptions((n) => 'Port ' + n, hex2, pr.min, pr.max)]);
    return {
      packing, note,
      parts: [
        { name: 'Address', value: values[0], shown: true, options: withValue(address, values[0], hex2(values[0]), 'I2C address ' + hex2(values[0])) },
        { name: 'Port', value: values[1], shown: true, options: withValue(port, values[1], hex2(values[1]), 'Port ' + values[1]) },
      ],
    };
  }

  // mccEvent: mode (LVL / EVT), controller, value (event mode only)
  const values = empty ? [EMPTY_KEY, EMPTY_KEY, EMPTY_KEY] : unpackExtra('mccEvent', triplet.extra);
  const mode = cached('mcc-mode', () => {
    const c = choicesFor(side, 'extra', { base: triplet.base, function: triplet.function });
    const modes = c.kind === 'packed' && c.parts[0].kind === 'list' ? c.parts[0].entries : [];
    return [EMPTY_PART, ...modes.map((e) => option(e.value, e.label, e.longName, e.help))];
  });
  const controller = cached('mcc-controller', () => [EMPTY_PART, ...byteOptions((n) => 'Controller ' + n, String)]);
  const value = cached('mcc-value', () => [EMPTY_PART, ...byteOptions((n) => 'Value ' + n, String)]);
  return {
    packing, note,
    parts: [
      { name: 'Mode', value: values[0], shown: true, options: mode },
      { name: 'Controller', value: values[1], shown: true, options: withValue(controller, values[1], String(values[1]), 'Controller ' + values[1]) },
      { name: 'Value', value: values[2], shown: values[0] === 1, options: withValue(value, values[2], String(values[2]), 'Value ' + values[2]) },
    ],
  };
}
