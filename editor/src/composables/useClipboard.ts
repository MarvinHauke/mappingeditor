/**
 * Clipboard operations on mapping rows, sources and destinations: copy, paste, cut, clear and move.
 * Every change goes through an undo command (one path: the commands also do the reference updates
 * of a move); the clipboard holds snapshots of the copied fields.
 */

import { ref, computed, type Ref } from 'vue';
import type { MappingDocument, Row as MappingRow, Source, Destination, Version } from '@/core';
import type { ReferenceUpdateResult, ReferenceWarning } from '../services/rowReferenceService';
import { rowNumber, rowsText } from '../services/rowWords';
import type { Command, CommandResult } from '../commands/Command';
import {
  BatchCommand,
  ClearRowCommand,
  PasteRowCommand,
  PasteSourceCommand,
  PasteDestinationCommand,
  MoveRowsCommand,
  SetSourceCommand,
  SetDestinationCommand,
  sourceSnapshotOf,
  destinationSnapshotOf,
  createEmptySourceSnapshot,
  createEmptyDestinationSnapshot,
  type SourceSnapshot,
  type DestinationSnapshot,
  type MoveDirection,
} from '../commands';

/** The document as Vue hands it out (class instances unwrapped); the commands get it as a MappingDocument. */
export interface MappingDocumentLike {
  rows: Array<{ index: number; source: unknown; destination: unknown }>;
  header: Version;
}

export interface UseClipboardOptions {
  mappingDocument: Ref<MappingDocumentLike>;
  /** Row comments (pasted rows clear them, moves take them along). */
  rowComments: Ref<Record<number, string>>;
  /** Runs a command through the undo/redo history. */
  executeCommand: (cmd: Command) => CommandResult;
}

// Result type for move operations including reference warnings
export interface MoveRowsResult {
  newIndices: number[];
  referenceUpdateResult: ReferenceUpdateResult;
}

// Re-export types for convenience
export type { ReferenceWarning, ReferenceUpdateResult };

/** A copied row: both sides' fields. */
interface CopiedRow { source: SourceSnapshot; destination: DestinationSnapshot }

export interface UseClipboardReturn {
  hasCopiedRow: Ref<boolean>;
  hasCopiedSource: Ref<boolean>;
  hasCopiedDestination: Ref<boolean>;
  hasCopiedRows: Ref<boolean>;
  copyRow: (rowIndex: number) => void;
  pasteRow: (rowIndex: number) => void;
  clearRow: (rowIndex: number) => void;
  copyRows: (rowIndices: number[]) => void;
  pasteRows: (startIndex: number) => void;
  cutRows: (rowIndices: number[]) => void;
  clearRows: (rowIndices: number[]) => void;
  moveRowsUp: (rowIndices: number[]) => MoveRowsResult;
  moveRowsDown: (rowIndices: number[]) => MoveRowsResult;
  copySource: (rowIndex: number) => void;
  pasteSource: (rowIndex: number) => void;
  clearSource: (rowIndex: number) => void;
  copyDestination: (rowIndex: number) => void;
  pasteDestination: (rowIndex: number) => void;
  clearDestination: (rowIndex: number) => void;
  clearAllClipboards: () => void;
}

