/**
 * What the Variables panel shows for a variable (plan 0005 step 3, plan 0008 Decision 8): its value as
 * the static analysis knows it, as the device draws it (T/F, decimal, hex, a bar), or the rows that
 * write or read it. Plain TypeScript.
 */
import { VARIABLE_MAX, hex3 } from './variableEntry';

export type ShowMode = 'values' | 'writers' | 'readers';

export interface VariableUse {
  isWritten: boolean;
  /** The last value a row writes, when the rows alone tell it. */
  lastWriteValue: number | null;
  writtenByRows: number[];
  readByRows: number[];
}

export const UNKNOWN_VALUE_HELP = 'Value depends on live data and cannot be told from the rows';


/** One variable's value line as the device draws it: `T  2747  ABB  ▬▬▬`. */
export interface ValueLine {
  /** T when not 0, F when 0, ? when only a run would tell. */
  flag: 'T' | 'F' | '?';
  decimal: string;
  hex: string;
  /** The bar's length, 0 to 1. */
  fill: number;
}

/** A written variable shows what is written (null when only a run would tell); else its start value. */
export function variableNumber(use: VariableUse | undefined, start: number): number | null {
  return use?.isWritten ? use.lastWriteValue : start;
}

export function valueLine(value: number | null): ValueLine {
  if (value === null) return { flag: '?', decimal: '?', hex: '', fill: 0 };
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

/** The writing or reading rows that fit one line of `room` badges, and how many don't. */
export function variableRows(use: VariableUse | undefined, show: ShowMode, room: number): { rows: number[]; more: number } {
  const all = (show === 'writers' ? use?.writtenByRows : show === 'readers' ? use?.readByRows : undefined) ?? [];
  return { rows: all.slice(0, room), more: Math.max(0, all.length - room) };
}

/** The folded panel's one line: the variables that don't read 0, as "A 5". */
export function foldedSummary(values: (number | null)[]): string[] {
  return values.flatMap((value, i) => (value === 0 ? [] : [`${String.fromCharCode(65 + i)} ${value ?? '?'}`]));
}
