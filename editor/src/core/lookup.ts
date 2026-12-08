// The two questions the app asks about the lookup tables (plan 0002, Decisions 18 and 24):
// what does a row mean, and which values may a field take. Plain data in and out.

import { SOURCE_BASES, DESTINATION_BASES } from './tables/generated/tables.js';
import type { TableBase, TableEntry, TableExtras, TableFold, Packing, RangeRule } from './tables/types.js';
export type { RangeRule } from './tables/types.js';
import { isV303OrLater, EMPTY_KEY as EMPTY } from './mapLayout.js';
import { EMPTY_LABEL } from './bases.js';

export type Side = 'source' | 'destination';
export type FieldName = 'base' | 'function' | 'extra';
export type { Packing } from './tables/types.js';

/** A mapping's version (a Header fits as it is). */
export interface Version { majorVersion: number; minorVersion: number }
/** The three stored words of a source or destination, 0..0xFFFF each. */
export interface Triplet { base: number; function: number; extra: number }

export interface Reference { kind: 'variable' | 'row'; index: number }

/** One value of a lookup table. */
export interface Entry {
  value: number;
  /** The device's label, trailing spaces cut: 'PLSE', 'TC 1', 'START', '3RW'. */
  label: string;
  longName: string;
  help?: string;
  /** This value names a variable (0-15, A-P) or a mapping row (0-69). */
  reference?: Reference;
  /** The editor's own value, not on the device (Decision 12). */
  editorOnly?: true;
}

/** One part of a packed word: an operand, an I2C address or port, a controller or value. */
export interface PartMeaning extends Entry {
  /** Drawn inverted on the device (operand constants 9-168). */
  inverted?: true;
}

/** What one field of a row means. */
export interface FieldMeaning extends Entry {
  /** False for an unknown value: labelled B?/F?/E? and kept as read. */
  known: boolean;
  /** 0xFFFF, labelled ----. */
  empty: boolean;
  parts?: PartMeaning[];
  /** What the NerdSEQ does with this value on its own (converts it, reads it as something else). */
  note?: string;
}

export interface TripletMeaning { base: FieldMeaning; function: FieldMeaning; extra: FieldMeaning }
export interface RowMeaning { source: TripletMeaning; destination: TripletMeaning }

/** Which values a field may take: plain data (Decision 24). */
export type Choices =
  | { kind: 'list'; entries: Entry[] }
  | { kind: 'none' }
  /** min..max; `entries` are the values in it with a name of their own (VAR source 0 = SRC). */
  | { kind: 'range'; min: number; max: number; entries: Entry[]; rule?: RangeRule }
  | { kind: 'packed'; packing: Packing; parts: Choices[] };

const LETTERS = 'ABCDEFGHIJKLMNOP';
const hex = (n: number, width: number) => n.toString(16).toUpperCase().padStart(width, '0');

// ---------------------------------------------------------------- tables

const tables: Record<Side, TableBase[]> = { source: SOURCE_BASES, destination: DESTINATION_BASES };
const baseOf = (side: Side, base: number) => tables[side].find((b) => b.value === base);

function extrasOf(base: TableBase, fn: number): TableExtras {
  const x = base.extras;
  if (x.kind !== 'perFunction') return x;
  return x.groups.find((g) => g.functions.includes(fn))?.extras ?? { kind: 'none' };
}

// ---------------------------------------------------------------- describing

const known = (e: Entry, more: Partial<FieldMeaning> = {}): FieldMeaning => ({ ...e, known: true, empty: false, ...more });
const empty = (more: Partial<FieldMeaning> = {}): FieldMeaning =>
  ({ value: EMPTY, label: EMPTY_LABEL, longName: 'Empty', known: true, empty: true, ...more });
const unknown = (field: FieldName, value: number): FieldMeaning =>
  ({ value, label: (field === 'base' ? 'B' : field === 'function' ? 'F' : 'E') + '?' + value,
    longName: 'Unknown ' + field + ' ' + value, known: false, empty: false });

export function describeRow(row: { source: Triplet; destination: Triplet }, version: Version): RowMeaning {
  return { source: describeTriplet('source', row.source, version), destination: describeTriplet('destination', row.destination, version) };
}

