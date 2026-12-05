/**
 * Composable for row field editing: source/destination base, function, and extra
 * selection handlers with debounced undo coalescing, plus document download helpers.
 *
 * Extracted from EditorApp.vue to keep the main component focused on orchestration.
 */

import { ref, type Ref } from 'vue';
import {
  type MappingType, type Triplet, type Version,
  EMPTY_KEY,
} from '@/core';
import {
  MappingDocument, Row as MappingRow, SourceExtra, DestinationExtra,
} from '@/core';
import { writeMap, writeJson, toHtml, toMarkdown } from '@/core';
import {
  SetSourceCommand, SetDestinationCommand,
  type SourceSnapshot, type DestinationSnapshot,
  type Command,
} from '../commands';
import { tripletLabels, editorOnlyFields } from './fieldChoices';
import { tripletOf, rowTriplets, hexRow } from './rowWords';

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
  /** Tracks the currently-selected source MappingType per row index. */
  currentlySelectedSourceTypes: Ref<MappingType[]>;
  /** Tracks the currently-selected destination MappingType per row index. */
  currentlySelectedDestinationTypes: Ref<MappingType[]>;
  /** Execute a command through the undo/redo history. */
  executeCommand: (cmd: Command) => unknown;
  /** Push an already-applied command into undo history without executing it. */
  pushCommand: (cmd: Command) => unknown;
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
    currentlySelectedSourceTypes,
    currentlySelectedDestinationTypes,
    executeCommand,
    pushCommand,
    rowComments,
    rowColors,
    globalComment,
    showToast,
  } = options;

  /** The mapping's version, for the lookup (I2C extras read differently below 3.03). */
  const version = (): Version => doc().header;

  // -------------------------------------------------------------------------
  // Source: base, function and extra selection (select drop-downs)
  // -------------------------------------------------------------------------

  /** The row's source with one field changed, labelled by the lookup (plan 0002, step 4). */
  function sourceSnapshot(rowIndex: number, triplet: Triplet): SourceSnapshot {
    return {
      ...tripletLabels('source', triplet, version()),
      selectedTypeKey: currentlySelectedSourceTypes.value[rowIndex]?.key ?? EMPTY_KEY,
    };
  }

  function sourceTriplet(rowIndex: number): Triplet {
    return tripletOf((mappingDocument.value.rows.find((x: MappingRow) => x.index === rowIndex) as MappingRow).source);
  }

  function sourceTypeSelectionChanged(event: Event, rowIndex: number): void {
    const base = parseInt((event.target as HTMLSelectElement).value);
    const snapshot = { ...sourceSnapshot(rowIndex, { base, function: EMPTY_KEY, extra: EMPTY_KEY }), selectedTypeKey: base };
    executeCommand(new SetSourceCommand(rowIndex, snapshot, doc(), currentlySelectedSourceTypes.value,
      `Set source base for row ${rowIndex + 1}`));
  }

  function sourceFunctionSelectionChanged(event: Event, rowIndex: number): void {
    const fn = parseInt((event.target as HTMLSelectElement).value);
    // The device's field rule (Decision 19): a function change keeps the extra as it is
    executeCommand(new SetSourceCommand(rowIndex, sourceSnapshot(rowIndex, { ...sourceTriplet(rowIndex), function: fn }), doc(), currentlySelectedSourceTypes.value,
      `Set source function for row ${rowIndex + 1}`));
  }

  function sourceExtraSelectionChanged(event: Event, rowIndex: number): void {
    const extra = parseInt((event.target as HTMLSelectElement).value);
    executeCommand(new SetSourceCommand(rowIndex, sourceSnapshot(rowIndex, { ...sourceTriplet(rowIndex), extra }), doc(), currentlySelectedSourceTypes.value,
      `Set source extra for row ${rowIndex + 1}`));
  }

  /** A MIDI learn's result (core learnedExtra): function and extra in one undo step. */
  function applySourceLearn(rowIndex: number, learned: { function: number; extra: number }): void {
    const { base } = sourceTriplet(rowIndex);
    executeCommand(new SetSourceCommand(rowIndex, sourceSnapshot(rowIndex, { base, ...learned }), doc(), currentlySelectedSourceTypes.value,
      `Learn MIDI for source of row ${hexRow(rowIndex)}`));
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
      oldSnap = {
        typeKey: row.source.type.key, typeAbbr: row.source.type.abbr, typeDesc: row.source.type.description,
        funcKey: row.source.function.key, funcAbbr: row.source.function.abbr, funcDesc: row.source.function.description,
        extraKey: row.source.extra.keyOrValue, extraAbbr: row.source.extra.abbr, extraDesc: row.source.extra.description,
        selectedTypeKey: currentlySelectedSourceTypes.value[rowIndex]?.key ?? EMPTY_KEY,
      };
    }

    // Apply immediately for responsive UI
    // Labelled by the lookup, as a loaded row is (plan 0002, step 5)
    const labels = tripletLabels('source', { ...sourceTriplet(rowIndex), extra: value }, version());
    row.source.extra = new SourceExtra(value, labels.extraAbbr, labels.extraDesc);

    // Commit to undo history after 400 ms of inactivity
    const timer = setTimeout(() => {
      const finalSnapshot: SourceSnapshot = {
        typeKey: row.source.type.key, typeAbbr: row.source.type.abbr, typeDesc: row.source.type.description,
        funcKey: row.source.function.key, funcAbbr: row.source.function.abbr, funcDesc: row.source.function.description,
        extraKey: row.source.extra.keyOrValue, extraAbbr: row.source.extra.abbr, extraDesc: row.source.extra.description,
        selectedTypeKey: currentlySelectedSourceTypes.value[rowIndex]?.key ?? EMPTY_KEY,
      };
      // Skip if the value did not actually change
      if (oldSnap.extraKey === finalSnapshot.extraKey) {
        pendingSourceExtra.value = null;
        return;
      }
      // Build command with correct old→new snapshots (already applied, so use pushCommand)
      const cmd = new SetSourceCommand(rowIndex, finalSnapshot, doc(), currentlySelectedSourceTypes.value);
      (cmd as any).oldSnapshot = oldSnap;
      pushCommand(cmd);
      pendingSourceExtra.value = null;
    }, 400);

    pendingSourceExtra.value = { rowIndex, oldSnapshot: oldSnap, timer };
  }

  // -------------------------------------------------------------------------
  // Destination: base, function and extra selection (select drop-downs)
  // -------------------------------------------------------------------------

  /** The row's destination with one field changed, labelled by the lookup (plan 0002, step 4). */
  function destinationSnapshot(rowIndex: number, triplet: Triplet): DestinationSnapshot {
    return {
      ...tripletLabels('destination', triplet, version()),
      selectedTypeKey: currentlySelectedDestinationTypes.value[rowIndex]?.key ?? EMPTY_KEY,
    };
  }

  function destinationTriplet(rowIndex: number): Triplet {
    return tripletOf((mappingDocument.value.rows.find((x: MappingRow) => x.index === rowIndex) as MappingRow).destination);
  }

  function destinationTypeSelectionChanged(event: Event, rowIndex: number): void {
    const base = parseInt((event.target as HTMLSelectElement).value);
    const snapshot = { ...destinationSnapshot(rowIndex, { base, function: EMPTY_KEY, extra: EMPTY_KEY }), selectedTypeKey: base };
    executeCommand(new SetDestinationCommand(rowIndex, snapshot, doc(), currentlySelectedDestinationTypes.value,
      `Set destination base for row ${rowIndex + 1}`));
  }

  function destinationFunctionSelectionChanged(event: Event, rowIndex: number): void {
    const fn = parseInt((event.target as HTMLSelectElement).value);
    // The device's field rule (Decision 19): a function change keeps the extra as it is
    executeCommand(new SetDestinationCommand(rowIndex, destinationSnapshot(rowIndex, { ...destinationTriplet(rowIndex), function: fn }), doc(), currentlySelectedDestinationTypes.value,
      `Set destination function for row ${rowIndex + 1}`));
  }

  function destinationExtraSelectionChanged(event: Event, rowIndex: number): void {
    const extra = parseInt((event.target as HTMLSelectElement).value);
    executeCommand(new SetDestinationCommand(rowIndex, destinationSnapshot(rowIndex, { ...destinationTriplet(rowIndex), extra }), doc(), currentlySelectedDestinationTypes.value,
      `Set destination extra for row ${rowIndex + 1}`));
  }

  /** A MIDI learn's result (core learnedExtra): function and extra in one undo step. */
  function applyDestinationLearn(rowIndex: number, learned: { function: number; extra: number }): void {
    const { base } = destinationTriplet(rowIndex);
    executeCommand(new SetDestinationCommand(rowIndex, destinationSnapshot(rowIndex, { base, ...learned }), doc(), currentlySelectedDestinationTypes.value,
      `Learn MIDI for destination of row ${hexRow(rowIndex)}`));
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
      oldSnap = {
        typeKey: row.destination.type.key, typeAbbr: row.destination.type.abbr, typeDesc: row.destination.type.description,
        funcKey: row.destination.function.key, funcAbbr: row.destination.function.abbr, funcDesc: row.destination.function.description,
        extraKey: row.destination.extra.keyOrValue, extraAbbr: row.destination.extra.abbr, extraDesc: row.destination.extra.description,
        selectedTypeKey: currentlySelectedDestinationTypes.value[rowIndex]?.key ?? EMPTY_KEY,
      };
    }

    // Apply immediately for responsive UI
    const labels = tripletLabels('destination', { ...destinationTriplet(rowIndex), extra: value }, version());
    row.destination.extra = new DestinationExtra(value, labels.extraAbbr, labels.extraDesc);

    // Commit to undo history after 400 ms of inactivity
    const timer = setTimeout(() => {
      const finalSnapshot: DestinationSnapshot = {
        typeKey: row.destination.type.key, typeAbbr: row.destination.type.abbr, typeDesc: row.destination.type.description,
        funcKey: row.destination.function.key, funcAbbr: row.destination.function.abbr, funcDesc: row.destination.function.description,
        extraKey: row.destination.extra.keyOrValue, extraAbbr: row.destination.extra.abbr, extraDesc: row.destination.extra.description,
        selectedTypeKey: currentlySelectedDestinationTypes.value[rowIndex]?.key ?? EMPTY_KEY,
      };
      // Skip if the value did not actually change
      if (oldSnap.extraKey === finalSnapshot.extraKey) {
        pendingDestExtra.value = null;
        return;
      }
      // Build command with correct old→new snapshots (already applied, so use pushCommand)
      const cmd = new SetDestinationCommand(rowIndex, finalSnapshot, doc(), currentlySelectedDestinationTypes.value);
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
      showToast(`JSON file not saved: ${error instanceof Error ? error.message : String(error)}`, 'error', 6000);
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
      showToast(`MAP file not saved: ${error instanceof Error ? error.message : String(error)}`, 'error', 6000);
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
    const where = (fields.length === 1 ? 'Row ' : 'Rows ') + fields.map((f) => hexRow(f.rowIndex)).join(', ');
    showToast(`${where}: MIDI CC destination is still on LRN, which the NerdSEQ doesn't have; finish the learn or pick a channel`, 'warning', 8000);
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  return {
    // Source handlers
    sourceTypeSelectionChanged,
    sourceFunctionSelectionChanged,
    sourceExtraSelectionChanged,
    handleSourceExtraUpdate,
    applySourceLearn,

    // Destination handlers
    destinationTypeSelectionChanged,
    destinationFunctionSelectionChanged,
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
