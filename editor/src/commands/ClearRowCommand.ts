/**
 * Command to clear a single row (source + destination + comment)
 */

import type { Command, CommandMetadata, SerializedCommand, DeserializationContext } from './Command';
import type { MappingDocument } from '@/core';
import { type RowSnapshot, applyRowSnapshot, captureRowSnapshot, createEmptySourceSnapshot, createEmptyDestinationSnapshot } from './snapshotHelpers';
import { rowNumber } from '../services/rowWords';

export class ClearRowCommand implements Command {
  private oldSnapshot: RowSnapshot;
  private timestamp: number;

  constructor(
    private rowIndex: number,
    private mappingDocument: MappingDocument,
    private rowComments: Record<number, string>
  ) {
    this.timestamp = Date.now();
    this.oldSnapshot = captureRowSnapshot(mappingDocument.rows[rowIndex], rowComments);
  }

  execute(): void {
    applyRowSnapshot(
      this.mappingDocument.rows,
      { rowIndex: this.rowIndex, source: createEmptySourceSnapshot(), destination: createEmptyDestinationSnapshot(), comment: null },
      this.rowComments
    );
  }

  undo(): void {
    applyRowSnapshot(
      this.mappingDocument.rows,
      this.oldSnapshot,
      this.rowComments
    );
  }

  getDescription(): string {
    return `Clear row ${rowNumber(this.rowIndex)}`;
  }

  getMetadata(): CommandMetadata {
    return {
      timestamp: this.timestamp,
      type: 'ClearRowCommand',
      affectedRows: [this.rowIndex],
      description: this.getDescription()
    };
  }

  toJSON(): SerializedCommand {
    return {
      type: 'ClearRowCommand',
      metadata: this.getMetadata(),
      payload: {
        rowIndex: this.rowIndex,
        oldSnapshot: this.oldSnapshot
      }
    };
  }

  static fromJSON(payload: unknown, context: DeserializationContext): ClearRowCommand {
    const p = payload as { rowIndex: number; oldSnapshot: RowSnapshot };
    const cmd = new ClearRowCommand(
      p.rowIndex,
      context.mappingDocument!,
      context.rowComments as Record<number, string>
    );
    cmd.oldSnapshot = p.oldSnapshot;
    return cmd;
  }
}