export function describeTriplet(side: Side, triplet: Triplet, version: Version): TripletMeaning {
  const base = baseOf(side, triplet.base);
  const fnEntry = base?.functions.find((f) => f.value === triplet.function);
  return {
    base: triplet.base === EMPTY ? empty() : base
      ? known({ value: base.value, label: base.label, longName: base.longName }) : unknown('base', triplet.base),
    function: triplet.function === EMPTY ? empty() : fnEntry ? known(fnEntry) : unknown('function', triplet.function),
    extra: describeExtra(side, base, triplet, version),
  };
}

function describeExtra(side: Side, base: TableBase | undefined, t: Triplet, version: Version): FieldMeaning {
  const value = t.extra;
  if (value === EMPTY) {
    // Appendix A: an empty CV or ENV source extra is read as VAL
    if (side === 'source' && (t.base === 0 || t.base === 4) && base) return empty({ note: 'Read as VAL by the NerdSEQ' });
    return empty();
  }
  if (!base) return unknown('extra', value);
  const x = extrasOf(base, t.function);
  const fnEntry = base.functions.find((f) => f.value === t.function);
  if (x.kind === 'none' && fnEntry) {
    // The device ignores it and clamps it on the next edit (Appendix A, "A note on the extras")
    return { ...unknown('extra', value), note: 'Not used by ' + fnEntry.label + '; kept as read' };
  }
  // The device keeps it and clamps it on the next edit (Decision 19)
  const outOfRange = (): FieldMeaning => fnEntry
    ? { ...unknown('extra', value), note: 'Out of range for ' + fnEntry.label + '; kept until edited' }
    : unknown('extra', value);
  switch (x.kind) {
    case 'list': {
      const e = x.entries.find((e) => e.value === value);
      return e ? known(e) : outOfRange();
    }
    case 'range': {
      const e = x.entries.find((e) => e.value === value);
      if (e) return known(e);
      return value >= x.min && value <= x.max ? known(rangeEntry(x.rule, value)) : outOfRange();
    }
    case 'packed':
      return describePacked(x.packing, value, version);
    default:
      return unknown('extra', value);
  }
}

// Labels and long names below are written here, not generated: they follow Appendix A's wording
// for NRPN (line 1392), VAR (line 1407) and MCON (lines 1771-1772); a firmware re-run does not update them.
function rangeEntry(rule: RangeRule, value: number): Entry {
  switch (rule) {
    case 'nrpn':
      // four cells: from 1000 the number fills them and the device draws no # (device photo, plan 0004)
      return { value, label: value < 1000 ? '#' + String(value).padStart(3, ' ') : String(value), longName: 'Midi NRPN Controller ' + value };
    case 'var':
      return { value, label: '#' + hex(value - 1, 3), longName: 'Set Variable/Row to ' + (value - 1) + '/' + hex(value - 1, 3) };
    case 'mcon': {
      if (value < 128) return { value, label: '#' + String(value).padStart(3, ' '), longName: 'Midi Controller ' + value };
      const n = value - 128;
      return { value, label: n < 1000 ? 'N' + String(n).padStart(3, ' ') : String(n), longName: 'Midi NRPN Controller ' + n };
    }
  }
}

// ---- operands (Appendix A §4.1 operand table, lines 1510-1519; names written here, not generated)

export type OperandKind = 'constant' | 'threshold' | 'variable' | 'row';
/** The operand picker's categories (plan 0004 Decision 21). */
export type OperandGroup = 'variables' | 'rows' | 'nerdMenu' | 'constants';

/** What an operand code (one half of a CALC/SKIP extra) means: plain data (Decision 32). */
export interface Operand {
  code: number;
  kind: OperandKind;
  /** The constant's number, the variable's index (0-15, A-P) or the row's index (0-69); null for the threshold. */
  value: number | null;
  group: OperandGroup;
  groupName: string;
  /** The device's label: '=3', 'TH', 'VA', '00', 'A8'. */
  label: string;
  longName: string;
  /** Drawn inverted on the device (constants 9-168). */
  inverted?: true;
  reference?: Reference;
}

