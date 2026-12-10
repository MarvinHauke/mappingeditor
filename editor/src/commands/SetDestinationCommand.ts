/**
 * Command to set destination type, function, and/or extra fields on a row.
 * Captures the full destination snapshot for clean undo/redo.
 */

import type { Command, CommandMetadata, SerializedCommand, DeserializationContext } from './Command';
import type { MappingDocument } from '@/core';
import { type DestinationSnapshot, applyDestinationSnapshot, captureDestinationSnapshot } from './snapshotHelpers';
import { resolveRows, rowNumber } from '../services/rowWords';

export class SetDestinationCommand implements Command {
  private oldSnapshot: DestinationSnapshot;
  private timestamp: number;

  constructor(
    private rowIndex: number,
    private newSnapshot: DestinationSnapshot,
    private mappingDocument: MappingDocument,
    private descriptionLabel?: string
  ) {
    this.timestamp = Date.now();
    this.oldSnapshot = captureDestinationSnapshot(mappingDocument.rows[rowIndex]);
  }

  execute(): void {
    const row = this.mappingDocument.rows[this.rowIndex];
    applyDestinationSnapshot(row, this.newSnapshot);
  }

  undo(): void {
    const row = this.mappingDocument.rows[this.rowIndex];
    applyDestinationSnapshot(row, this.oldSnapshot);
  }

  getDescription(): string {
    return resolveRows(this.descriptionLabel ?? `Set destination for row ${rowNumber(this.rowIndex)}`);
  }

  getMetadata(): CommandMetadata {
    return {
      timestamp: this.timestamp,
      type: 'SetDestinationCommand',
      affectedRows: [this.rowIndex],
      description: this.getDescription()
    };
  }

  toJSON(): SerializedCommand {
    return {
      type: 'SetDestinationCommand',
      metadata: this.getMetadata(),
      payload: {
        rowIndex: this.rowIndex,
        newSnapshot: this.newSnapshot,
        oldSnapshot: this.oldSnapshot,
        descriptionLabel: this.descriptionLabel ?? null
      }
    };
  }

  static fromJSON(payload: unknown, context: DeserializationContext): SetDestinationCommand {
    const p = payload as {
      rowIndex: number;
      newSnapshot: DestinationSnapshot;
      oldSnapshot: DestinationSnapshot;
      descriptionLabel: string | null;
    };
    const cmd = new SetDestinationCommand(
      p.rowIndex,
      p.newSnapshot,
      context.mappingDocument!,
      p.descriptionLabel ?? undefined
    );
    cmd.oldSnapshot = p.oldSnapshot;
    return cmd;
  }
}
