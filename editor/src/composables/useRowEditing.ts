/**
 * Composable for row field editing: setting a field, the extra controls'
 * handlers with debounced undo coalescing, plus document download helpers.
 *
 * Extracted from EditorApp.vue to keep the main component focused on orchestration.
 */

import { ref, type Ref } from 'vue';
import {
  type Triplet, type Version, type Side, type FieldName,
  EMPTY_KEY, setField, stepField,
} from '@/core';
import {
  MappingDocument, Row as MappingRow, SourceExtra, DestinationExtra,
} from '@/core';
import { writeMap, writeJson, toHtml, toMarkdown } from '@/core';
import {
  SetSourceCommand, SetDestinationCommand,
  type SourceSnapshot, type DestinationSnapshot,
  type Command,
  captureSourceSnapshot, captureDestinationSnapshot,
} from '../commands';
import { tripletLabels, editorOnlyFields } from './fieldChoices';
import { tripletOf, rowTriplets, rowNumber } from '../services/rowWords';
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
  /** Push an already-applied command into undo history without executing it. */
  pushCommand: (cmd: Command) => unknown;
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
    pushCommand,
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
      const start = halfOf(rowIndex, side);
      const same = start.base === next.base && start.function === next.function && start.extra === next.extra;
      return same ? null : halfCommand(rowIndex, side, next, `Step ${side} ${field} for row ${rowNumber(rowIndex)}`);
    });
    return true;
  }

  // -------------------------------------------------------------------------
  // Source: extra selection (select drop-down)
  // -------------------------------------------------------------------------

  /** The row's source with one field changed, labelled by the lookup (plan 0002, step 4). */
  function sourceSnapshot(triplet: Triplet): SourceSnapshot {
    return tripletLabels('source', triplet, version());
  }

  function sourceTriplet(rowIndex: number): Triplet {
    return tripletOf((mappingDocument.value.rows.find((x: MappingRow) => x.index === rowIndex) as MappingRow).source);
  }

  function sourceExtraSelectionChanged(event: Event, rowIndex: number): void {
    const extra = parseInt((event.target as HTMLSelectElement).value);
    executeCommand(new SetSourceCommand(rowIndex, sourceSnapshot({ ...sourceTriplet(rowIndex), extra }), doc(),
      `Set source extra for row ${rowNumber(rowIndex)}`));
  }

  /** A MIDI learn's result (core learnedExtra): function and extra in one undo step. */
  function applySourceLearn(rowIndex: number, learned: { function: number; extra: number }): void {
    const { base } = sourceTriplet(rowIndex);
    executeCommand(new SetSourceCommand(rowIndex, sourceSnapshot({ base, ...learned }), doc(),
      `Learn MIDI for source of row ${rowNumber(rowIndex)}`));
  }

  // -------------------------------------------------------------------------
  // Source: debounced extra update from extra components (faders, etc.)
  // -------------------------------------------------------------------------

  const pendingSourceExtra = ref<{
    rowIndex: number;
    oldSnapshot: SourceSnapshot;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);

  /**
   * Handle source extra update from extra components (PackedExtra, NrpnSourceExtra …): the new
   * extra word, labelled here by the lookup.
   * Uses debounce to coalesce rapid fader drags into a single undo entry.
   */
  function handleSourceExtraUpdate(rowIndex: number, value: number): void {
    const row = mappingDocument.value.rows.find((x: MappingRow) => x.index === rowIndex) as MappingRow;
    if (!row) return;

    // Capture old state, or reuse from an existing pending drag for the same row
    let oldSnap: SourceSnapshot;
    if (pendingSourceExtra.value && pendingSourceExtra.value.rowIndex === rowIndex) {
      oldSnap = pendingSourceExtra.value.oldSnapshot;
      clearTimeout(pendingSourceExtra.value.timer);
    } else {
      oldSnap = captureSourceSnapshot(row);
    }

    // Apply immediately for responsive UI
    // Labelled by the lookup, as a loaded row is (plan 0002, step 5)
    const labels = tripletLabels('source', { ...sourceTriplet(rowIndex), extra: value }, version());
    row.source.extra = new SourceExtra(value, labels.extraAbbr, labels.extraDesc);

    // Commit to undo history after 400 ms of inactivity
    const timer = setTimeout(() => {
      const finalSnapshot: SourceSnapshot = captureSourceSnapshot(row);
      // Skip if the value did not actually change
      if (oldSnap.extraKey === finalSnapshot.extraKey) {
        pendingSourceExtra.value = null;
        return;
      }
      // Build command with correct old→new snapshots (already applied, so use pushCommand)
      const cmd = new SetSourceCommand(rowIndex, finalSnapshot, doc());
      (cmd as any).oldSnapshot = oldSnap;
      pushCommand(cmd);
      pendingSourceExtra.value = null;
    }, 400);

    pendingSourceExtra.value = { rowIndex, oldSnapshot: oldSnap, timer };
  }

  // -------------------------------------------------------------------------
  // Destination: extra selection (select drop-down)
  // -------------------------------------------------------------------------

  /** The row's destination with one field changed, labelled by the lookup (plan 0002, step 4). */
  function destinationSnapshot(triplet: Triplet): DestinationSnapshot {
    return tripletLabels('destination', triplet, version());
  }

  function destinationTriplet(rowIndex: number): Triplet {
    return tripletOf((mappingDocument.value.rows.find((x: MappingRow) => x.index === rowIndex) as MappingRow).destination);
  }

  function destinationExtraSelectionChanged(event: Event, rowIndex: number): void {
    const extra = parseInt((event.target as HTMLSelectElement).value);
    executeCommand(new SetDestinationCommand(rowIndex, destinationSnapshot({ ...destinationTriplet(rowIndex), extra }), doc(),
      `Set destination extra for row ${rowNumber(rowIndex)}`));
  }

  /** A MIDI learn's result (core learnedExtra): function and extra in one undo step. */
  function applyDestinationLearn(rowIndex: number, learned: { function: number; extra: number }): void {
    const { base } = destinationTriplet(rowIndex);
    executeCommand(new SetDestinationCommand(rowIndex, destinationSnapshot({ base, ...learned }), doc(),
      `Learn MIDI for destination of row ${rowNumber(rowIndex)}`));
  }

  // -------------------------------------------------------------------------
  // Destination: debounced extra update from extra components (faders, etc.)
  // -------------------------------------------------------------------------

  const pendingDestExtra = ref<{
    rowIndex: number;
    oldSnapshot: DestinationSnapshot;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);

  /**
   * Handle destination extra update from extra components (PackedExtra, MidiCcDestinationExtra …): the
   * new extra word, labelled here by the lookup.
   * Uses debounce to coalesce rapid fader drags into a single undo entry.
   */
  function handleDestExtraUpdate(rowIndex: number, value: number): void {
    const row = mappingDocument.value.rows.find((x: MappingRow) => x.index === rowIndex) as MappingRow;
    if (!row) return;

    // Capture old state, or reuse from an existing pending drag for the same row
    let oldSnap: DestinationSnapshot;
    if (pendingDestExtra.value && pendingDestExtra.value.rowIndex === rowIndex) {
      oldSnap = pendingDestExtra.value.oldSnapshot;
      clearTimeout(pendingDestExtra.value.timer);
    } else {
      oldSnap = captureDestinationSnapshot(row);
    }

    // Apply immediately for responsive UI
    const labels = tripletLabels('destination', { ...destinationTriplet(rowIndex), extra: value }, version());
    row.destination.extra = new DestinationExtra(value, labels.extraAbbr, labels.extraDesc);

    // Commit to undo history after 400 ms of inactivity
    const timer = setTimeout(() => {
      const finalSnapshot: DestinationSnapshot = captureDestinationSnapshot(row);
      // Skip if the value did not actually change
      if (oldSnap.extraKey === finalSnapshot.extraKey) {
        pendingDestExtra.value = null;
        return;
      }
      // Build command with correct old→new snapshots (already applied, so use pushCommand)
      const cmd = new SetDestinationCommand(rowIndex, finalSnapshot, doc());
      (cmd as any).oldSnapshot = oldSnap;
      pushCommand(cmd);
      pendingDestExtra.value = null;
    }, 400);

    pendingDestExtra.value = { rowIndex, oldSnapshot: oldSnap, timer };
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
    endStepRun,

    // Source handlers
    sourceExtraSelectionChanged,
    handleSourceExtraUpdate,
    applySourceLearn,

    // Destination handlers
    destinationExtraSelectionChanged,
    handleDestExtraUpdate,
    applyDestinationLearn,

    // Download helpers
    downloadHtml,
    downloadMarkdown,
    downloadJson,
    downloadMap,
  };
}
