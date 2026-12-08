// The sentence a half reads as (plan 0004 steps 5 and 8, Decisions 9, 43, 45). The patterns are the
// editor's own (tools/gen-tables/sentences.json).

import { CALC_SENTENCES, SKIP_SENTENCES, HALF_SENTENCES, PORT_NAMES } from './tables/generated/tables.js';
import { describeTriplet, operandOf, unpackExtra, type Side, type Triplet, type Version, type TripletMeaning } from './lookup';
import { rangeNumber } from './fieldRules';
import { SOURCE_BASE, DESTINATION_BASE } from './bases';
import { EMPTY_KEY, ROW_COUNT } from './mapLayout';

const hex2 = (n: number) => n.toString(16).toUpperCase().padStart(2, '0');

/** An operand as the device's sentence names it. */
function operandName(code: number): string {
  const o = operandOf(code);
  if (o.kind === 'variable') return 'Var' + String.fromCharCode(65 + o.value!);
  if (o.kind === 'row') return 'Row' + hex2(o.value!);
  // the device's short name for the threshold is not known yet
  return o.kind === 'threshold' ? 'Threshold' : String(o.value);
}

/**
 * The chained value: on a source CALC the row above (row 00 takes row 45), on a destination CALC
 * the row's own source value, which the device's status line calls SRC (guide §4.2).
 */
function chained(side: Side, row: number | undefined): string {
  if (side === 'destination') return 'SRC';
  return row === undefined ? 'the row above' : 'RW' + hex2((row + ROW_COUNT - 1) % ROW_COUNT);
}

/**
 * The sentence of a half, e.g. "Add VarA + 100", "Midi NRPN #1235 TRS Channel 16"; CALC/SKIP
 * operands not set yet read A and B, any other value not set (or unknown) is left out. `row` (0-69)
 * names the chained row of the CALC functions that take one. Null for an empty or unknown base or
 * function.
 */
export function halfSentence(side: Side, triplet: Triplet, version: Version, row?: number): string | null {
  const meaning = describeTriplet(side, triplet, version);
  const set = (f: { known: boolean; empty: boolean }) => f.known && !f.empty;
  if (!set(meaning.base) || !set(meaning.function)) return null;
  const bases = side === 'source' ? SOURCE_BASE : DESTINATION_BASE;
  const patterns = triplet.base === bases.CALC ? CALC_SENTENCES : triplet.base === bases.SKIP ? SKIP_SENTENCES : null;
  if (!patterns) return filled(side, triplet, meaning);
  const pattern = patterns[triplet.function];
  if (!pattern) return null;
  const [a, b] = triplet.extra === EMPTY_KEY ? ['A', 'B'] : unpackExtra('operands', triplet.extra).map(operandName);
  const names: Record<string, string> = { A: a, B: b, C: chained(side, row) };
  return pattern.replace(/\{([ABC])\}/g, (_, key: string) => names[key]);
}

// ---------------------------------------------------------------- the other bases

/** The half's pattern with its values filled in; a [part] with a value not set is left out. */
function filled(side: Side, triplet: Triplet, meaning: TripletMeaning): string {
  const key = side + ':' + meaning.base.label;
  const x = meaning.extra;
  const extra = x.known && !x.empty ? x : null;
  const names: Record<string, string> = {
    fn: meaning.function.longName,
    x: extra?.longName.replace(/^Midi /, '') ?? '',
    port: portName(triplet.function),
  };
  if (side === 'source' && triplet.base === SOURCE_BASE.MIDI && extra) {
    // a selected note's label is its name and a group letter: 'C-5N'
    names.x = names.x.replace(/^Selected Midi Note (\d+)/, (_, n: string) => 'Note ' + n + ' (' + extra.label.slice(0, -1) + ')');
  }
  // SRC passes the row's own value on: the sentence says that already
  if (side === 'destination' && triplet.base === DESTINATION_BASE.SETV && extra?.label === 'SRC') names.x = '';
  const ref = meaning.function.reference;
  if (ref) names.ref = ref.kind === 'variable' ? 'Var' + String.fromCharCode(65 + ref.index) : 'Row' + hex2(ref.index);

  let pattern = HALF_SENTENCES[key] ?? HALF_SENTENCES.default;
  if (side === 'source' && triplet.base === SOURCE_BASE.MCC && extra?.parts) {
    const [event, controller, value] = unpackExtra('mccEvent', triplet.extra);
    names.n = String(controller);
    if (event) names.v = String(value);
  } else if (side === 'source' && triplet.base === SOURCE_BASE.NRPN) {
    if (extra) names.n = String(triplet.extra);
  } else if (side === 'destination' && triplet.base === DESTINATION_BASE.MCON) {
    const n = rangeNumber('mcon', triplet.extra);
    names.kind = n?.kind === 'nrpn' ? 'NRPN' : 'CC';
    if (n && n.kind !== 'pass') names.n = String(n.number);
  } else if (side === 'source' && triplet.base === SOURCE_BASE.VAR) {
    const n = rangeNumber('var', triplet.extra);
    if (n?.kind === 'value') { pattern = HALF_SENTENCES[key + ':set']; names.n = String(n.number); }
  } else if (side === 'destination' && triplet.base === DESTINATION_BASE.I2C && extra?.parts) {
    [names.a, names.p] = [extra.parts[0].label, String(extra.parts[1].value)];
  }
  const fill = (text: string) => text.replace(/\{(\w+)\}/g, (_, name: string) => names[name] ?? '');
  return fill(pattern.replace(/\[([^\]]*)\]/g, (_, part: string) =>
    [...part.matchAll(/\{(\w+)\}/g)].every(([, name]) => names[name]) ? fill(part) : ''));
}

/** The MIDI port and channel of a channel function: 0-15 TRS, 16-31 USB host, 32-47 USB device, 48 learn. */
function portName(fn: number): string {
  return fn < 48 ? PORT_NAMES[Math.floor(fn / 16)] + ' ' + (fn % 16 + 1) : PORT_NAMES[3];
}
