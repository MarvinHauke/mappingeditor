/**
 * Composable for row field editing: setting and stepping a field, what a MIDI learn writes, plus
 * document download helpers.
 *
 * Extracted from EditorApp.vue to keep the main component focused on orchestration.
 */

import type { Ref } from 'vue';
import {
  type Triplet, type Version, type Side, type FieldName,
  EMPTY_KEY, setField, stepField,
} from '@/core';
import {
  MappingDocument, Row as MappingRow,
} from '@/core';
import { writeMap, writeJson, toHtml, toMarkdown } from '@/core';
import {
  BatchCommand, SetSourceCommand, SetDestinationCommand,
  type SourceSnapshot, type DestinationSnapshot,
  type Command,
} from '../commands';
import { tripletLabels, editorOnlyFields } from './fieldChoices';
import { tripletOf, rowTriplets, rowNumber } from '../services/rowWords';
import type { HalfStep } from './blockStep';
import { showHelpError } from './useHelpLine';

// ---------------------------------------------------------------------------
// Options interface
// ---------------------------------------------------------------------------

export interface UseRowEditingOptions {
  /**
   * Reactive reference to the active MappingDocument.
   * Typed as Ref<any> because Vue's UnwrapRef<T> strips private class fields
   * from MappingDocument (and its nested Row/Source/Destination instances),
   * making precise typing impossible at the ref level. The doc() accessor
   * provides the correctly-typed value for command construction.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mappingDocument: Ref<any>;
  /** Returns the correctly-typed MappingDocument for use in commands (bypasses Vue UnwrapRef). */
  doc: () => MappingDocument;
  /** Execute a command through the undo/redo history. */
  executeCommand: (cmd: Command) => unknown;
  /** One step of a run: a run on one field is one undo entry. */
  stepCommand: (runKey: string, build: () => Command | null) => unknown;
  endStepRun: () => void;
  /** Row comments keyed by row index — needed for Markdown export. */
  rowComments: Ref<Record<number, string>>;
  /** Row colors keyed by row index — needed for JSON export. */
  rowColors: Ref<Map<number, string>>;
  /** The global comment (Annotations) — needed for Markdown and JSON export. */
  globalComment: Ref<string>;
  /** Show a toast notification. */
  showToast: (message: string, type?: 'success' | 'info' | 'warning' | 'error', duration?: number) => void;
}

// ---------------------------------------------------------------------------
// Composable
// ---------------------------------------------------------------------------

