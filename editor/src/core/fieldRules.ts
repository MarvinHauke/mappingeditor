/**
 * Rules that turn a value into a stored word (plan 0002, Decisions 19, 29, 32, 33): MIDI learn, the
 * range words (MCON, NRPN, VAR) and the device's clamp of an out-of-range extra. Plain data in and out.
 */

import {
  choicesFor, packExtra, unpackExtra, convertOldI2cExtra,
  type Side, type Triplet, type Version, type RangeRule,
} from './lookup';
import { cellText } from './cellText';
import { SOURCE_BASE, DESTINATION_BASE } from './bases';
import { EMPTY_KEY } from './mapLayout';

// ---------------------------------------------------------------- range words

/** A range extra as a number: MCON controller or NRPN, NRPN source number, VAR value or SRC (pass). */
export type RangeNumber =
  | { kind: 'controller'; number: number }
  | { kind: 'nrpn'; number: number }
  | { kind: 'value'; number: number }
  | { kind: 'pass' };
type NumberKind = Exclude<RangeNumber['kind'], 'pass'>;

// Appendix A: MCON 0-127 controller, 128-10127 NRPN 0-9999 (line 1772); NRPN source 0-9999 (line 1392);
// VAR source 0 = SRC, 1-4096 = value 0-4095 (line 1407).
const RULES: Record<RangeRule, Partial<Record<NumberKind, { offset: number; max: number; name: string }>> & { pass?: true }> = {
  mcon: { controller: { offset: 0, max: 127, name: 'MIDI CC controller' }, nrpn: { offset: 128, max: 9999, name: 'MIDI CC NRPN' } },
  nrpn: { nrpn: { offset: 0, max: 9999, name: 'NRPN source number' } },
  var: { value: { offset: 1, max: 4095, name: 'VAR source value' }, pass: true },
};

function ruleFor(rule: RangeRule, kind: RangeNumber['kind']) {
  const r = RULES[rule];
  if (!r) throw new Error('range rule ' + rule + ' is unknown');
  if (kind === 'pass') {
    if (!r.pass) throw new Error(rule + ' extra: has no pass (SRC) value');
    return null;
  }
  const k = r[kind];
  if (!k) throw new Error(rule + ' extra: has no ' + kind + ' number');
  return k;
}

/** The lowest and highest number of a kind: MCON controller 0-127, NRPN 0-9999, VAR value 0-4095. Throws for a kind the rule lacks. */
export function rangeLimits(rule: RangeRule, kind: NumberKind): { min: number; max: number } {
  return { min: 0, max: ruleFor(rule, kind)!.max };
}

/**
 * The stored word for a range number. Throws naming the field for a number out of range, unless
 * `clamp` brings it into range (the app's number inputs); throws for a kind the rule lacks.
 */
export function rangeWord(rule: RangeRule, n: RangeNumber, opts: { clamp?: boolean } = {}): number {
  const k = ruleFor(rule, n.kind);
  if (!k || n.kind === 'pass') return 0;
  let v = Math.round(n.number);
  if (!Number.isFinite(v)) throw new Error(k.name + ': ' + n.number + ' is not a number');
  if (opts.clamp) v = Math.max(0, Math.min(k.max, v));
  else if (v !== n.number || v < 0 || v > k.max) throw new Error(k.name + ': ' + n.number + ' is out of range (0-' + k.max + ')');
  return v + k.offset;
}

/** The number a stored range word holds, or null for an empty word or one outside the rule. */
export function rangeNumber(rule: RangeRule, word: number): RangeNumber | null {
  if (word === EMPTY_KEY || !Number.isInteger(word) || word < 0) return null;
  if (rule === 'var' && word === 0) return { kind: 'pass' };
  // the kind with the highest offset at or below the word
  const kinds = (Object.keys(RULES[rule]) as (NumberKind | 'pass')[]).filter((k): k is NumberKind => k !== 'pass')
    .map((kind) => ({ kind, ...RULES[rule][kind]! })).sort((a, b) => b.offset - a.offset);
  const k = kinds.find((k) => word >= k.offset);
  if (!k || word - k.offset > k.max) return null;
  return { kind: k.kind, number: word - k.offset } as RangeNumber;
}

// ---------------------------------------------------------------- the number box

