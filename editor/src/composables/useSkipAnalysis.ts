import { skipHolds, skipOf, tripletOf, type MappingDocument, type Row, type Side } from '@/core';

/** How many rows after it a SKIP half jumps over, when its condition can be told to hold now. */
function skipsNow(row: Row, side: Side): number {
  const half = tripletOf(row[side]);
  return skipHolds(side, half) === true ? skipOf(side, half)!.rows : 0;
}

export function useSkipAnalysis(doc: () => MappingDocument) {
  /**
   * The row whose SKIP surely jumps over this one, or null: only a condition on two constants can be
   * decided here; one on variables or rows is left to run.
   */
  function skippedBy(row: Row): number | null {
    for (let i = 0; i < row.index; i++) {
      const above = doc().rows[i];
      const count = Math.max(skipsNow(above, 'source'), skipsNow(above, 'destination'));
      if (row.index <= i + count) return i;
    }
    return null;
  }

  return { skippedBy };
}
