/**
 * Command to paste only the source portion of a row
 */

import type { Command, CommandMetadata, SerializedCommand, DeserializationContext } from './Command';
import type { MappingDocument } from '@/core';
import { type SourceSnapshot, applySourceSnapshot, captureSourceSnapshot } from './snapshotHelpers';
import { rowNumber } from '../services/rowWords';

export class PasteSourceCommand implements Command {
  private oldSnapshot: SourceSnapshot;
  private timestamp: number;

  constructor(
    private targetRowIndex: number,
    private pasteData: SourceSnapshot,
    private mappingDocument: MappingDocument
  ) {
    this.timestamp = Date.now();
    this.oldSnapshot = captureSourceSnapshot(mappingDocument.rows[targetRowIndex]);
  }

  execute(): void {
    const row = this.mappingDocument.rows[this.targetRowIndex];
    applySourceSnapshot(row, this.pasteData);
  }

  undo(): void {
    const row = this.mappingDocument.rows[this.targetRowIndex];
    applySourceSnapshot(row, this.oldSnapshot);
  }

  getDescription(): string {
    return `Paste source to row ${rowNumber(this.targetRowIndex)}`;
  }

  getMetadata(): CommandMetadata {
    return {
      timestamp: this.timestamp,
      type: 'PasteSourceCommand',
      affectedRows: [this.targetRowIndex],
      description: this.getDescription()
    };
  }

  toJSON(): SerializedCommand {
    return {
      type: 'PasteSourceCommand',
      metadata: this.getMetadata(),
      payload: {
        targetRowIndex: this.targetRowIndex,
        pasteData: this.pasteData,
        oldSnapshot: this.oldSnapshot
      }
    };
  }

  static fromJSON(payload: unknown, context: DeserializationContext): PasteSourceCommand {
    const p = payload as { targetRowIndex: number; pasteData: SourceSnapshot; oldSnapshot: SourceSnapshot };
    const cmd = new PasteSourceCommand(
      p.targetRowIndex,
      p.pasteData,
      context.mappingDocument!
    );
    cmd.oldSnapshot = p.oldSnapshot;
    return cmd;
  }
}
