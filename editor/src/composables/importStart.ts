/** Where an added block lands by default (plan 0014 Decision 5). Plain TypeScript. */

/**
 * The row an added block starts at: the first free row, or row 0 when the block does not fit after
 * the used rows (it would be cut off the end).
 */
export function startRowFor(firstFree: number, count: number, rowCount = 70): number {
  return firstFree + count <= rowCount ? firstFree : 0;
}
