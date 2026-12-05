/**
 * Row references after a row move (plan 0002 step 5b, Decision 32). Which fields hold a row reference
 * and how a move re-points them is the core's (referencesOf, moveRowReferences); this module applies
 * a move to the document's rows, relabels the edited fields from the lookup and reports the
 * definition-order warnings. A reference to a row not moved (or deleted) is kept as it is.
 */

import {
  describeTriplet, moveRowReferences, referencesOf,
  Row, Source, Destination, SourceFunction, SourceExtra, DestinationFunction, DestinationExtra,
  type Side, type Triplet, type Version,
} from "@/core";

/**
 * A warning generated during reference updates
 */
export interface ReferenceWarning {
  /** The row index where the warning originates */
  rowIndex: number;
  /** The row index that was referenced */
  referencedRowIndex: number;
  /** The new position of the referenced row */
  newReferencedRowIndex: number;
  /** Human-readable warning message */
  message: string;
  /** Type of warning */
  type: "definition_order" | "info";
}

/**
 * Result of a reference update operation
 */
export interface ReferenceUpdateResult {
  /** Number of references that were updated */
  updatedCount: number;
  /** Warnings about potential issues */
  warnings: ReferenceWarning[];
}

/** One side of a row as the model holds it, as the core's stored words. */
const tripletOf = (side: Source | Destination): Triplet =>
  ({ base: side.type.key, function: side.function.key, extra: side.extra.keyOrValue });

const hexRow = (n: number) => n.toString(16).toUpperCase().padStart(2, "0");

/** The label and long name of a field, as the reader stores them (an empty field reads "----"). */
function labelsOf(side: Side, triplet: Triplet, version: Version, field: "function" | "extra"): [string, string] {
  const m = describeTriplet(side, triplet, version)[field];
  return [m.label, m.empty ? "----" : m.longName];
}

/** The side with its function and extra re-pointed by the core; the same object when nothing moved. */
function moveSide<S extends Source | Destination>(side: Side, current: S, moved: ReadonlyMap<number, number>, version: Version): S {
  const before = tripletOf(current);
  const after = moveRowReferences(side, before, moved);
  if (after.function === before.function && after.extra === before.extra) return current;
  const fnChanged = after.function !== before.function;
  const exChanged = after.extra !== before.extra;
  if (side === "source") {
    const src = current as Source;
    const fn = fnChanged ? new SourceFunction(after.function, ...labelsOf(side, after, version, "function")) : src.function;
    const ex = exChanged ? new SourceExtra(after.extra, ...labelsOf(side, after, version, "extra")) : src.extra;
    return new Source(src.type, fn, ex) as S;
  }
  const dst = current as Destination;
  const fn = fnChanged ? new DestinationFunction(after.function, ...labelsOf(side, after, version, "function")) : dst.function;
  const ex = exChanged ? new DestinationExtra(after.extra, ...labelsOf(side, after, version, "extra")) : dst.extra;
  return new Destination(dst.type, fn, ex) as S;
}

/**
 * Build a mapping of original positions to new positions after a move operation
 *
 * @param rowIndices - The indices of rows being moved
 * @param direction - The direction of movement ("up" or "down")
 * @returns Map from original position to new position
 */
export function buildPositionMapping(
  rowIndices: number[],
  direction: "up" | "down"
): Map<number, number> {
  // Map: "content originally at position X is now at position Y"
  const finalPositions = new Map<number, number>();
  
  // Sort indices based on direction (same as actual swap order)
  const sorted = [...rowIndices].sort((a, b) =>
    direction === "up" ? a - b : b - a
  );

  const offset = direction === "up" ? -1 : 1;

  // Initialize: all content starts at its original position
  const allAffectedPositions = new Set<number>();
  for (const idx of sorted) {
    const adjacentIdx = idx + offset;
    allAffectedPositions.add(idx);
    allAffectedPositions.add(adjacentIdx);
  }
  
  for (const pos of allAffectedPositions) {
    finalPositions.set(pos, pos);
  }

  // Simulate each swap in order
  for (const idx of sorted) {
    const adjacentIdx = idx + offset;
    
    // Before this swap, find which original content is at idx and adjacentIdx
    let originalAtIdx = -1;
    let originalAtAdjacent = -1;
    
    for (const [original, current] of finalPositions.entries()) {
      if (current === idx) originalAtIdx = original;
      if (current === adjacentIdx) originalAtAdjacent = original;
    }
    
    // Swap them: content currently at idx goes to adjacentIdx and vice versa
    if (originalAtIdx !== -1) {
      finalPositions.set(originalAtIdx, adjacentIdx);
    }
    if (originalAtAdjacent !== -1) {
      finalPositions.set(originalAtAdjacent, idx);
    }
  }

  // Filter out positions that didn't move
  const mapping = new Map<number, number>();
  for (const [original, final] of finalPositions.entries()) {
    if (original !== final) {
      mapping.set(original, final);
    }
  }

  return mapping;
}

/**
 * Update all row references in a document after rows have been moved: each row's fields are
 * re-pointed by the core (`positionMapping`: old row index -> new row index). Warns when a moved
 * reference now points at a row defined at or after the reading row.
 */
export function updateRowReferencesAfterMove(
  rows: Row[],
  positionMapping: Map<number, number>,
  version: Version
): ReferenceUpdateResult {
  const result: ReferenceUpdateResult = { updatedCount: 0, warnings: [] };
  if (positionMapping.size === 0) return result;

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
    const row = rows[rowIndex];

    // Definition order, from the references as read (old row indices)
    for (const referenced of referencesOf(row).rows) {
      const newReferenced = positionMapping.get(referenced);
      if (newReferenced !== undefined && newReferenced >= rowIndex) {
        result.warnings.push({
          rowIndex,
          referencedRowIndex: referenced,
          newReferencedRowIndex: newReferenced,
          type: "definition_order",
          message: `Row ${hexRow(rowIndex)} references Row ${hexRow(newReferenced)}, but Row ${hexRow(newReferenced)} is now defined after Row ${hexRow(rowIndex)}. Check definition order.`,
        });
      }
    }

    const source = moveSide("source", row.source, positionMapping, version);
    if (source !== row.source) { row.source = source; result.updatedCount++; }
    const destination = moveSide("destination", row.destination, positionMapping, version);
    if (destination !== row.destination) { row.destination = destination; result.updatedCount++; }
  }

  // Always add an info warning when rows are moved to remind user to check
  result.warnings.push({
    rowIndex: -1,
    referencedRowIndex: -1,
    newReferencedRowIndex: -1,
    type: "info",
    message: `Rows moved. Please verify that any row references still have correct definition order.`,
  });

  return result;
}

/**
 * Build a reference map showing which rows reference (read from) each row
 * This is used for the row submonitor's "readers" display mode
 *
 * @param rows - The array of rows in the document (or their Vue-unwrapped form)
 * @returns A map from row index to array of row indices that reference it
 */
export function buildRowReadersMap(rows: Parameters<typeof referencesOf>[0][]): Map<number, number[]> {
  const readersMap = new Map<number, number[]>();
  for (let i = 0; i < rows.length; i++) readersMap.set(i, []);
  rows.forEach((row, rowIndex) => {
    for (const referenced of referencesOf(row).rows) {
      readersMap.get(referenced)?.push(rowIndex);
    }
  });
  return readersMap;
}