/** What the number box of a number extra takes (plan 0004 step 3). */
export interface NumberBox {
  /** The decimals that can be typed. */
  min: number;
  max: number;
  /** MIDI CC destination: a number up to this is a controller, above it (or after N) an NRPN. */
  controllerMax?: number;
  /** VAR source: also takes SRC. */
  takesSrc?: true;
  /** The cell draws the number in hex (VAR source); false: in decimal. */
  hex: boolean;
  /** The current value as it would be typed ('42', 'SRC', 'N5'); '' for an empty or unknown word. */
  text: string;
}

const BOX_NAMES: Record<RangeRule, string> = {
  nrpn: 'NRPN source number', var: 'VAR source value', mcon: 'MIDI CC controller or NRPN',
};

function boxRule(side: Side, triplet: Triplet): RangeRule | null {
  const c = choicesFor(side, 'extra', { base: triplet.base, function: triplet.function });
  return c.kind === 'range' ? c.rule ?? null : null;
}

/** The number box for the triplet's extra, or null when the extra is not a number. */
export function numberBox(side: Side, triplet: Triplet): NumberBox | null {
  const rule = boxRule(side, triplet);
  if (!rule) return null;
  const n = rangeNumber(rule, triplet.extra);
  const { min, max } = rangeLimits(rule, rule === 'var' ? 'value' : 'nrpn');
  const controllerMax = rule === 'mcon' ? rangeLimits(rule, 'controller').max : undefined;
  const text = !n ? '' : n.kind === 'pass' ? 'SRC'
    : n.kind === 'nrpn' && controllerMax !== undefined && n.number <= controllerMax ? 'N' + n.number : String(n.number);
  return { min, max, hex: rule === 'var', ...(controllerMax !== undefined ? { controllerMax } : {}), ...(rule === 'var' ? { takesSrc: true as const } : {}), text };
}

/**
 * What typing `text` into the number box stores: the extra word, and the cell as it will be drawn.
 * Decimal digits; SRC for a VAR source; N before an NRPN of a MIDI CC destination. Throws naming the
 * field and its range for anything else, or when the extra is not a number. An empty box is refused
 * too: the app should read it as no change, not show the error.
 */
export function typedExtra(side: Side, triplet: Triplet, version: Version, text: string): { word: number; cell: string } {
  const box = numberBox(side, triplet);
  const rule = boxRule(side, triplet);
  if (!box || !rule) throw new Error(side + ' extra of base ' + triplet.base + ' function ' + triplet.function + ' is not a number extra');
  const typed = text.trim().toUpperCase();
  const parts = /^(N?)(\d+)$/.exec(typed);
  let word: number;
  if (box.takesSrc && typed === 'SRC') {
    word = rangeWord(rule, { kind: 'pass' });
  } else if (parts && (!parts[1] || rule === 'mcon')) {
    const number = Number(parts[2]);
    const kind = rule === 'var' ? 'value'
      : rule === 'nrpn' || parts[1] || number > box.controllerMax! ? 'nrpn' : 'controller';
    word = rangeWord(rule, { kind, number });
  } else {
    throw new Error(BOX_NAMES[rule] + ': "' + text + '" is not a number (' + box.min + '-' + box.max + (box.takesSrc ? ', or SRC' : '') + ')');
  }
  return { word, cell: cellText(side, 'extra', { ...triplet, extra: word }, version).text };
}

// ---------------------------------------------------------------- MIDI learn

/** A received MIDI message; useMidi's ParsedMidiMessage fits as it is. */
export interface LearnMessage {
  type: string;
  /** 0-15 */
  channel: number;
  note?: number;
  cc?: number;
  value?: number;
  nrpn?: number;
}
/** The MIDI port a learn listens on: TRS (functions 0-15), USB host (16-31), USB device (32-47). */
export type MidiPort = 'trs' | 'host' | 'device';
const PORT_OFFSET: Record<MidiPort, number> = { trs: 0, host: 16, device: 32 };

// Decision 33 (a reading of Appendix A line 1344, not yet tested on the device): a MIDI source learn
// sets the note in the cell's per-note group; any other extra is kept and only the channel learned.
const NOTE_GROUPS = [6, 126, 246]; // Selected note On/Off, Velocity, Aftertouch: 120 notes each
function learnedNoteExtra(extra: number, note: number): number {
  const start = NOTE_GROUPS.find((s) => extra >= s && extra < s + 120);
  return start === undefined || note > 119 ? extra : start + note;
}

