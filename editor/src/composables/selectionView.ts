/**
 * What the Selection panel says about a row (plan 0005 step 4): which row it shows, the six fields
 * with their long names, and a half's value. Plain TypeScript.
 */
import { cellText, describeTriplet, fieldHelp, EMPTY_KEY, type FieldName, type Mark, type Side, type Triplet, type Version } from '@/core';

/** The mark if there is one, else the selected row, else the cursor's (Decision 15). */
export type Shown = { kind: 'mark'; rows: number[] } | { kind: 'selected' | 'cursor'; rows: [number] };

export function shownBy(mark: Mark | null, selected: number | null, cursor: number): Shown {
  if (mark) return { kind: 'mark', rows: Array.from({ length: mark.lastRow - mark.firstRow + 1 }, (_, i) => mark.firstRow + i) };
  if (selected !== null) return { kind: 'selected', rows: [selected] };
  return { kind: 'cursor', rows: [cursor] };
}

/** "rows 16–18 (3 whole rows)". */
export function markScope(mark: Mark, rowName: (row: number) => string, size: string): string {
  const rows = mark.firstRow === mark.lastRow ? `row ${rowName(mark.firstRow)}` : `rows ${rowName(mark.firstRow)}–${rowName(mark.lastRow)}`;
  return `${rows} (${size})`;
}

/** An extra that holds two or three settings (operands, I2C, MIDI CC): its word is no value. */
export const isPacked = (side: Side, triplet: Triplet, version: Version): boolean =>
  describeTriplet(side, triplet, version).extra.parts !== undefined;

export interface FieldLine {
  field: FieldName;
  name: string;
  /** As the table draws it. */
  short: string;
  long: string;
  help: string;
}

const NAMES: Record<FieldName, string> = { base: 'Base', function: 'Function', extra: 'Extra' };

export function fieldLines(side: Side, triplet: Triplet, version: Version, row: number): FieldLine[] {
  const meaning = describeTriplet(side, triplet, version);
  return (['base', 'function', 'extra'] as const).map((field) => {
    const { empty, parts, longName } = meaning[field];
    return {
      field,
      name: NAMES[field],
      short: cellText(side, field, triplet, version).text,
      long: empty ? '—' : parts?.map((part) => part.longName).join(' · ') ?? longName,
      help: fieldHelp(side, field, triplet, version, row),
    };
  });
}

/** A value as rowValues gives it. */
export type Value = { kind: 'value'; value: number } | { kind: 'unknown'; label: string; title: string };

export interface ValueLine {
  text: string;
  /** How far up the 12-bit range, for the bar. */
  percent: number;
  help?: string;
}

const SKIP_UNKNOWN = "?: whether it skips isn't known here; only a condition on two constants is";

/**
 * "100 · 0x064 · 0b000001100100 · TRUE"; a SKIP half ends in its condition's answer, and that answer
 * is all there is when its extra is packed.
 */
export function valueLine(value: Value, skip: 'TRUE' | 'FALSE' | '?' | null, halfEmpty: boolean, packed = false): ValueLine {
  if (halfEmpty) return { text: '—', percent: 0 };
  if (packed) {
    return { text: skip ?? '—', percent: 0, help: skip === '?' ? SKIP_UNKNOWN : 'No value: the extra holds settings, shown above' };
  }
  if (value.kind === 'value' && value.value === EMPTY_KEY) return { text: '—', percent: 0 };
  if (value.kind === 'unknown') return { text: value.label, percent: 0, help: value.title };
  const n = value.value;
  const answer = skip ?? (n > 0 ? 'TRUE' : 'FALSE');
  return {
    text: [n, '0x' + n.toString(16).toUpperCase().padStart(3, '0'), '0b' + n.toString(2).padStart(12, '0'), answer].join(' · '),
    percent: Math.min(100, Math.round((n / 4095) * 100)),
    help: skip === '?' ? SKIP_UNKNOWN : undefined,
  };
}
