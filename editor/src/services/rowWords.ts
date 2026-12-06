/**
 * A row's stored words in the shapes the core's lookup takes, and the plain operand questions the
 * analyzers ask (plan 0002, steps 5b and 7a). Plain TypeScript in services/, so composables and
 * services share it. One triplet builder for the whole app; operand codes are
 * decoded by the core (operandOf), never here.
 */

import { ref } from 'vue';
import { operandOf, unpackExtra, EMPTY_KEY, type Operand, type Triplet } from '@/core';

/** One side of a row as the model (or its Vue-unwrapped form) holds it. */
export interface TripletView { type: { key: number }; function: { key: number }; extra: { keyOrValue: number } }

/** A side's three stored words. */
export const tripletOf = (side: TripletView): Triplet =>
  ({ base: side.type.key, function: side.function.key, extra: side.extra.keyOrValue });

/** A row's index and both triplets (describeRow, editorOnlyFields). */
export const rowTriplets = (row: { index: number; source: TripletView; destination: TripletView }) =>
  ({ index: row.index, source: tripletOf(row.source), destination: tripletOf(row.destination) });

/** A row number as the device shows it: two hex digits. */
export const hexRow = (n: number): string => n.toString(16).toUpperCase().padStart(2, '0');

/**
 * The row number as the user reads it: hex or decimal, from Settings → Row Index Format (plan 0003, Decision 16).
 * One formatter for the help line texts, undo descriptions and rowsText; EditorApp sets it from the setting.
 * hexRow stays the device's numbering where that is meant.
 */
// A Vue ref, so every computed and render that formats a row follows a change of the setting
const rowNumbersInHex = ref(true);
export const setRowNumberFormat = (asHex: boolean): void => { rowNumbersInHex.value = asHex; };
export const rowNumber = (n: number): string => (rowNumbersInHex.value ? hexRow(n) : String(n));

/** Rows named for an undo description: "row 0C", "rows 0C–0E" (one run), or "3 rows" (scattered). */
export function rowsText(indices: number[]): string {
  const sorted = [...indices].sort((a, b) => a - b);
  if (sorted.length === 0) return '0 rows';
  if (sorted.length === 1) return `row ${rowNumber(sorted[0])}`;
  const run = sorted.every((n, i) => i === 0 || n === sorted[i - 1] + 1);
  return run ? `rows ${rowNumber(sorted[0])}–${rowNumber(sorted[sorted.length - 1])}` : `${sorted.length} rows`;
}

/** The two operands of an operand-pair word, decoded by the core; null for the empty word. */
export function operandsOf(word: number): [Operand, Operand] | null {
  if (word === EMPTY_KEY) return null;
  const [a, b] = unpackExtra('operands', word);
  return [operandOf(a), operandOf(b)];
}

/** Both operands' values when both are constants (0-168), else null (variables, rows, threshold). */
export function constantOperands(word: number): [number, number] | null {
  const ops = operandsOf(word);
  if (!ops || ops.some((o) => o.kind !== 'constant' || o.value === null)) return null;
  return [ops[0].value!, ops[1].value!];
}

/** The variables (0-15 for A-P) an operand-pair word reads. */
export function operandVariables(word: number): number[] {
  return (operandsOf(word) ?? []).filter((o) => o.kind === 'variable' && o.value !== null).map((o) => o.value!);
}
