/**
 * Command to set source type, function, and/or extra fields on a row.
 * Captures the full source snapshot for clean undo/redo.
 */

import type { Command, CommandMetadata, SerializedCommand, DeserializationContext } from './Command';
import type { MappingDocument } from '@/core';
import { type SourceSnapshot, applySourceSnapshot, captureSourceSnapshot } from './snapshotHelpers';
import { resolveRows, rowNumber } from '../services/rowWords';

export class SetSourceCommand implements Command {
  private oldSnapshot: SourceSnapshot;
  private timestamp: number;

  constructor(
    private rowIndex: number,
    private newSnapshot: SourceSnapshot,
    private mappingDocument: MappingDocument,
    private descriptionLabel?: string
  ) {
    this.timestamp = Date.now();
    this.oldSnapshot = captureSourceSnapshot(mappingDocument.rows[rowIndex]);
  }

  execute(): void {
    const row = this.mappingDocument.rows[this.rowIndex];
    applySourceSnapshot(row, this.newSnapshot);
  }

  undo(): void {
    const row = this.mappingDocument.rows[this.rowIndex];
    applySourceSnapshot(row, this.oldSnapshot);
  }

  getDescription(): string {
    return resolveRows(this.descriptionLabel ?? `Set source for row ${rowNumber(this.rowIndex)}`);
  }

  getMetadata(): CommandMetadata {
    return {
      timestamp: this.timestamp,
      type: 'SetSourceCommand',
      affectedRows: [this.rowIndex],
      description: this.getDescription()
    };
  }

  toJSON(): SerializedCommand {
    return {
      type: 'SetSourceCommand',
      metadata: this.getMetadata(),
      payload: {
        rowIndex: this.rowIndex,
        newSnapshot: this.newSnapshot,
        oldSnapshot: this.oldSnapshot,
        descriptionLabel: this.descriptionLabel ?? null
      }
    };
  }

  static fromJSON(payload: unknown, context: DeserializationContext): SetSourceCommand {
    const p = payload as {
      rowIndex: number;
      newSnapshot: SourceSnapshot;
      oldSnapshot: SourceSnapshot;
      descriptionLabel: string | null;
    };
    const cmd = new SetSourceCommand(
      p.rowIndex,
      p.newSnapshot,
      context.mappingDocument!,
      p.descriptionLabel ?? undefined
    );
    cmd.oldSnapshot = p.oldSnapshot;
    return cmd;
  }
}
