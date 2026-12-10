/**
 * A row's stored words in the shapes the core's lookup takes, and the plain operand questions the
 * analyzers ask (plan 0002, steps 5b and 7a). Plain TypeScript in services/, so composables and
 * services share it. One triplet builder for the whole app; operand codes are
 * decoded by the core (operandOf), never here.
 */

import { ref } from 'vue';
import { operandOf, unpackExtra, hexRow, tripletOf, EMPTY_KEY, type Operand, type TripletWordsView } from '@/core';

export { hexRow, tripletOf };
/** One side of a row as the model (or its Vue-unwrapped form) holds it. */
export type TripletView = TripletWordsView;

/** A row's index and both triplets (describeRow, editorOnlyFields). */
export const rowTriplets = (row: { index: number; source: TripletView; destination: TripletView }) =>
  ({ index: row.index, source: tripletOf(row.source), destination: tripletOf(row.destination) });

/**
 * The row number as the user reads it: hex or decimal, from Settings → Row Index Format (plan 0003, Decision 16).
 * One formatter for the help line texts, undo descriptions and rowsText; EditorApp sets it from the setting.
 * hexRow stays the device's numbering where that is meant.
 */
// A Vue ref, so every computed and render that formats a row follows a change of the setting
const rowNumbersInHex = ref(true);
export const setRowNumberFormat = (asHex: boolean): void => { rowNumbersInHex.value = asHex; };
export const rowNumber = (n: number): string => (rowNumbersInHex.value ? hexRow(n) : String(n));

/**
 * Labels that are stored (an undo step's text) keep row indices, not row numbers: {{n:12}} is one
 * row, {{rows:12,13}} the words of rowsText. resolveRows writes them in the current Row Index
 * Format when the label is shown; a stored label without tokens is shown as it is.
 */
export const rowLabel = (n: number): string => '{{n:' + n + '}}';
export const rowsLabel = (indices: number[]): string => '{{rows:' + indices.join(',') + '}}';
export const resolveRows = (label: string): string =>
  label
    .replace(/\{\{n:(\d+)\}\}/g, (_, n: string) => rowNumber(Number(n)))
    .replace(/\{\{rows:([\d,]+)\}\}/g, (_, list: string) => rowsText(list.split(',').map(Number)));

/** A list of row numbers that stays short: the first three, then "+n" as Uses does ("0A, 0B, 0C +2"). */
export function rowListText(indices: number[], limit = 3): string {
  const shown = indices.slice(0, limit).map(rowNumber).join(', ');
  return indices.length > limit ? `${shown} +${indices.length - limit}` : shown;
}

/** A row number typed as the user reads rows (hex or decimal by the same setting); null when it is not one. */
export function parseRowNumber(text: string): number | null {
  const t = text.trim();
  if (!(rowNumbersInHex.value ? /^[0-9a-f]{1,2}$/i : /^[0-9]{1,3}$/).test(t)) return null;
  return parseInt(t, rowNumbersInHex.value ? 16 : 10);
}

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

/** The variables (0-15 for A-P) an operand-pair word reads. */
export function operandVariables(word: number): number[] {
  return (operandsOf(word) ?? []).filter((o) => o.kind === 'variable' && o.value !== null).map((o) => o.value!);
}
