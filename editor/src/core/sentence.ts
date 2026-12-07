// The sentence a CALC or SKIP half reads as (plan 0004 step 5, Decisions 9, 43, 45). The patterns
// are the editor's own (tools/gen-tables/sentences.json). Step 8 adds the other bases.

import { CALC_SENTENCES, SKIP_SENTENCES } from './tables/generated/tables.js';
import { operandOf, unpackExtra, type Side, type Triplet, type Version } from './lookup';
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
 * The sentence of a CALC or SKIP half, e.g. "Add VarA + 100", "Skip 2 rows if Row01<=1"; operands
 * not set yet read A and B. `row` (0-69) names the chained row of the functions that take one.
 * Null for any other base, or an empty or unknown function.
 */
export function halfSentence(side: Side, triplet: Triplet, _version: Version, row?: number): string | null {
  const bases = side === 'source' ? SOURCE_BASE : DESTINATION_BASE;
  const patterns = triplet.base === bases.CALC ? CALC_SENTENCES : triplet.base === bases.SKIP ? SKIP_SENTENCES : null;
  const pattern = patterns?.[triplet.function];
  if (!pattern) return null;
  const [a, b] = triplet.extra === EMPTY_KEY ? ['A', 'B'] : unpackExtra('operands', triplet.extra).map(operandName);
  const names: Record<string, string> = { A: a, B: b, C: chained(side, row) };
  return pattern.replace(/\{([ABC])\}/g, (_, key: string) => names[key]);
}