// in the order the picker lists them
const OPERAND_GROUP_NAMES: Record<OperandGroup, string> = {
  variables: 'Variables',
  rows: 'Rows',
  nerdMenu: 'Nerd menu',
  constants: 'Constants',
};
const THRESHOLD_HELP = 'The threshold set in the Nerd Menu, one value for the whole mapping';

/** Decodes an operand code 0-255. Throws naming the code outside that range. */
export function operandOf(code: number): Operand {
  if (!Number.isInteger(code) || code < 0 || code > 255) throw new Error('operand: ' + code + ' is out of range (0-255)');
  const op = (kind: OperandKind, value: number | null, group: OperandGroup, label: string, longName: string,
    more: Partial<Operand> = {}): Operand => ({ code, kind, value, group, groupName: OPERAND_GROUP_NAMES[group], label, longName, ...more });
  if (code <= 8) return op('constant', code, 'constants', '=' + code, 'constant ' + code);
  if (code === 9) return op('threshold', null, 'nerdMenu', 'TH', 'threshold (Nerd Menu)');
  if (code <= 25) {
    const i = code - 10;
    return op('variable', i, 'variables', 'V' + LETTERS[i], 'variable ' + LETTERS[i], { reference: { kind: 'variable', index: i } });
  }
  if (code <= 95) {
    const i = code - 26;
    return op('row', i, 'rows', hex(i, 2), 'row ' + hex(i, 2), { reference: { kind: 'row', index: i } });
  }
  // 96-254: constants 9-167, drawn inverted; 255 (never written by the device) reads as 168
  const n = code - 96 + 9;
  return op('constant', n, 'constants', hex(n, 2), 'constant ' + n, { inverted: true });
}

/** One side of a row as the model holds it, or any object of that shape (e.g. a Vue-unwrapped half). */
export interface TripletWordsView {
  type: { key: number };
  function: { key: number };
  extra: { keyOrValue: number };
}

/** A half's three stored words. */
export const tripletOf = (half: TripletWordsView): Triplet =>
  ({ base: half.type.key, function: half.function.key, extra: half.extra.keyOrValue });

/** The two operands of a CALC / SKIP extra; null for the empty field. */
export function operandPair(extra: number): [Operand, Operand] | null {
  if (extra === EMPTY) return null;
  const [a, b] = unpackExtra('operands', extra);
  return [operandOf(a), operandOf(b)];
}

function operand(code: number, which: 'A' | 'B'): PartMeaning {
  const o = operandOf(code);
  return { value: code, label: o.label, longName: 'Operand ' + which + ': ' + o.longName,
    ...(o.kind === 'threshold' ? { help: THRESHOLD_HELP } : {}),
    ...(o.reference ? { reference: o.reference } : {}), ...(o.inverted ? { inverted: o.inverted } : {}) };
}

/**
 * Decision 16 (corrected): an I2C extra in old form (high byte 00) in a mapping below 3.03 is read by
 * the NerdSEQ as address 31, for every function (Appendix A line 1790). Returns the packed word the
 * device uses (0x31pp), or null when the value is not in old form for that version.
 */
export function convertOldI2cExtra(value: number, version: Version): number | null {
  if (value === EMPTY || value >> 8 !== 0 || isV303OrLater(version.majorVersion, version.minorVersion)) return null;
  return (OLD_FORM_I2C_ADDRESS << 8) | value;
}
const OLD_FORM_I2C_ADDRESS = 0x31;

/**
 * The I2C address a newly set I2C destination extra gets (Appendix A, DST 6 extras note): 0x41 for
 * AESC/BESC (functions 8-9), 0x31 otherwise. No version: an edit always writes the packed form
 * (Decision 5), and the device converts only a high byte of 00, so a packed 31pp is address 31 everywhere.
 */
export function defaultI2cAddress(fn: number): number {
  return fn === 8 || fn === 9 ? ESCO_I2C_ADDRESS : DEFAULT_I2C_ADDRESS;
}
const DEFAULT_I2C_ADDRESS = 0x31;
const ESCO_I2C_ADDRESS = 0x41;

