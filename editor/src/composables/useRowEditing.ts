/**
 * Composable for row field editing: source/destination type, function, and extra
 * selection handlers with debounced undo coalescing, plus document download helpers.
 *
 * Extracted from EditorApp.vue to keep the main component focused on orchestration.
 */

import { ref, type Ref } from 'vue';
import {
  DataModel, type MappingTuple, type MappingType,
  EMPTY_KEY, EMPTY_ABBR, EMPTY_DESCRIPTION,
  keyboardSourceExtras, segaGamepadSourceExtras, nerdseqButtonsSourceExtras,
  globalButtonsDestinationExtras, globalModesDestinationExtras, globalScreensDestinationExtras,
  VAR_SOURCE_TYPE_KEY,
  visuShaderSelectExtras, visuShaderFunctionsExtras, visuModulatorsExtras,
  visuEnvelopesExtras, visuLfosExtras,
  genVarSourceExtraDnA,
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

// ---------------------------------------------------------------------------
// Variant enums — kept here so callers can reference them via the return value
// ---------------------------------------------------------------------------

export enum SourceExtraVariant {
  DEFAULT,
  EXTERNAL_KEYBOARD,
  EXTERNAL_SEGA_GAMEPAD,
  EXTERNAL_NERDSEQ_BUTTONS,
}

export enum DestinationExtraVariant {
  DEFAULT,
  GLOBAL_BUTTONS,
  GLOBAL_SCREENS,
  GLOBAL_MODES,
  GLOBAL_OTHER,
  MIDI_CC,
  SKIP_CALC,
  DUAL_CHORD,
  VISU_SHADER_SELECT,
  VISU_SHADER_FUNCTIONS,
  VISU_MODULATORS,
  VISU_ENVELOPES,
  VISU_LFOS,
}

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

  // -------------------------------------------------------------------------
  // Source: type selection
  // -------------------------------------------------------------------------

  function sourceTypeSelectionChanged(event: Event, rowIndex: number): void {
    const el = event.target as HTMLSelectElement;
    const selectedSourceTypeKey = parseInt(el.value);
    const selectedSourceType = DataModel.sourceTypes.find((x: MappingType) => x.key === selectedSourceTypeKey) as MappingType;
    const newSnapshot: SourceSnapshot = {
      typeKey: selectedSourceTypeKey, typeAbbr: selectedSourceType.abbr, typeDesc: selectedSourceType.description,
      funcKey: EMPTY_KEY, funcAbbr: EMPTY_ABBR, funcDesc: EMPTY_DESCRIPTION,
      extraKey: EMPTY_KEY, extraAbbr: EMPTY_ABBR, extraDesc: EMPTY_DESCRIPTION,
      selectedTypeKey: selectedSourceTypeKey,
    };
    executeCommand(new SetSourceCommand(rowIndex, newSnapshot, doc(), currentlySelectedSourceTypes.value,
      `Set source type for row ${rowIndex + 1}`));
  }

  // -------------------------------------------------------------------------
  // Source: function selection
  // -------------------------------------------------------------------------

  function sourceFunctionSelectionChanged(event: Event, rowIndex: number): void {
    const el = event.target as HTMLSelectElement;
    const selectedSourceFunctionKey = parseInt(el.value);
    const selectedSourceFunction = currentlySelectedSourceTypes.value[rowIndex].functions.find(
      (x: MappingTuple) => x.key === selectedSourceFunctionKey
    ) as MappingTuple;
    const row = mappingDocument.value.rows.find((x: MappingRow) => x.index === rowIndex) as MappingRow;

    // For Variable source, default to fader value (key 1) so the variable is immediately trackable
    let extraKey = EMPTY_KEY, extraAbbr = EMPTY_ABBR, extraDesc = EMPTY_DESCRIPTION;
    if (row.source.type.key === VAR_SOURCE_TYPE_KEY) {
      const varExtra = genVarSourceExtraDnA(1);
      extraKey = 1; extraAbbr = varExtra.abbr; extraDesc = varExtra.description;
    }

    const newSnapshot: SourceSnapshot = {
      typeKey: row.source.type.key, typeAbbr: row.source.type.abbr, typeDesc: row.source.type.description,
      funcKey: selectedSourceFunctionKey, funcAbbr: selectedSourceFunction.abbr, funcDesc: selectedSourceFunction.description,
      extraKey, extraAbbr, extraDesc,
      selectedTypeKey: currentlySelectedSourceTypes.value[rowIndex]?.key ?? EMPTY_KEY,
    };
    executeCommand(new SetSourceCommand(rowIndex, newSnapshot, doc(), currentlySelectedSourceTypes.value,
      `Set source function for row ${rowIndex + 1}`));
  }

  // -------------------------------------------------------------------------
  // Source: extra selection (select dropdowns)
  // -------------------------------------------------------------------------

  function sourceExtraSelectionChanged(
    event: Event,
    rowIndex: number,
    extraVariant: SourceExtraVariant = SourceExtraVariant.DEFAULT,
  ): void {
    const el = event.target as HTMLSelectElement;
    const selectedSourceExtraKey = parseInt(el.value);
    let selectedSourceExtra: MappingTuple;

    switch (extraVariant) {
      case SourceExtraVariant.EXTERNAL_KEYBOARD:
        selectedSourceExtra = keyboardSourceExtras.find((x: MappingTuple) => x.key === selectedSourceExtraKey) as MappingTuple;
        break;
      case SourceExtraVariant.EXTERNAL_SEGA_GAMEPAD:
        selectedSourceExtra = segaGamepadSourceExtras.find((x: MappingTuple) => x.key === selectedSourceExtraKey) as MappingTuple;
        break;
      case SourceExtraVariant.EXTERNAL_NERDSEQ_BUTTONS:
        selectedSourceExtra = nerdseqButtonsSourceExtras.find((x: MappingTuple) => x.key === selectedSourceExtraKey) as MappingTuple;
        break;
      default:
        selectedSourceExtra = currentlySelectedSourceTypes.value[rowIndex].extras.find(
          (x: MappingTuple) => x.key === selectedSourceExtraKey
        ) as MappingTuple;
        break;
    }

    const row = mappingDocument.value.rows.find((x: MappingRow) => x.index === rowIndex) as MappingRow;
    const newSnapshot: SourceSnapshot = {
      typeKey: row.source.type.key, typeAbbr: row.source.type.abbr, typeDesc: row.source.type.description,
      funcKey: row.source.function.key, funcAbbr: row.source.function.abbr, funcDesc: row.source.function.description,
      extraKey: selectedSourceExtraKey, extraAbbr: selectedSourceExtra.abbr, extraDesc: selectedSourceExtra.description,
      selectedTypeKey: currentlySelectedSourceTypes.value[rowIndex]?.key ?? EMPTY_KEY,
    };
    executeCommand(new SetSourceCommand(rowIndex, newSnapshot, doc(), currentlySelectedSourceTypes.value,
      `Set source extra for row ${rowIndex + 1}`));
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
   * Handle source extra update from extra components (e.g. CalcSkipSourceExtra, NrpnSourceExtra).
   * Uses debounce to coalesce rapid fader drags into a single undo entry.
   */
  function handleSourceExtraUpdate(rowIndex: number, newExtra: SourceExtra): void {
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
    row.source.extra = newExtra;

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
  // Destination: type selection
  // -------------------------------------------------------------------------

  function destinationTypeSelectionChanged(event: Event, rowIndex: number): void {
    const el = event.target as HTMLSelectElement;
    const selectedDestinationTypeKey = parseInt(el.value);
    const selectedDestinationType = DataModel.destinationTypes.find(
      (x: MappingType) => x.key === selectedDestinationTypeKey
    ) as MappingType;
    const newSnapshot: DestinationSnapshot = {
      typeKey: selectedDestinationTypeKey, typeAbbr: selectedDestinationType.abbr, typeDesc: selectedDestinationType.description,
      funcKey: EMPTY_KEY, funcAbbr: EMPTY_ABBR, funcDesc: EMPTY_DESCRIPTION,
      extraKey: EMPTY_KEY, extraAbbr: EMPTY_ABBR, extraDesc: EMPTY_DESCRIPTION,
      selectedTypeKey: selectedDestinationTypeKey,
    };
    executeCommand(new SetDestinationCommand(rowIndex, newSnapshot, doc(), currentlySelectedDestinationTypes.value,
      `Set destination type for row ${rowIndex + 1}`));
  }

  // -------------------------------------------------------------------------
  // Destination: function selection
  // -------------------------------------------------------------------------

  function destinationFunctionSelectionChanged(event: Event, rowIndex: number, isInit: boolean = false): void {
    const el = event.target as HTMLSelectElement;
    const selectedDestinationFunctionKey = parseInt(el.value);
    const selectedDestinationFunction = currentlySelectedDestinationTypes.value[rowIndex].functions.find(
      (x: MappingTuple) => x.key === selectedDestinationFunctionKey
    ) as MappingTuple;
    const row = mappingDocument.value.rows.find((x: MappingRow) => x.index === rowIndex) as MappingRow;
    const newSnapshot: DestinationSnapshot = {
      typeKey: row.destination.type.key, typeAbbr: row.destination.type.abbr, typeDesc: row.destination.type.description,
      funcKey: selectedDestinationFunctionKey, funcAbbr: selectedDestinationFunction.abbr, funcDesc: selectedDestinationFunction.description,
      extraKey: EMPTY_KEY, extraAbbr: EMPTY_ABBR, extraDesc: EMPTY_DESCRIPTION,
      selectedTypeKey: currentlySelectedDestinationTypes.value[rowIndex]?.key ?? EMPTY_KEY,
    };
    void isInit;
    executeCommand(new SetDestinationCommand(rowIndex, newSnapshot, doc(), currentlySelectedDestinationTypes.value,
      `Set destination function for row ${rowIndex + 1}`));
  }

  // -------------------------------------------------------------------------
  // Destination: extra selection (select dropdowns)
  // -------------------------------------------------------------------------

  function destinationExtraSelectionChanged(
    event: Event,
    rowIndex: number,
    isInit: boolean = false,
    extraVariant: DestinationExtraVariant = DestinationExtraVariant.DEFAULT,
  ): void {
    const el = event.target as HTMLSelectElement;
    const selectedDestinationExtraKey = parseInt(el.value);
    let selectedDestinationExtra: MappingTuple;

    switch (extraVariant) {
      case DestinationExtraVariant.GLOBAL_BUTTONS:
        selectedDestinationExtra = globalButtonsDestinationExtras.find((x: MappingTuple) => x.key === selectedDestinationExtraKey) as MappingTuple;
        break;
      case DestinationExtraVariant.GLOBAL_SCREENS:
        selectedDestinationExtra = globalScreensDestinationExtras.find((x: MappingTuple) => x.key === selectedDestinationExtraKey) as MappingTuple;
        break;
      case DestinationExtraVariant.GLOBAL_MODES:
        selectedDestinationExtra = globalModesDestinationExtras.find((x: MappingTuple) => x.key === selectedDestinationExtraKey) as MappingTuple;
        break;
      case DestinationExtraVariant.VISU_SHADER_SELECT:
        selectedDestinationExtra = visuShaderSelectExtras.find((x: MappingTuple) => x.key === selectedDestinationExtraKey) as MappingTuple;
        break;
      case DestinationExtraVariant.VISU_SHADER_FUNCTIONS:
        selectedDestinationExtra = visuShaderFunctionsExtras.find((x: MappingTuple) => x.key === selectedDestinationExtraKey) as MappingTuple;
        break;
      case DestinationExtraVariant.VISU_MODULATORS:
        selectedDestinationExtra = visuModulatorsExtras.find((x: MappingTuple) => x.key === selectedDestinationExtraKey) as MappingTuple;
        break;
      case DestinationExtraVariant.VISU_ENVELOPES:
        selectedDestinationExtra = visuEnvelopesExtras.find((x: MappingTuple) => x.key === selectedDestinationExtraKey) as MappingTuple;
        break;
      case DestinationExtraVariant.VISU_LFOS:
        selectedDestinationExtra = visuLfosExtras.find((x: MappingTuple) => x.key === selectedDestinationExtraKey) as MappingTuple;
        break;
      default:
        selectedDestinationExtra = currentlySelectedDestinationTypes.value[rowIndex].extras.find(
          (x: MappingTuple) => x.key === selectedDestinationExtraKey
        ) as MappingTuple;
        break;
    }

    const row = mappingDocument.value.rows.find((x: MappingRow) => x.index === rowIndex) as MappingRow;
    const newSnapshot: DestinationSnapshot = {
      typeKey: row.destination.type.key, typeAbbr: row.destination.type.abbr, typeDesc: row.destination.type.description,
      funcKey: row.destination.function.key, funcAbbr: row.destination.function.abbr, funcDesc: row.destination.function.description,
      extraKey: selectedDestinationExtraKey, extraAbbr: selectedDestinationExtra.abbr, extraDesc: selectedDestinationExtra.description,
      selectedTypeKey: currentlySelectedDestinationTypes.value[rowIndex]?.key ?? EMPTY_KEY,
    };
    void isInit;
    executeCommand(new SetDestinationCommand(rowIndex, newSnapshot, doc(), currentlySelectedDestinationTypes.value,
      `Set destination extra for row ${rowIndex + 1}`));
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
   * Handle destination extra update from extra components (e.g. MidiCcDestinationExtra, DualDestinationExtra).
   * Uses debounce to coalesce rapid fader drags into a single undo entry.
   */
  function handleDestExtraUpdate(rowIndex: number, newExtra: DestinationExtra): void {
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
    row.destination.extra = newExtra;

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
  }

  // -------------------------------------------------------------------------
  // Public API
  // -------------------------------------------------------------------------

  return {
    // Enum objects — needed by the template via destructuring
    SourceExtraVariant,
    DestinationExtraVariant,

    // Source handlers
    sourceTypeSelectionChanged,
    sourceFunctionSelectionChanged,
    sourceExtraSelectionChanged,
    handleSourceExtraUpdate,

    // Destination handlers
    destinationTypeSelectionChanged,
    destinationFunctionSelectionChanged,
    destinationExtraSelectionChanged,
    handleDestExtraUpdate,

    // Download helpers
    downloadHtml,
    downloadMarkdown,
    downloadJson,
    downloadMap,
  };
}
