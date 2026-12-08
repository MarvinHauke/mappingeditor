// How the core's messages name a row.

/** The app passes its Row Index Format; where it passes none, the core says `hexRow`. */
export type RowName = (row: number) => string;

/** A row as the NerdSEQ numbers it: two hex digits, 00-45. */
export const hexRow: RowName = (row) => row.toString(16).toUpperCase().padStart(2, '0');