// I2C: Appendix A lines 1787-1790 and Decision 16; MIDI CC event word: lines 1366-1373. Names written here.
function describePacked(packing: Packing, value: number, version: Version): FieldMeaning {
  if (packing === 'operands') {
    const [a, b] = unpackExtra('operands', value);
    const parts = [operand(a, 'A'), operand(b, 'B')];
    const note = a === 0xff || b === 0xff
      ? 'FF is constant 168 on the NerdSEQ (the old editor wrote FF for an empty operand)' : undefined;
    return { value, label: parts[0].label + parts[1].label, longName: parts.map((p) => p.longName).join(', '),
      parts, known: true, empty: false, ...(note ? { note } : {}) };
  }
  if (packing === 'i2c') {
    const converted = convertOldI2cExtra(value, version);
    const [address, port] = unpackExtra('i2c', converted ?? value);
    if (address > 127 || port > 127) return unknown('extra', value);
    const note = converted === null ? undefined
      : 'Old form: converted by the NerdSEQ when loading (address ' + hex(address, 2) + ')';
    const parts: PartMeaning[] = [
      { value: address, label: hex(address, 2), longName: 'I2C address ' + hex(address, 2) },
      { value: port, label: hex(port, 2), longName: 'Port ' + port },
    ];
    return { value, label: parts[0].label + '|' + parts[1].label, longName: 'I2C address ' + hex(address, 2) + ', port ' + port,
      parts, known: true, empty: false, ...(note ? { note } : {}) };
  }
  // mccEvent
  const [event, cc, v] = unpackExtra('mccEvent', value);
  if (!event) {
    if (value > 127) return unknown('extra', value);
    return { value, label: '#' + String(cc).padStart(3, ' '), longName: 'Level: Midi Controller ' + cc, known: true, empty: false,
      parts: [{ value: 0, label: 'LVL', longName: 'Level' }, { value: cc, label: String(cc), longName: 'Controller ' + cc }] };
  }
  if (v > 127) return unknown('extra', value);
  return { value, label: hex(cc, 2) + hex(v, 2), longName: 'Event: Midi Controller ' + cc + ', value ' + v, known: true, empty: false,
    parts: [{ value: 1, label: 'EVT', longName: 'Event' }, { value: cc, label: hex(cc, 2), longName: 'Controller ' + cc },
      { value: v, label: hex(v, 2), longName: 'Value ' + v }] };
}

// ---------------------------------------------------------------- packing

const PART_NAMES: Record<Packing, string[]> = {
  operands: ['operand A', 'operand B'],
  i2c: ['I2C address', 'I2C port'],
  mccEvent: ['event flag', 'controller', 'value'],
};
// Operand halves take 255 so that an FF read from a file can be passed back unchanged (Decision 13);
// I2C address and port, MIDI CC controller and value are 0-127 (Appendix A lines 1369, 1787).
const PART_MAX: Record<Packing, number[]> = { operands: [255, 255], i2c: [127, 127], mccEvent: [1, 127, 127] };

/** Packs the parts of an extra into its word. Throws naming the part for a part out of range. */
export function packExtra(packing: Packing, parts: number[]): number {
  const names = PART_NAMES[packing];
  if (parts.length !== names.length) throw new Error(packing + ': expected ' + names.length + ' parts, got ' + parts.length);
  parts.forEach((p, i) => {
    if (!Number.isInteger(p) || p < 0 || p > PART_MAX[packing][i]) throw new Error(names[i] + ': ' + p + ' is out of range (0-' + PART_MAX[packing][i] + ')');
  });
  if (packing === 'mccEvent') return parts[0] ? 0x8000 | (parts[1] << 8) | parts[2] : parts[1];
  if (packing === 'operands' && parts[0] === 0xff && parts[1] === 0xff) throw new Error('operands: FF|FF is the empty field');
  return (parts[0] << 8) | parts[1];
}

/** The parts of a packed extra: operands [A, B], i2c [address, port], mccEvent [event 0/1, controller, value]. */
export function unpackExtra(packing: Packing, value: number): number[] {
  if (packing === 'mccEvent') return value & 0x8000 ? [1, (value >> 8) & 0x7f, value & 0xff] : [0, value, 0];
  return [(value >> 8) & 0xff, value & 0xff];
}

// ---------------------------------------------------------------- choices

