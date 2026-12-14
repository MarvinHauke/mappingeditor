/**
 * What the Selection panel says about a row (plan 0005 step 4): which row it shows, the six fields
 * with their long names, and a half's value. Plain TypeScript.
 */
import { binaryHelp, deviceLine } from './variableView';
import { cellText, describeTriplet, fieldHelp, EMPTY_KEY, manualLink, type FieldName, type Mark, type Side, type Triplet, type Version } from '@/core';

/** The mark if there is one, else the cursor's row (Decision 15, 0012 Decision 24). */
export type Shown = { kind: 'mark'; rows: number[] } | { kind: 'cursor'; rows: [number] };

export function shownBy(mark: Mark | null, cursor: number): Shown {
  if (mark) return { kind: 'mark', rows: Array.from({ length: mark.lastRow - mark.firstRow + 1 }, (_, i) => mark.firstRow + i) };
  return { kind: 'cursor', rows: [cursor] };
}

/** "rows 16–18 (3 whole rows)". */
export function markScope(mark: Mark, rowName: (row: number) => string, size: string): string {
  const rows = mark.firstRow === mark.lastRow ? `row ${rowName(mark.firstRow)}` : `rows ${rowName(mark.firstRow)}–${rowName(mark.lastRow)}`;
  return `${rows} (${size})`;
}

/** The Clear button's words: it names what it clears ("Clear row 4", "Clear rows 4–7", "Clear fields"). */
/** `fields`: the mark covers only some fields of its rows. */
export function clearLabel(mark: Mark | null, fields: boolean, shownRows: number[], rowName: (row: number) => string): string {
  if (mark && fields) return 'Clear fields';
  const first = mark ? mark.firstRow : shownRows[0];
  const last = mark ? mark.lastRow : shownRows[shownRows.length - 1];
  return first === last ? `Clear row ${rowName(first)}` : `Clear rows ${rowName(first)}–${rowName(last)}`;
}

/** What the Selection panel gives up for height, one step after the other: first the spacing, then the sections (Decision 22). */
export interface SelectionFit { warnings: boolean; values: boolean; comment: boolean; compact: boolean }
export const FIT_STEPS = 4;
export const fitAt = (step: number): SelectionFit => ({ compact: step >= 1, warnings: step >= 2, values: step >= 3, comment: step >= 4 });

export interface FieldLine {
  field: FieldName;
  name: string;
  /** As the table draws it. */
  short: string;
  long: string;
  help: string;
  /** XOR's manual for the field, null where it has nothing to show. */
  manual: string | null;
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
      manual: manualLink(side, field, triplet, version),
    };
  });
}

/** A value as rowValues gives it. */
export type Value = { kind: 'value'; value: number } | { kind: 'unknown'; label: string; title: string };

export interface ValueLine {
  /** T or F beside a number (ValueRow); none for a SKIP's answer. */
  flag?: string;
  text: string;
  hex?: string;
  /** How far up the 12-bit range, for the thin bar; null where no number is known: no bar. */
  fill: number | null;
  help?: string;
}

const SKIP_UNKNOWN = "?: whether it skips isn't known here; only a condition on two constants is";

/** A number as the Variables panel draws it: T/F, decimal, hex, bar; its binary goes to the help line. */
function numberLine(n: number, help?: string): ValueLine {
  const line = deviceLine(n);
  return {
    flag: line.flag, text: line.decimal, hex: line.hex, fill: line.fill,
    help: [help, binaryHelp(n)].filter(Boolean).join(' · ') || undefined,
  };
}

/**
 * Only what is known (plan 0005 Decision 28, plan 0008 Decision 8): a SKIP half's answer, a CALC's
 * result from the start values (the core's calcResult), a VAR or SETV value, drawn like a variable's
 * (`T  100  064  ▬▬▬`). Nothing otherwise (null): an empty half, a live value, a mode label.
 */
export function valueLine(value: Value | null, skip: 'TRUE' | 'FALSE' | '?' | null, halfEmpty: boolean, calc: string | null = null): ValueLine | null {
  if (halfEmpty) return null;
  if (skip) return { text: skip, fill: null, help: skip === '?' ? SKIP_UNKNOWN : "SKIP: whether its condition holds" };
  if (calc) {
    const n = parseInt(calc, 10);
    const help = 'CALC: ' + calc;
    return Number.isNaN(n) ? { text: calc, fill: null, help } : numberLine(n, help);
  }
  if (!value || (value.kind === 'value' && value.value === EMPTY_KEY)) return null;
  if (value.kind === 'unknown') return { text: value.label, fill: null, help: value.title };
  return numberLine(value.value);
}
