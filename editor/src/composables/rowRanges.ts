/**
 * Row sets as the History and Problems say them (plan 0015 Decision 6): a few rows one badge each,
 * many rows as runs ("00–18 · 20"). Plain TypeScript.
 */

export interface RowRun { from: number; to: number }

/** Above this many rows a set is drawn as runs. */
export const MAX_SINGLE_BADGES = 8;

/** `rows` as badges: one per row up to the limit, else runs of consecutive rows (sorted, no repeats). */
export function rowRuns(rows: number[], limit = MAX_SINGLE_BADGES): RowRun[] {
  const sorted = [...new Set(rows)].sort((a, b) => a - b);
  if (sorted.length <= limit) return sorted.map((row) => ({ from: row, to: row }));
  const runs: RowRun[] = [];
  for (const row of sorted) {
    const last = runs[runs.length - 1];
    if (last && row === last.to + 1) last.to = row;
    else runs.push({ from: row, to: row });
  }
  return runs;
}
