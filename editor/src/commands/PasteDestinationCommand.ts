/**
 * Command to paste only the destination portion of a row
 */

import type { Command, CommandMetadata, SerializedCommand, DeserializationContext } from './Command';
import type { MappingDocument } from '@/core';
import { type DestinationSnapshot, applyDestinationSnapshot, captureDestinationSnapshot } from './snapshotHelpers';
import { rowNumber } from '../services/rowWords';

export class PasteDestinationCommand implements Command {
  private oldSnapshot: DestinationSnapshot;
  private timestamp: number;

  constructor(
    private targetRowIndex: number,
    private pasteData: DestinationSnapshot,
    private mappingDocument: MappingDocument
  ) {
    this.timestamp = Date.now();
    this.oldSnapshot = captureDestinationSnapshot(mappingDocument.rows[targetRowIndex]);
  }

  execute(): void {
    const row = this.mappingDocument.rows[this.targetRowIndex];
    applyDestinationSnapshot(row, this.pasteData);
  }

  undo(): void {
    const row = this.mappingDocument.rows[this.targetRowIndex];
    applyDestinationSnapshot(row, this.oldSnapshot);
  }

  getDescription(): string {
    return `Paste destination to row ${rowNumber(this.targetRowIndex)}`;
  }

  getMetadata(): CommandMetadata {
    return {
      timestamp: this.timestamp,
      type: 'PasteDestinationCommand',
      affectedRows: [this.targetRowIndex],
      description: this.getDescription()
    };
  }

  toJSON(): SerializedCommand {
    return {
      type: 'PasteDestinationCommand',
      metadata: this.getMetadata(),
      payload: {
        targetRowIndex: this.targetRowIndex,
        pasteData: this.pasteData,
        oldSnapshot: this.oldSnapshot
      }
    };
  }

  static fromJSON(payload: unknown, context: DeserializationContext): PasteDestinationCommand {
    const p = payload as { targetRowIndex: number; pasteData: DestinationSnapshot; oldSnapshot: DestinationSnapshot };
    const cmd = new PasteDestinationCommand(
      p.targetRowIndex,
      p.pasteData,
      context.mappingDocument!
    );
    cmd.oldSnapshot = p.oldSnapshot;
    return cmd;
  }
}
