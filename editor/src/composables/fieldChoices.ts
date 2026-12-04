/**
 * The table's drop-down choices and the labels a picked value gets, both from the core's lookup
 * (plan 0002, step 4; Decisions 18 and 24). Plain TypeScript, no Vue: the template asks it per row.
 *
 * An option keeps the shape the extra components took (key, abbr, description: the device's label
 * and its long name) and adds its text "LABEL  long name" and tooltip (Decision 26). A value a row holds that the tables don't offer (an
 * unknown value, `F?9`) is added to its list, so the field shows it instead of going blank.
 */

import {
  choicesFor, describeTriplet, defaultI2cAddress, EMPTY_KEY,
  type Choices, type Entry, type FieldName, type Side, type Triplet, type Version,
} from '@/core';

export interface FieldOption {
  key: number;
  /** The device's label: `PLSE`, `3RW`, `F?9`. */
  abbr: string;
  /** The long name. */
  description: string;
  /** The option's text: the device label first, so it survives a cut cell (plan 0002 Decision 26). */
  text: string;
  /** The option's tooltip: the long name and, where the tables have one, the help text. */
  title: string;
  /** A value the tables don't contain, kept as read. */
  unknown?: true;
}

/** The labels of a source or destination, as the row model stores them. */
export interface TripletLabels {
  typeKey: number; typeAbbr: string; typeDesc: string;
  funcKey: number; funcAbbr: string; funcDesc: string;
  extraKey: number; extraAbbr: string; extraDesc: string;
}

/** An empty field's label and text, as the reader stores them (kept here: dataModel.ts goes in step 7). */
const EMPTY_LABEL = '----';
const EMPTY_DESCRIPTION = '----';

/** Ranges above this size get no drop-down (NRPN 0-9999, VAR 0-4096, MCON 0-10127 have their own editors). */
const MAX_RANGE_OPTIONS = 256;
/** The plain byte values a packed extra offers until its own editor comes (plan 0002, step 5). */
const BYTE_VALUES = Array.from({ length: 128 }, (_, i) => i);

/** Between label and long name; non-breaking, since an option's text collapses plain spaces. */
const SEPARATOR = '\u00a0\u00a0';

/** An option labelled "LABEL  long name" (Decision 26); the empty field reads just `----`. */
function option(key: number, label: string, longName: string, help?: string): FieldOption {
  const empty = key === EMPTY_KEY;
  return {
    key, abbr: label, description: longName,
    text: empty ? EMPTY_LABEL : label + SEPARATOR + longName,
    title: empty ? EMPTY_DESCRIPTION : help ? longName + ': ' + help : longName,
  };
}

const EMPTY_OPTION: FieldOption = option(EMPTY_KEY, EMPTY_LABEL, EMPTY_DESCRIPTION);
const toOption = (e: Entry): FieldOption => option(e.value, e.label, e.longName, e.help);

// The lists only change with base and function (and the version, for I2C labels): computed once each
const cache = new Map<string, FieldOption[]>();
function cached(key: string, build: () => FieldOption[]): FieldOption[] {
  let options = cache.get(key);
  if (!options) { options = build(); cache.set(key, options); }
  return options;
}

/** Each value labelled as the row would describe it (range rules, packed words). */
function described(side: Side, triplet: Triplet, version: Version, values: number[]): FieldOption[] {
  return values.map((extra) => {
    const m = describeTriplet(side, { ...triplet, extra }, version).extra;
    return option(extra, m.label, m.longName, m.help);
  });
}

/**
 * The address byte the I2C port list is built at: the row's own; an empty extra gets the default
 * address (31, 41 for ES.CO functions 8-9; plan 0002 Decision 5), whatever the mapping's version.
 */
function i2cAddress(triplet: Triplet): number {
  return triplet.extra === EMPTY_KEY ? defaultI2cAddress(triplet.function) : (triplet.extra >> 8) & 0x7f;
}