/**
 * What a MIDI learn writes into the cell: the function (channel on `port`) and the extra.
 * MCON destination: CC n = n, NRPN n = 128 + n (Decision 29). MCC source: an empty or level cell
 * learns the controller, an event cell controller and value (Appendix A line 1374). NRPN source: the
 * NRPN number. MIDI source: Decision 33. Null when the message does not fit the cell (keep listening);
 * throws for a base that does not learn.
 */
export function learnedExtra(side: Side, triplet: Triplet, msg: LearnMessage, port: MidiPort = 'trs'): { function: number; extra: number } | null {
  const fn = msg.channel + PORT_OFFSET[port];
  const done = (extra: number | undefined) => (extra === undefined ? null : { function: fn, extra });
  const ok = (n: number | undefined, max: number) => (n !== undefined && Number.isInteger(n) && n >= 0 && n <= max ? n : undefined);
  if (side === 'destination' && triplet.base === DESTINATION_BASE.MCON) {
    if (msg.type === 'cc') return done(ok(msg.cc, 127));
    if (msg.type === 'nrpn') { const n = ok(msg.nrpn, 9999); return done(n === undefined ? n : rangeWord('mcon', { kind: 'nrpn', number: n })); }
    return null;
  }
  if (side === 'source') {
    switch (triplet.base) {
      case SOURCE_BASE.MCC: {
        if (msg.type !== 'cc') return null;
        const cc = ok(msg.cc, 127);
        if (cc === undefined) return null;
        const event = triplet.extra !== EMPTY_KEY && (triplet.extra & 0x8000) !== 0;
        if (!event) return done(packExtra('mccEvent', [0, cc, 0]));
        const v = ok(msg.value, 127);
        return done(v === undefined ? v : packExtra('mccEvent', [1, cc, v]));
      }
      case SOURCE_BASE.NRPN:
        return msg.type === 'nrpn' ? done(ok(msg.nrpn, 9999)) : null;
      case SOURCE_BASE.MIDI: {
        if (msg.type !== 'note') return null;
        const note = ok(msg.note, 127);
        if (note === undefined) return null;
        return done(triplet.extra === EMPTY_KEY ? EMPTY_KEY : learnedNoteExtra(triplet.extra, note));
      }
    }
  }
  const label = Object.entries(side === 'source' ? SOURCE_BASE : DESTINATION_BASE).find(([, v]) => v === triplet.base)?.[0];
  throw new Error(side + ' base ' + (label ?? triplet.base) + ' does not learn MIDI');
}

// ---------------------------------------------------------------- the device's clamp

/**
 * The extra as the device has it when the user starts editing the extra field (Decision 19,
 * Appendix A line 1243: an out-of-range extra is clamped the first time that field is edited; a
 * function change keeps it). A list or range extra is clamped into min..max (every list runs 0..n);
 * packed parts at 127 (an old-form I2C word below 3.03 converted, as an edit writes it); operands
 * never. Empty, a function that takes no extra, or an unknown base or function: kept as read.
 */
export function fitExtra(side: Side, triplet: Triplet, version: Version): number {
  const x = triplet.extra;
  if (x === EMPTY_KEY) return x;
  const fns = choicesFor(side, 'function', { base: triplet.base });
  if (fns.kind !== 'list' || !fns.entries.some((f) => f.value === triplet.function)) return x;
  const c = choicesFor(side, 'extra', { base: triplet.base, function: triplet.function });
  switch (c.kind) {
    case 'list': {
      if (!c.entries.length) return x;
      const values = c.entries.map((e) => e.value);
      return Math.max(Math.min(...values), Math.min(Math.max(...values), x));
    }
    case 'range':
      return Math.max(c.min, Math.min(c.max, x));
    case 'packed': {
      const clamp = (n: number) => Math.min(127, n);
      if (c.packing === 'i2c') return packExtra('i2c', unpackExtra('i2c', convertOldI2cExtra(x, version) ?? x).map(clamp));
      if (c.packing === 'mccEvent') {
        const [event, cc, v] = unpackExtra('mccEvent', x);
        return packExtra('mccEvent', [event, clamp(cc), event ? clamp(v) : 0]);
      }
      return x;
    }
    default:
      return x;
  }
}