export function useClipboard(options: UseClipboardOptions): UseClipboardReturn {
  const { mappingDocument, rowComments, executeCommand } = options;

  const copiedRow = ref<CopiedRow | null>(null);
  const copiedSource = ref<SourceSnapshot | null>(null);
  const copiedDestination = ref<DestinationSnapshot | null>(null);
  const copiedRows = ref<CopiedRow[]>([]);

  const hasCopiedRow = computed(() => copiedRow.value !== null);
  const hasCopiedSource = computed(() => copiedSource.value !== null);
  const hasCopiedDestination = computed(() => copiedDestination.value !== null);
  const hasCopiedRows = computed(() => copiedRows.value.length > 0);

  /** The document for the commands (Vue's unwrapped type hides the class's private fields). */
  const doc = () => mappingDocument.value as unknown as MappingDocument;
  const comments = () => rowComments.value as Record<number, string>;
  const findRow = (rowIndex: number): MappingRow | undefined => doc().rows.find((x) => x.index === rowIndex);

  const copyOf = (row: MappingRow): CopiedRow =>
    ({ source: sourceSnapshotOf(row.source as Source), destination: destinationSnapshotOf(row.destination as Destination) });

  /** One command, or a batch named by `label` for several. */
  function run(cmds: Command[], label: string): void {
    if (cmds.length === 1) executeCommand(cmds[0]);
    else if (cmds.length > 1) executeCommand(new BatchCommand(cmds, label));
  }

  const pasteRowCommand = (rowIndex: number, data: CopiedRow) =>
    new PasteRowCommand(rowIndex, { rowIndex, ...data, comment: null }, doc(), comments());

  // Row operations
  function copyRow(rowIndex: number): void {
    const row = findRow(rowIndex);
    if (!row) return;
    copiedRow.value = copyOf(row);
    copiedRows.value = [];  // Clear multi-row clipboard for mutual exclusion
  }

  function pasteRow(rowIndex: number): void {
    if (!copiedRow.value || !findRow(rowIndex)) return;
    executeCommand(pasteRowCommand(rowIndex, copiedRow.value));
  }

  function clearRow(rowIndex: number): void {
    if (!findRow(rowIndex)) return;
    executeCommand(new ClearRowCommand(rowIndex, doc(), comments()));
  }

  // Source operations
  function copySource(rowIndex: number): void {
    const row = findRow(rowIndex);
    if (row) copiedSource.value = sourceSnapshotOf(row.source);
  }

  function pasteSource(rowIndex: number): void {
    if (!copiedSource.value || !findRow(rowIndex)) return;
    executeCommand(new PasteSourceCommand(rowIndex, copiedSource.value, doc()));
  }

  function clearSource(rowIndex: number): void {
    if (!findRow(rowIndex)) return;
    executeCommand(new SetSourceCommand(rowIndex, createEmptySourceSnapshot(), doc(), `Clear source of row ${rowNumber(rowIndex)}`));
  }

  // Destination operations
  function copyDestination(rowIndex: number): void {
    const row = findRow(rowIndex);
    if (row) copiedDestination.value = destinationSnapshotOf(row.destination);
  }

  function pasteDestination(rowIndex: number): void {
    if (!copiedDestination.value || !findRow(rowIndex)) return;
    executeCommand(new PasteDestinationCommand(rowIndex, copiedDestination.value, doc()));
  }

  function clearDestination(rowIndex: number): void {
    if (!findRow(rowIndex)) return;
    executeCommand(new SetDestinationCommand(rowIndex, createEmptyDestinationSnapshot(), doc(), `Clear destination of row ${rowNumber(rowIndex)}`));
  }

  // Multi-row operations
  function copyRows(rowIndices: number[]): void {
    copiedRows.value = [...rowIndices].sort((a, b) => a - b)
      .map((idx) => findRow(idx))
      .filter((row): row is MappingRow => row !== undefined)
      .map(copyOf);
    copiedRow.value = null;  // Clear single-row clipboard for mutual exclusion
  }

  function pasteRows(startIndex: number): void {
    const maxRows = doc().rows.length;
    const cmds = copiedRows.value
      .map((data, i) => ({ data, target: startIndex + i }))
      .filter(({ target }) => target < maxRows)
      .map(({ data, target }) => pasteRowCommand(target, data));
    run(cmds, `Paste ${cmds.length} rows at row ${rowNumber(startIndex)}`);
  }

  function clearRows(rowIndices: number[]): void {
    const cmds = rowIndices.map((idx) => new ClearRowCommand(idx, doc(), comments()));
    run(cmds, `Clear ${rowsText(rowIndices)}`);
  }

  function cutRows(rowIndices: number[]): void {
    copyRows(rowIndices);
    clearRows(rowIndices);
  }

  // Moves: the command swaps the rows, re-points the references and keeps the undo snapshot
  function moveRows(rowIndices: number[], direction: MoveDirection): MoveRowsResult {
    const cmd = new MoveRowsCommand(rowIndices, direction, doc(), comments());
    executeCommand(cmd);
    return cmd.lastResult;
  }

  function clearAllClipboards(): void {
    copiedRow.value = null;
    copiedSource.value = null;
    copiedDestination.value = null;
    copiedRows.value = [];
  }

  return {
    hasCopiedRow,
    hasCopiedSource,
    hasCopiedDestination,
    hasCopiedRows,
    copyRow,
    pasteRow,
    clearRow,
    copyRows,
    pasteRows,
    cutRows,
    clearRows,
    moveRowsUp: (rowIndices) => moveRows(rowIndices, 'up'),
    moveRowsDown: (rowIndices) => moveRows(rowIndices, 'down'),
    copySource,
    pasteSource,
    clearSource,
    copyDestination,
    pasteDestination,
    clearDestination,
    clearAllClipboards
  };
}