function extraList(side: Side, triplet: Triplet, version: Version, choices: Choices): FieldOption[] {
  switch (choices.kind) {
    case 'list':
      return choices.entries.map(toOption);
    case 'range':
      if (choices.max - choices.min + 1 > MAX_RANGE_OPTIONS) return [];
      return described(side, triplet, version, Array.from({ length: choices.max - choices.min + 1 }, (_, i) => choices.min + i));
    case 'packed':
      // Kept as before step 5: MIDI CC level controllers 0-127; I2C ports 0-127 at the row's address
      if (choices.packing === 'mccEvent') return described(side, triplet, version, BYTE_VALUES);
      if (choices.packing === 'i2c') {
        const address = i2cAddress(triplet);
        return described(side, triplet, version, BYTE_VALUES.map((port) => (address << 8) | port));
      }
      return [];
    default:
      return [];
  }
}

/** The row's own value, added when the list lacks it, labelled by the lookup (`F?9`). */
function withCurrent(options: FieldOption[], side: Side, field: FieldName, triplet: Triplet, version: Version): FieldOption[] {
  const value = triplet[field];
  if (value === EMPTY_KEY || options.some((o) => o.key === value)) return options;
  const m = describeTriplet(side, triplet, version)[field];
  return [...options, { ...option(value, m.label, m.longName, m.help), ...(m.known ? {} : { unknown: true as const }) }];
}

// choicesFor copies its lists on every call; the table asks per row and render
const choicesCache = new Map<string, Choices>();
function extraChoices(side: Side, triplet: Triplet): Choices {
  const key = side + '|' + triplet.base + '|' + triplet.function;
  let choices = choicesCache.get(key);
  if (!choices) {
    choices = choicesFor(side, 'extra', { base: triplet.base, function: triplet.function });
    choicesCache.set(key, choices);
  }
  return choices;
}

const versionKey = (v: Version) => v.majorVersion + '.' + v.minorVersion;

/** The base choices: empty, then every base of the side. */
export function baseOptions(side: Side, triplet: Triplet, version: Version): FieldOption[] {
  const list = cached(side + '|base', () => {
    const c = choicesFor(side, 'base', {});
    return [EMPTY_OPTION, ...(c.kind === 'list' ? c.entries.map(toOption) : [])];
  });
  return withCurrent(list, side, 'base', triplet, version);
}

/** The function choices of the row's base: empty, then the base's functions. */
export function functionOptions(side: Side, triplet: Triplet, version: Version): FieldOption[] {
  const list = cached(side + '|function|' + triplet.base, () => {
    const c = choicesFor(side, 'function', { base: triplet.base });
    return [EMPTY_OPTION, ...(c.kind === 'list' ? c.entries.map(toOption) : [])];
  });
  return withCurrent(list, side, 'function', triplet, version);
}

/**
 * The extra choices of the row's base and function: empty, then the values. Packed words whose
 * editor is still to come offer plain values (see extraList); an I2C list depends on the address.
 */
export function extraOptions(side: Side, triplet: Triplet, version: Version): FieldOption[] {
  const choices = extraChoices(side, triplet);
  const address = choices.kind === 'packed' && choices.packing === 'i2c' ? i2cAddress(triplet) : 0;
  const key = [side, 'extra', triplet.base, triplet.function, versionKey(version), address].join('|');
  const list = cached(key, () => [EMPTY_OPTION, ...extraList(side, triplet, version, choices)]);
  return withCurrent(list, side, 'extra', triplet, version);
}

/** MIDI controllers 0-127 for the MIDI CC destination's list (its NRPN numbers have an input). */
export function controllerOptions(triplet: Triplet, version: Version): FieldOption[] {
  const list = cached('mcon|' + triplet.base + '|' + triplet.function,
    () => [EMPTY_OPTION, ...described('destination', triplet, version, BYTE_VALUES)]);
  return withCurrent(list, 'destination', 'extra', triplet, version);
}

/**
 * The labels the row model stores for a triplet, from the lookup, so a row edited in the app reads
 * as the same row loaded from a file (an empty field keeps the editor's `----`, as the reader does).
 */
export function tripletLabels(side: Side, triplet: Triplet, version: Version): TripletLabels {
  const m = describeTriplet(side, triplet, version);
  const desc = (f: { empty: boolean; longName: string }) => (f.empty ? EMPTY_DESCRIPTION : f.longName);
  return {
    typeKey: triplet.base, typeAbbr: m.base.label, typeDesc: desc(m.base),
    funcKey: triplet.function, funcAbbr: m.function.label, funcDesc: desc(m.function),
    extraKey: triplet.extra, extraAbbr: m.extra.label, extraDesc: desc(m.extra),
  };
}
