// The shape of the lookup tables (plan 0002, Decision 11). The data itself is generated from
// Appendix A by tools/gen-tables into ./generated/; this file is written by hand.

export interface TableReference {
  kind: 'variable' | 'row';
  /** Variable 0-15 (A-P) or row 0-69. */
  index: number;
}

export interface TableEntry {
  value: number;
  /** The device's label, trailing spaces cut, as Appendix A writes it. */
  label: string;
  longName: string;
  help?: string;
  /** This value names a variable or a mapping row. */
  reference?: TableReference;
  /** The editor's own value, not on the device (plan 0002, Decision 12). */
  editorOnly?: true;
}

export type RangeRule = 'nrpn' | 'var' | 'mcon';
export type Packing = 'operands' | 'i2c' | 'mccEvent';

/** A run of a list that Appendix A writes as one range line: its first and last value. */
export interface TableFold {
  name: string;
  first: number;
  last: number;
}

export type TableExtras =
  | { kind: 'none' }
  | { kind: 'list'; entries: TableEntry[]; folds?: TableFold[] }
  /** Functions not named in any group have no extra. */
  | { kind: 'perFunction'; groups: { functions: number[]; note?: string; extras: TableExtras }[] }
  /** min..max described by a rule; `entries` are the values Appendix A lists by name (VAR 0 = SRC). */
  | { kind: 'range'; min: number; max: number; rule: RangeRule; entries: TableEntry[] }
  | { kind: 'packed'; packing: Packing };

export interface TableBase {
  value: number;
  label: string;
  /** XOR's one-line description of the base (VALUE_REFERENCE). */
  longName: string;
  /** Appendix A's notes on the function list. */
  functionsNote?: string;
  /** Appendix A's notes on the extras. */
  extrasNote?: string;
  functions: TableEntry[];
  functionFolds?: TableFold[];
  extras: TableExtras;
}
