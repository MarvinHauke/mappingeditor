/**
 * What the Variables panel shows for a variable (plan 0005 step 3, plan 0008 Decision 8): its value as
 * the static analysis knows it, as the device draws it (T/F, decimal, hex, a bar), or the rows that
 * write or read it. Plain TypeScript.
 */
import { VARIABLE_MAX, hex3 } from './variableEntry';

export type ShowMode = 'values' | 'uses';

export interface VariableUse {
  isWritten: boolean;
  /** The last value a row writes, when the rows alone tell it. */
  lastWriteValue: number | null;
  writtenByRows: number[];
  readByRows: number[];
}

export const UNKNOWN_VALUE_HELP = 'Value depends on live data and cannot be told from the rows';


/** One variable's value line as the device draws it: `T  2747  ABB  ▬▬▬`. */
export interface DeviceLine {
  /** T when not 0, F when 0; none for an unknown value. */
  flag?: 'T' | 'F';
  decimal: string;
  /** None for an unknown value. */
  hex?: string;
  /** The bar's length, 0 to 1; null: no bar. */
  fill: number | null;
}

/** A written variable shows what is written (null when only a run would tell); else its start value. */
export function variableNumber(use: VariableUse | undefined, start: number): number | null {
  return use?.isWritten ? use.lastWriteValue : start;
}

export function deviceLine(value: number | null): DeviceLine {
  if (value === null) return { decimal: '?', fill: null };
  return {
    flag: value === 0 ? 'F' : 'T',
    decimal: String(value),
    hex: hex3(value),
    fill: Math.min(1, value / VARIABLE_MAX),
  };
}

/** What the help line adds to a value: the 12 bits and the truth value. */
export function binaryHelp(value: number | null): string {
  if (value === null) return '';
  return `binary ${value.toString(2).padStart(12, '0')} · ${value === 0 ? 'false' : 'true'}`;
}

/** What one variable's Uses line shows: the rows that write it and the rows that read it, as many as fit. */
export interface UsesLine {
  writes: { rows: number[]; more: number };
  reads: { rows: number[]; more: number };
}

const fit = (all: number[], room: number): { rows: number[]; more: number } =>
  ({ rows: all.slice(0, room), more: Math.max(0, all.length - room) });

/** `room` row badges for each of writes and reads, and how many don't fit. */
export function usesLine(use: VariableUse | undefined, room: number): UsesLine {
  return { writes: fit(use?.writtenByRows ?? [], room), reads: fit(use?.readByRows ?? [], room) };
}

/** The analyzer's finding on a variable, for the `!`: read but never written, written but never read. */
export function variableFinding(use: VariableUse | undefined): string | null {
  const reads = use?.readByRows.length ?? 0;
  const writes = use?.writtenByRows.length ?? 0;
  if (reads > 0 && writes === 0) return 'read but never written by a row: it keeps its start value';
  if (writes > 0 && reads === 0) return 'set but never read by a row';
  return null;
}

/** Every row that reads or writes it: the rows the table lights while the pointer is on the variable. */
export function usedRows(use: VariableUse | undefined): number[] {
  return Array.from(new Set((use?.writtenByRows ?? []).concat(use?.readByRows ?? []))).sort((a, b) => a - b);
}

/** The folded panel's one line: the variables that don't read 0, as "A 5". */
export function foldedSummary(values: (number | null)[]): string[] {
  return values.flatMap((value, i) => (value === 0 ? [] : [`${String.fromCharCode(65 + i)} ${value ?? '?'}`]));
}