const OPERAND_CHOICES: Choices = { kind: 'list', entries: Array.from({ length: 255 }, (_, code) => {
  const { inverted: _inv, ...e } = operand(code, 'A');
  return { ...e, longName: e.longName.replace('Operand A: ', '') };
}) };
/**
 * The operands of a CALC / SKIP half in the picker's categories, each in code order (constants 0-8,
 * then 9-167). FF (never written by the device) is not offered.
 */
export function operandGroups(): { group: OperandGroup; name: string; entries: Entry[] }[] {
  const entries = (OPERAND_CHOICES as Extract<Choices, { kind: 'list' }>).entries;
  return (Object.keys(OPERAND_GROUP_NAMES) as OperandGroup[]).map((group) => ({
    group, name: OPERAND_GROUP_NAMES[group], entries: entries.filter((e) => operandOf(e.value).group === group).map(copy),
  }));
}

const BYTE_RANGE: Choices = { kind: 'range', min: 0, max: 127, entries: [] };
const PACKED_PARTS: Record<Packing, Choices[]> = {
  operands: [OPERAND_CHOICES, OPERAND_CHOICES],
  i2c: [BYTE_RANGE, BYTE_RANGE],
  mccEvent: [{ kind: 'list', entries: [{ value: 0, label: 'LVL', longName: 'Level' }, { value: 1, label: 'EVT', longName: 'Event' }] },
    BYTE_RANGE, BYTE_RANGE],
};

/**
 * Which values a field may take, given the base (and for an extra, the function) before it. With the
 * mapping's version, a version below 3.03 leaves I2C address 00 out (Decision 30: the device would read 31).
 */
export function choicesFor(side: Side, field: FieldName, context: { base?: number; function?: number; version?: Version }): Choices {
  if (field === 'base') {
    return { kind: 'list', entries: tables[side].map((b) => ({ value: b.value, label: b.label, longName: b.longName })) };
  }
  const base = context.base === undefined ? undefined : baseOf(side, context.base);
  if (!base) return { kind: 'none' };
  if (field === 'function') return { kind: 'list', entries: base.functions.map(copy) };
  const x = extrasOf(base, context.function ?? EMPTY);
  switch (x.kind) {
    case 'list': return { kind: 'list', entries: x.entries.map(copy) };
    case 'range': return { kind: 'range', min: x.min, max: x.max, entries: x.entries.map(copy), rule: x.rule };
    case 'packed': {
      const parts = PACKED_PARTS[x.packing].map(copyChoices);
      if (x.packing === 'i2c' && context.version && !isV303OrLater(context.version.majorVersion, context.version.minorVersion)) {
        parts[0] = { kind: 'range', min: 1, max: 127, entries: [] };
      }
      return { kind: 'packed', packing: x.packing, parts };
    }
    default: return { kind: 'none' };
  }
}

/** A run of a long list that the field picker shows as one entry to open: its first and last value. */
export type ListFold = TableFold;

/**
 * How a long list folds, by Appendix A's ranges (plan 0004, Decisions 23, 56): the folds of the list
 * `choicesFor` gives for the same field, in list order; entries outside every fold stay loose. Null
 * for a flat list: no longer than the Destination base list, without ranges, one range over the
 * whole list, or no list at all.
 */
export function listFolds(side: Side, field: FieldName, context: { base?: number; function?: number }): ListFold[] | null {
  const base = context.base === undefined ? undefined : baseOf(side, context.base);
  if (!base || field === 'base') return null;
  const x = field === 'extra' ? extrasOf(base, context.function ?? EMPTY) : null;
  const list = x === null ? { entries: base.functions, folds: base.functionFolds } : x.kind === 'list' ? x : null;
  if (!list?.folds || list.entries.length <= tables.destination.length) return null;
  const [first, ...more] = list.folds;
  if (!more.length && first.first === list.entries[0].value && first.last === list.entries[list.entries.length - 1].value) return null;
  return list.folds.map((f) => ({ ...f }));
}

const copy = (e: TableEntry): Entry => ({ ...e });
/** A fresh copy, so a caller changing it changes no later answer. */
const copyChoices = (c: Choices): Choices =>
  c.kind === 'list' ? { kind: 'list', entries: c.entries.map(copy) }
    : c.kind === 'range' ? { ...c, entries: c.entries.map(copy) }
      : c.kind === 'packed' ? { ...c, parts: c.parts.map(copyChoices) } : { ...c };
