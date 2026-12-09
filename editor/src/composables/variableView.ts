/**
 * What the Variables panel shows for a variable (plan 0005 step 3): its value as the static analysis
 * knows it, in the chosen format, or the rows that write or read it. Plain TypeScript.
 */
export type ValueFormat = 'decimal' | 'hex' | 'binary' | 'boolean';
export type ShowMode = 'values' | 'writers' | 'readers';

export interface VariableUse {
  isWritten: boolean;
  /** The last value a row writes, when the rows alone tell it. */
  lastWriteValue: number | null;
  writtenByRows: number[];
  readByRows: number[];
}

export const UNKNOWN_VALUE_HELP = 'Value depends on live data and cannot be told from the rows';

export function formatValue(value: number, format: ValueFormat): string {
  switch (format) {
    case 'hex': return '0x' + value.toString(16).toUpperCase().padStart(3, '0');
    case 'binary': return '0b' + value.toString(2).padStart(12, '0');
    case 'boolean': return value === 0 ? 'false:0' : 'true:1';
    default: return String(value);
  }
}

/** A written variable shows what is written, "?" when only a run would tell; else its start value. */
export function variableValue(use: VariableUse | undefined, start: number, format: ValueFormat): string {
  if (!use?.isWritten) return formatValue(start, format);
  return use.lastWriteValue === null ? '?' : formatValue(use.lastWriteValue, format);
}

/** The writing or reading rows that fit one line of `room` badges, and how many don't. */
export function variableRows(use: VariableUse | undefined, show: ShowMode, room: number): { rows: number[]; more: number } {
  const all = (show === 'writers' ? use?.writtenByRows : show === 'readers' ? use?.readByRows : undefined) ?? [];
  return { rows: all.slice(0, room), more: Math.max(0, all.length - room) };
}

/** The folded panel's one line: the variables that don't read 0, as "A 5". */
export function foldedSummary(values: string[], format: ValueFormat): string[] {
  const zero = formatValue(0, format);
  return values.flatMap((value, i) => (value === zero ? [] : [`${String.fromCharCode(65 + i)} ${value}`]));
}
