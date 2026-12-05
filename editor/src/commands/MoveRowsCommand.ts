/**
 * Command to move rows up or down with full snapshot for undo support.
 * Uses full row snapshots to avoid needing inverse reference-update logic.
 */

import type { Command, CommandMetadata, SerializedCommand, DeserializationContext } from './Command';
import type { MappingDocument, Row as MappingRow } from '@/core';
import { referencesOf } from '@/core';
import {
  Source, SourceType, SourceFunction, SourceExtra,
  Destination, DestinationType, DestinationFunction, DestinationExtra
} from '@/core';
import {
  buildPositionMapping,
  updateRowReferencesAfterMove,
  type ReferenceUpdateResult
} from '../services/rowReferenceService';
import { type RowSnapshot, applyRowSnapshot, captureRowSnapshot } from './snapshotHelpers';

export type MoveDirection = 'up' | 'down';

export interface MoveRowsResult {
  newIndices: number[];
  referenceUpdateResult: ReferenceUpdateResult;
}

export class MoveRowsCommand implements Command {
  private snapshots: RowSnapshot[];
  private timestamp: number;
  lastResult: MoveRowsResult = { newIndices: [], referenceUpdateResult: { updatedCount: 0, warnings: [] } };

  constructor(
    private rowIndices: number[],
    private direction: MoveDirection,
    private mappingDocument: MappingDocument,
    private rowComments: Record<number, string>
  ) {
    this.timestamp = Date.now();

    // Snapshot all involved rows (moved rows + their adjacent rows)
    const isUp = direction === 'up';
    const offset = isUp ? -1 : 1;
    const allIndices = new Set<number>(rowIndices);
    for (const idx of rowIndices) {
      const adj = idx + offset;
      if (adj >= 0 && adj < mappingDocument.rows.length) {
        allIndices.add(adj);
      }
    }

    // Also every row whose references a move re-points (moveRowReferences), so undo restores them
    const moved = buildPositionMapping(rowIndices, direction);
    mappingDocument.rows.forEach((row, idx) => {
      if (referencesOf(row).rows.some((r) => moved.has(r))) allIndices.add(idx);
    });

    this.snapshots = [...allIndices].map(idx =>
      captureRowSnapshot(mappingDocument.rows[idx], rowComments)
    );
  }

  execute(): void {
    const isUp = this.direction === 'up';
    const maxIndex = this.mappingDocument.rows.length - 1;
    const boundaryIndex = isUp ? 0 : maxIndex;
    const offset = isUp ? -1 : 1;
    const sorted = [...this.rowIndices].sort((a, b) => isUp ? a - b : b - a);

    if (sorted[0] === boundaryIndex) {
      this.lastResult = {
        newIndices: this.rowIndices,
        referenceUpdateResult: { updatedCount: 0, warnings: [] }
      };
      return;
    }

    const positionMapping = buildPositionMapping(this.rowIndices, this.direction);

    const newIndices: number[] = [];
    for (const idx of sorted) {
      const currentRow = this.mappingDocument.rows[idx];
      const adjacentRow = this.mappingDocument.rows[idx + offset];
      if (!currentRow || !adjacentRow) continue;

      swapRowData(currentRow, adjacentRow);
      swapComments(idx, idx + offset, this.rowComments);
      newIndices.push(idx + offset);
    }

    const referenceUpdateResult = updateRowReferencesAfterMove(
      this.mappingDocument.rows,
      positionMapping,
      this.mappingDocument.header
    );

    this.lastResult = { newIndices, referenceUpdateResult };
  }

  undo(): void {
    for (const snap of this.snapshots) {
      applyRowSnapshot(
        this.mappingDocument.rows,
        snap,
        this.rowComments
      );
    }
  }

  getDescription(): string {
    const dir = this.direction === 'up' ? 'up' : 'down';
    const count = this.rowIndices.length;
    return `Move ${count} row${count !== 1 ? 's' : ''} ${dir}`;
  }

  getMetadata(): CommandMetadata {
    return {
      timestamp: this.timestamp,
      type: 'MoveRowsCommand',
      affectedRows: this.rowIndices,
      description: this.getDescription()
    };
  }

  toJSON(): SerializedCommand {
    return {
      type: 'MoveRowsCommand',
      metadata: this.getMetadata(),
      payload: {
        rowIndices: this.rowIndices,
        direction: this.direction,
        snapshots: this.snapshots
      }
    };
  }

  static fromJSON(payload: unknown, context: DeserializationContext): MoveRowsCommand {
    const p = payload as {
      rowIndices: number[];
      direction: MoveDirection;
      snapshots: RowSnapshot[];
    };
    const cmd = new MoveRowsCommand(
      p.rowIndices,
      p.direction,
      context.mappingDocument!,
      context.rowComments as Record<number, string>
    );
    cmd.snapshots = p.snapshots;
    return cmd;
  }
}

function swapRowData(rowA: MappingRow, rowB: MappingRow): void {
  const tempSource = new Source(
    new SourceType(rowA.source.type.key, rowA.source.type.abbr, rowA.source.type.description),
    new SourceFunction(rowA.source.function.key, rowA.source.function.abbr, rowA.source.function.description),
    new SourceExtra(rowA.source.extra.keyOrValue, rowA.source.extra.abbr, rowA.source.extra.description)
  );
  const tempDest = new Destination(
    new DestinationType(rowA.destination.type.key, rowA.destination.type.abbr, rowA.destination.type.description),
    new DestinationFunction(rowA.destination.function.key, rowA.destination.function.abbr, rowA.destination.function.description),
    new DestinationExtra(rowA.destination.extra.keyOrValue, rowA.destination.extra.abbr, rowA.destination.extra.description)
  );

  rowA.source = new Source(
    new SourceType(rowB.source.type.key, rowB.source.type.abbr, rowB.source.type.description),
    new SourceFunction(rowB.source.function.key, rowB.source.function.abbr, rowB.source.function.description),
    new SourceExtra(rowB.source.extra.keyOrValue, rowB.source.extra.abbr, rowB.source.extra.description)
  );
  rowA.destination = new Destination(
    new DestinationType(rowB.destination.type.key, rowB.destination.type.abbr, rowB.destination.type.description),
    new DestinationFunction(rowB.destination.function.key, rowB.destination.function.abbr, rowB.destination.function.description),
    new DestinationExtra(rowB.destination.extra.keyOrValue, rowB.destination.extra.abbr, rowB.destination.extra.description)
  );

  rowB.source = tempSource;
  rowB.destination = tempDest;
}

function swapComments(idxA: number, idxB: number, rowComments: Record<number, string>): void {
  const tempComment = rowComments[idxA] ?? '';
  rowComments[idxA] = rowComments[idxB] ?? '';
  if (!rowComments[idxA]) delete rowComments[idxA];
  rowComments[idxB] = tempComment;
  if (!rowComments[idxB]) delete rowComments[idxB];
}