export function useRowEditing(options: UseRowEditingOptions) {
  const {
    mappingDocument,
    doc,
    executeCommand,
    stepCommand,
    endStepRun,
    rowComments,
    rowColors,
    globalComment,
    showToast,
  } = options;

  /** The mapping's version, for the lookup (I2C extras read differently below 3.03). */
  const version = (): Version => doc().header;

  // -------------------------------------------------------------------------
  // One field set or cleared (field picker, Shift+Backspace)
  // -------------------------------------------------------------------------

  const halfOf = (rowIndex: number, side: Side): Triplet =>
    (side === 'source' ? sourceTriplet(rowIndex) : destinationTriplet(rowIndex));

  function halfCommand(rowIndex: number, side: Side, next: Triplet, description: string): Command {
    return side === 'source'
      ? new SetSourceCommand(rowIndex, sourceSnapshot(next), doc(), description)
      : new SetDestinationCommand(rowIndex, destinationSnapshot(next), doc(), description);
  }

  /** Sets a field by the device's rule (core setField); the value already there adds no undo step. */
  function setFieldValue(rowIndex: number, side: Side, field: FieldName, value: number): void {
    const triplet = halfOf(rowIndex, side);
    const next = setField(side, field, triplet, value);
    if (next === triplet) return;
    const description = `${value === EMPTY_KEY ? 'Clear' : 'Set'} ${side} ${field} for row ${rowNumber(rowIndex)}`;
    executeCommand(halfCommand(rowIndex, side, next, description));
  }

  /**
   * Turns a field as the device's encoder does (core stepField); false when it can't turn further.
   * Steps on one value of one field are one undo entry.
   */
  function stepFieldValue(rowIndex: number, side: Side, field: FieldName, value: 0 | 1, delta: number): boolean {
    const triplet = halfOf(rowIndex, side);
    const next = stepField(side, field, triplet, version(), value, delta);
    if (next === triplet) return false;
    stepCommand([rowIndex, side, field, value].join(':'), () => {
      // Built after the run's earlier steps are undone: stepped back to the start, there is nothing to keep
      return sameTriplet(halfOf(rowIndex, side), next) ? null : halfCommand(rowIndex, side, next, `Step ${side} ${field} for row ${rowNumber(rowIndex)}`);
    });
    return true;
  }

  const sameTriplet = (a: Triplet, b: Triplet): boolean => a.base === b.base && a.function === b.function && a.extra === b.extra;

  /** A step on many halves at once (a mark): one undo entry per run; false when none of them changes. */
  function stepHalves(runKey: string, halves: HalfStep[], description: string): boolean {
    if (halves.every((h) => sameTriplet(halfOf(h.row, h.side), h.next))) return false;
    stepCommand(runKey, () => {
      const commands = halves.filter((h) => !sameTriplet(halfOf(h.row, h.side), h.next))
        .map((h) => halfCommand(h.row, h.side, h.next, description));
      return commands.length ? new BatchCommand(commands, description) : null;
    });
    return true;
  }

  // -------------------------------------------------------------------------
  // Source: labels and MIDI learn
  // -------------------------------------------------------------------------

  /** The row's source with one field changed, labelled by the lookup (plan 0002, step 4). */
  function sourceSnapshot(triplet: Triplet): SourceSnapshot {
    return tripletLabels('source', triplet, version());
  }

  function sourceTriplet(rowIndex: number): Triplet {
    return tripletOf((mappingDocument.value.rows.find((x: MappingRow) => x.index === rowIndex) as MappingRow).source);
  }

  /** A MIDI learn's result (core learnedExtra): function and extra in one undo step. */
  function applySourceLearn(rowIndex: number, learned: { function: number; extra: number }): void {
    const { base } = sourceTriplet(rowIndex);
    executeCommand(new SetSourceCommand(rowIndex, sourceSnapshot({ base, ...learned }), doc(),
      `Learn MIDI for source of row ${rowNumber(rowIndex)}`));
  }

  // -------------------------------------------------------------------------
  // Destination: labels and MIDI learn
  // -------------------------------------------------------------------------

  /** The row's destination with one field changed, labelled by the lookup (plan 0002, step 4). */
  function destinationSnapshot(triplet: Triplet): DestinationSnapshot {
    return tripletLabels('destination', triplet, version());
  }

  function destinationTriplet(rowIndex: number): Triplet {
    return tripletOf((mappingDocument.value.rows.find((x: MappingRow) => x.index === rowIndex) as MappingRow).destination);
  }

  /** A MIDI learn's result (core learnedExtra): function and extra in one undo step. */
  function applyDestinationLearn(rowIndex: number, learned: { function: number; extra: number }): void {
    const { base } = destinationTriplet(rowIndex);
    executeCommand(new SetDestinationCommand(rowIndex, destinationSnapshot({ base, ...learned }), doc(),
      `Learn MIDI for destination of row ${rowNumber(rowIndex)}`));
  }

  // -------------------------------------------------------------------------
  // Download helpers
  // -------------------------------------------------------------------------

  function downloadFile(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  function downloadHtml(): void {
    const output = toHtml(mappingDocument.value as MappingDocument);
    const blob = new Blob([output], { type: 'text/html' });
    downloadFile(blob, `${mappingDocument.value.header.fileName}.html`);
    showToast('Exported to HTML successfully', 'success', 3000);
  }

  function downloadMarkdown(useAbbrs: boolean = false): void {
    const output = toMarkdown(mappingDocument.value as MappingDocument, { rowComments: rowComments.value, rowColors: Object.fromEntries(rowColors.value), globalComment: globalComment.value }, useAbbrs);
    const blob = new Blob([output], { type: 'text/markdown' });
    downloadFile(blob, `${mappingDocument.value.header.fileName}.md`);
    showToast('Exported to Markdown successfully', 'success', 3000);
  }

  function downloadJson(): void {
    let output: string;
    try {
      output = writeJson(mappingDocument.value as MappingDocument, {
        rowComments: rowComments.value,
        rowColors: Object.fromEntries(rowColors.value),
        globalComment: globalComment.value,
      });
    } catch (error) {
      const message = `JSON file not saved: ${error instanceof Error ? error.message : String(error)}`;
      showToast(message, 'error', 6000);
      showHelpError(message);
      return;
    }
    const blob = new Blob([output], { type: 'application/json' });
    downloadFile(blob, `${mappingDocument.value.header.fileName}.json`);
    showToast('Exported to JSON successfully', 'success', 3000);
  }

  function downloadMap(): void {
    let bytes: Uint8Array;
    try {
      bytes = writeMap(mappingDocument.value as MappingDocument);
    } catch (error) {
      const message = `MAP file not saved: ${error instanceof Error ? error.message : String(error)}`;
      showToast(message, 'error', 6000);
      showHelpError(message);
      return;
    }
    const blob = new Blob([bytes], { type: 'application/octet-stream' });
    downloadFile(blob, `${mappingDocument.value.header.fileName}.map`);
    showToast('Downloaded MAP file successfully', 'success', 3000);
    warnEditorOnly();
  }

  /**
   * Warns (toast + log) about rows still set to a value only the editor has, the MIDI CC
   * destination's LRN (plan 0002, Decision 12). The file is saved as it is, bytes kept.
   */
  function warnEditorOnly(): void {
    const rows = doc().rows.map(rowTriplets);
    // Only the MIDI CC destination's LRN is editor-only today (Decision 12), hence the wording
    const fields = editorOnlyFields(rows, version());
    if (fields.length === 0) return;
    const where = (fields.length === 1 ? 'Row ' : 'Rows ') + fields.map((f) => rowNumber(f.rowIndex)).join(', ');
    showToast(`${where}: MIDI CC destination is still on LRN, which the NerdSEQ doesn't have; finish the learn or pick a channel`, 'warning', 8000);
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  return {
    setFieldValue,
    stepFieldValue,
    stepHalves,
    endStepRun,

    // The live, reactive mapping, never a copy: the operand editor's "read by" follows edits
    currentDocument: doc,

    // Source handlers
    applySourceLearn,

    // Destination handlers
    applyDestinationLearn,

    // Download helpers
    downloadHtml,
    downloadMarkdown,
    downloadJson,
    downloadMap,
  };
}
