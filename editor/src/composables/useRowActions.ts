/**
 * What acts on rows outside mark mode: clearing a row or one of its halves, and moving rows. Every
 * change goes through an undo command (the move command also does the reference updates).
 */
import type { Ref } from 'vue';
import type { MappingDocument, Version } from '@/core';
import type { ReferenceUpdateResult } from '../services/rowReferenceService';
import { rowNumber } from '../services/rowWords';
import type { Command, CommandResult } from '../commands/Command';
import {
  ClearRowCommand,
  MoveRowsCommand,
  SetSourceCommand,
  SetDestinationCommand,
  createEmptySourceSnapshot,
  createEmptyDestinationSnapshot,
  type MoveDirection,
} from '../commands';

/** The document as Vue hands it out (class instances unwrapped); the commands get it as a MappingDocument. */
export interface MappingDocumentLike {
  rows: Array<{ index: number; source: unknown; destination: unknown }>;
  header: Version;
}

export interface UseRowActionsOptions {
  mappingDocument: Ref<MappingDocumentLike>;
  /** Row comments (moves take them along). */
  rowComments: Ref<Record<number, string>>;
  /** Runs a command through the undo/redo history. */
  executeCommand: (cmd: Command) => CommandResult;
}

export interface MoveRowsResult {
  newIndices: number[];
  referenceUpdateResult: ReferenceUpdateResult;
}

export function useRowActions({ mappingDocument, rowComments, executeCommand }: UseRowActionsOptions) {
  /** The document for the commands (Vue's unwrapped type hides the class's private fields). */
  const doc = () => mappingDocument.value as unknown as MappingDocument;
  const comments = () => rowComments.value as Record<number, string>;
  const has = (rowIndex: number): boolean => doc().rows.some((x) => x.index === rowIndex);

  function clearRow(rowIndex: number): void {
    if (has(rowIndex)) executeCommand(new ClearRowCommand(rowIndex, doc(), comments()));
  }

  function clearSource(rowIndex: number): void {
    if (!has(rowIndex)) return;
    executeCommand(new SetSourceCommand(rowIndex, createEmptySourceSnapshot(), doc(), `Clear source of row ${rowNumber(rowIndex)}`));
  }

  function clearDestination(rowIndex: number): void {
    if (!has(rowIndex)) return;
    executeCommand(new SetDestinationCommand(rowIndex, createEmptyDestinationSnapshot(), doc(), `Clear destination of row ${rowNumber(rowIndex)}`));
  }

  function moveRows(rowIndices: number[], direction: MoveDirection): MoveRowsResult {
    const cmd = new MoveRowsCommand(rowIndices, direction, doc(), comments());
    executeCommand(cmd);
    return cmd.lastResult;
  }

  return {
    clearRow,
    clearSource,
    clearDestination,
    moveRowsUp: (rowIndices: number[]) => moveRows(rowIndices, 'up'),
    moveRowsDown: (rowIndices: number[]) => moveRows(rowIndices, 'down'),
  };
}
