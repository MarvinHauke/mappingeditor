/**
 * Command to paste a full row (source + destination) to a target position
 */

import type { Command, CommandMetadata, SerializedCommand, DeserializationContext } from './Command';
import type { MappingDocument } from '@/core';
import { type RowSnapshot, applyRowSnapshot, captureRowWords, captureRowSnapshot } from './snapshotHelpers';
import { rowNumber } from '../services/rowWords';

export class PasteRowCommand implements Command {
  private oldSnapshot: RowSnapshot;
  private timestamp: number;

  constructor(
    private targetRowIndex: number,
    private pasteData: RowSnapshot,
    private mappingDocument: MappingDocument,
    private rowComments: Record<number, string>
  ) {
    this.timestamp = Date.now();
    const row = mappingDocument.rows[targetRowIndex];
    // Words 6–9 too, so undoing an import gives the target row its old words back
    this.oldSnapshot = { ...captureRowSnapshot(row, rowComments), words: captureRowWords(row) };
  }

  execute(): void {
    const snapWithTargetIndex: RowSnapshot = { ...this.pasteData, rowIndex: this.targetRowIndex };
    applyRowSnapshot(
      this.mappingDocument.rows,
      snapWithTargetIndex,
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
    return `Paste row to row ${rowNumber(this.targetRowIndex)}`;
  }

  getMetadata(): CommandMetadata {
    return {
      timestamp: this.timestamp,
      type: 'PasteRowCommand',
      affectedRows: [this.targetRowIndex],
      description: this.getDescription()
    };
  }

  toJSON(): SerializedCommand {
    return {
      type: 'PasteRowCommand',
      metadata: this.getMetadata(),
      payload: {
        targetRowIndex: this.targetRowIndex,
        pasteData: this.pasteData,
        oldSnapshot: this.oldSnapshot
      }
    };
  }

  static fromJSON(payload: unknown, context: DeserializationContext): PasteRowCommand {
    const p = payload as { targetRowIndex: number; pasteData: RowSnapshot; oldSnapshot: RowSnapshot };
    const cmd = new PasteRowCommand(
      p.targetRowIndex,
      p.pasteData,
      context.mappingDocument!,
      context.rowComments as Record<number, string>
    );
    cmd.oldSnapshot = p.oldSnapshot;
    return cmd;
  }
}
