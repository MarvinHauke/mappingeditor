<script setup lang="ts">
import _ from "lodash";
import { ref, shallowRef, computed, onMounted, watch } from 'vue';
import {
  EMPTY_KEY, usesOf, SOURCE_BASE, DESTINATION_BASE,
  type Triplet, type Version,
} from '@/core';
import type { Annotations } from '@/core';
import { MappingDocument, Row as MappingRow, type Variable } from '@/core';

import MidiMonitor from './MidiMonitor.vue';
import VariableMonitor from './VariableMonitor.vue';
import MidiLearnExtra from './MidiLearnExtra.vue';
import RowCommentSection from './RowCommentSection.vue';
import SelectionToolbar from './SelectionToolbar.vue';
import SettingsPanel from './SettingsPanel.vue';
import LogMonitor from './LogMonitor.vue';
import PresetLibraryModal from './PresetLibraryModal.vue';
import LocalImportModal from './LocalImportModal.vue';
import MappingTable from './MappingTable.vue';
import ToastNotifications from './ToastNotifications.vue';
import { useMidi } from '../composables/useMidi';
import { useClipboard } from '../composables/useClipboard';
import { useStaticAnalyzer } from '../composables/useStaticAnalyzer';
import { useWarningLog, type LogChildEntry } from '../composables/useWarningLog';
import { useMappingCache, waitForCacheReady } from '../composables/useMappingCache';
import { useActionHistory, type DeserializationContext } from '../composables/useActionHistory';
import { useVariableUsage } from '../composables/useVariableUsage';
import { useHelpLine, showHelpResult } from '../composables/useHelpLine';
import { idleLine, usesText } from '../composables/helpLine';
import HelpLine from './HelpLine.vue';
import { useSkipAnalysis } from '../composables/useSkipAnalysis';
import { useRowSelection } from '../composables/useRowSelection';
import { usePanelState } from '../composables/usePanelState';
import { useKeyboardShortcuts } from '../composables/useKeyboardShortcuts';
import { useAutoAdvance } from '../composables/useAutoAdvance';
import { useDocumentSerialization } from '../composables/useDocumentSerialization';
import { loadLocalFile, type LoadedFileResult, type ImportPreview, type GhostRow } from '../composables/usePresetImport';
import { useMappingImport } from '../composables/useMappingImport';
import {
  SetRowColorCommand, SetRowCommentCommand,
  SetVariableValueCommand,
} from '../commands';
import { COLOR_PALETTE } from '../constants/colors';
import { useRowEditing } from '../composables/useRowEditing';
import { extraControlOf } from '../composables/fieldChoices';
import { tripletOf, rowNumber, setRowNumberFormat, type TripletView } from '../services/rowWords';
import { sourceShownValue, destinationShownValue } from '../services/rowValues';

const mappingDocument = ref<MappingDocument>(new MappingDocument());
// Vue's UnwrapRef<T> strips private class fields; this accessor restores the correct MappingDocument type for commands
const doc = (): MappingDocument => mappingDocument.value as unknown as MappingDocument;
const fileInput = ref<HTMLInputElement | null>(null);
const showPresetLibraryModal = ref(false);
const importPreview = ref<ImportPreview | null>(null);
const showLocalImportModal = ref(false);
const localImportDoc = shallowRef<MappingDocument | null>(null);
const localImportFileName = ref('');
const localImportAnnotations = shallowRef<Annotations>({ rowComments: {}, rowColors: {}, globalComment: '' });

// Skip analysis composable
const { isRowSkipped } = useSkipAnalysis(mappingDocument);


// Row comments storage (keyed by row index)
const rowComments = ref<Record<number, string>>({});

// The mapping's global comment (Annotations, plan 0001 Decision 17); not part of the .MAP
const globalComment = ref('');

// Row selection composable
const {
  selectedRowIndices,
  lastClickedRowIndex,
  expandedCommentRowIndex,
  sortedSelectedIndices,
  canMoveUp,
  canMoveDown,
  handleRowClick,
  handleScrollToRow,
  clearRowSelection,
  isRowSelected
} = useRowSelection(70, rowComments);

// Row colors storage (keyed by row index)
const rowColors = ref<Map<number, string>>(new Map());

// Toast notifications component ref
const toastNotifications = ref<InstanceType<typeof ToastNotifications> | null>(null);

function showToast(message: string, type: 'success' | 'info' | 'warning' | 'error' = 'info', duration = 5000): void {
  // Show toast notification
  toastNotifications.value?.show(message, type, duration);

  // Also log to warning log (success messages go to info log)
  if (type === 'info' || type === 'success') {
    logInfo('system', message);
  } else if (type === 'warning') {
    logWarning('system', message);
  } else {
    logError('system', message);
  }
}


// Panel state composable (expanded/visibility/localStorage persistence)
const {
  settingsPanelExpanded,
  midiMonitorExpanded,
  variableMonitorExpanded,
  selectionToolbarExpanded,
  logMonitorExpanded,
  showSelectionToolbar,
  showMidiMonitor,
  showVariableMonitor,
  showLogMonitor,
  midiLearnAutoAdvance,
  pasteAutoAdvance,
  vimKeys,
  displayRowIndexAsHex,
  initDisplayPreferences,
  watchDisplayRowIndexAsHex
} = usePanelState();

// Track which row should auto-start MIDI learn
const midiLearnAutoStartRow = ref<number | null>(null);

// Track last learned MIDI message globally to prevent duplicates
const lastLearnedMidiMessage = ref<string | null>(null);

const { isSupported: midiSupported } = useMidi();

// Static Logic Analyzer
const {
  warnings: analyzerWarnings,
  warningCount,
  errorCount,
  analyzeDocument,
  getRowWarnings,
  rowHasWarnings,
  noticeWarning: noticeAnalyzerWarning,
  unnoticeWarning: unnoticeAnalyzerWarning
} = useStaticAnalyzer(mappingDocument, displayRowIndexAsHex);

// Variable Usage tracking
const { variableUsage } = useVariableUsage(mappingDocument);

/** Who reads and writes each variable and row (the core's usesOf; plan 0003 Decision 10). */
const uses = computed(() => usesOf(mappingDocument.value as MappingDocument));

// Row numbers on the line and in undo descriptions follow Settings → Row Index Format (plan 0003, Decision 16)
watch(displayRowIndexAsHex, (asHex) => setRowNumberFormat(asHex), { immediate: true });

// Help line (plan 0003): the hovered or focused element's data-help, else the idle line
const { text: helpText, serial: helpSerial, isError: helpIsError } = useHelpLine();
const helpLineText = computed(() => helpText.value ?? idleLine(mappingDocument.value as MappingDocument, uses.value)); // the cast: Vue's UnwrapRef
/** The row number's help: who uses its result, its warnings, how to select it ("Row 1F · read by row 24 · selects it …"). */
const rowIndexHelp = (index: number): string => {
  const warnings = rowHasWarnings(index) ? [getRowWarnings(index).map((w) => w.message).join('; ')] : [];
  return [`Row ${rowNumber(index)}`, ...warnings, usesText(uses.value.rows[index], index), 'selects it', 'Shift+click a range, Ctrl/Cmd+click adds one']
    .filter(Boolean).join(' · ');
};
// Warning Log
const {
  addEntry: logAddEntry,
  addInfo: logInfo,
  addWarning: logWarning,
  addError: logError,
} = useWarningLog();

// Mapping Cache (A/B toggle)
const {
  activeSlot,
  isLockedA,
  isLockedB,
  isCurrentLocked,
  hasDataA,
  hasDataB,
  switchToA,
  switchToB,
  toggleLockA,
  toggleLockB,
  saveToActiveSlot,
  loadFromSlot
} = useMappingCache();

// Action History (Undo/Redo) with per-slot support
const actionHistoryContext: DeserializationContext = {
  rowColors: rowColors.value,
  rowComments: rowComments.value,
  mappingDocument: doc()
};

const {
  canUndo,
  canRedo,
  undoDescription,
  redoDescription,
  history: undoHistory,
  redoHistory,
  executeCommand,
  pushCommand,
  stepCommand,
  endStepRun,
  undo,
  redo,
  clearCurrentHistory
} = useActionHistory({
  activeSlot,
  isLockedA,
  isLockedB,
  context: actionHistoryContext,
  onExecute: (cmd, slot) => {
    logInfo('command', `[Slot ${slot === 'A' ? '1' : '2'}] ${cmd.getDescription()}`);
    showHelpResult(`Done: ${cmd.getDescription()} · Ctrl+Z undoes`); // plan 0003 Decision 11
  },
  onUndo: (cmd, slot) => {
    logInfo('command', `[Slot ${slot === 'A' ? '1' : '2'}] Undid: ${cmd.getDescription()}`);
    showHelpResult(`Undone: ${cmd.getDescription()}`);
  },
  onRedo: (cmd, slot) => {
    logInfo('command', `[Slot ${slot === 'A' ? '1' : '2'}] Redid: ${cmd.getDescription()}`);
    showHelpResult(`Redone: ${cmd.getDescription()}`);
  }
});

// Clipboard functionality via composable
const {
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
  moveRowsUp,
  moveRowsDown,
  copySource,
  pasteSource,
  clearSource,
  copyDestination,
  pasteDestination,
  clearDestination
} = useClipboard({
  mappingDocument,
  rowComments,  // Pass rowComments so they swap with rows
  executeCommand  // Enable undo/redo for clipboard operations
});

// Document serialization & cache management
const {
  deserializeToDocument,
  scheduleCacheSave,
  handleSlotSwitch
} = useDocumentSerialization({
  mappingDocument,
  doc,
  rowColors,
  rowComments,
  globalComment,
  clearRowSelection,
  analyzeDocument,
  reset,
  logInfo,
  showToast,
  activeSlot,
  isCurrentLocked,
  saveToActiveSlot,
  switchToA,
  switchToB,
  toggleLockA,
  toggleLockB,
  loadFromSlot
});

// Import into the active slot (LocalImportModal, PresetLibraryModal): one undo step
const { slotIsEmpty, importIntoSlot, reportWarnings } = useMappingImport({
  doc,
  rowComments,
  rowColors,
  globalComment,
  executeCommand,
  analyze: () => runAnalysis(),
  showToast,
  notify: (message, type, duration) => toastNotifications.value?.show(message, type, duration),
});

// A row's stored words for the lookup (plan 0002, step 4): the drop-downs and labels come from the core
const sourceTriplet = (row: { source: TripletView }): Triplet => tripletOf(row.source);
/** A source or destination waiting for a MIDI learn: its Learn control shows beside the row. */
const isMidiLearnSource = (row: { source: TripletView }): boolean => extraControlOf('source', tripletOf(row.source)) === 'learn';
const isMidiLearnDestination = (row: { destination: TripletView }): boolean => extraControlOf('destination', tripletOf(row.destination)) === 'learn';
const destinationTriplet = (row: { destination: TripletView }): Triplet => tripletOf(row.destination);
/** The mapping's version: I2C extras read differently below 3.03 (Decision 16). */
const mappingVersion = (): Version => mappingDocument.value.header;

// Helper function for MIDI learn source function update
function handleMidiLearned(side: 'source' | 'destination', rowIndex: number, result: { function: number; extra: number }): void {
  if (side === 'source') applySourceLearn(rowIndex, result);
  else applyDestinationLearn(rowIndex, result);
  // Reset auto-start flag and advance to next MIDI Learn row
  midiLearnAutoStartRow.value = null;
  handleMidiLearnComplete(rowIndex);
}

// Handle MIDI learn completion - auto-advance to next MIDI Learn row if enabled
function handleMidiLearnComplete(currentRowIndex: number): void {
  if (!midiLearnAutoAdvance.value) return;
  
  // Find the next row with MIDI Learn (source MIDI Learn OR destination MIDI CC Learn)
  let nextLearnRowIndex = -1;
  for (let i = currentRowIndex + 1; i < mappingDocument.value.rows.length; i++) {
    const row = mappingDocument.value.rows[i];
    
    // Check for source MIDI Learn (MIDI/CC/NRPN with Learn function)
    const isSourceMidiLearn = isMidiLearnSource(row);
    
    // Check for destination MIDI CC Learn
    const isDestMidiLearn = isMidiLearnDestination(row);
    
    if (isSourceMidiLearn || isDestMidiLearn) {
      nextLearnRowIndex = i;
      break;
    }
  }
  
  // If found, select that row and trigger auto-start
  if (nextLearnRowIndex !== -1) {
    selectedRowIndices.value.clear();
    selectedRowIndices.value.add(nextLearnRowIndex);
    expandedCommentRowIndex.value = null;
    selectedRowIndices.value = new Set(selectedRowIndices.value);
    
    // Set the auto-start flag for the next row
    midiLearnAutoStartRow.value = nextLearnRowIndex;
    
    // Scroll into view
    const rowElement = document.querySelector(`[data-row-index="${nextLearnRowIndex}"]`);
    if (rowElement) {
      rowElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
}

// Variable slider handler
function updateVariableValue(variableIndex: number, value: number): void {
  if (variableIndex >= 0 && variableIndex < mappingDocument.value.variables.length) {
    const cmd = new SetVariableValueCommand(variableIndex, value, doc());
    executeCommand(cmd);
    scheduleCacheSave();
  }
}

// Multi-selection toolbar handlers
function handleMultiCut(): void {
  cutRows(sortedSelectedIndices.value);
}

function handleMultiCopy(): void {
  const indices = sortedSelectedIndices.value;
  if (indices.length === 1) {
    copyRow(indices[0]);
  } else if (indices.length > 1) {
    copyRows(indices);
  }
}

function handleMultiPaste(): void {
  if (sortedSelectedIndices.value.length > 0) {
    const startIndex = sortedSelectedIndices.value[0];

    // For single row paste, use handlePasteRow to get auto-advance behavior
    if (hasCopiedRow.value && sortedSelectedIndices.value.length === 1) {
      handlePasteRow(startIndex);
    } else {
      // For multi-row paste, use pasteRows directly (no auto-advance)
      pasteRows(startIndex);
    }
  }
}

function handleMultiMoveUp(): void {
  const result = moveRowsUp(sortedSelectedIndices.value);
  selectedRowIndices.value = new Set(result.newIndices);
  handleMoveWarnings(result.referenceUpdateResult);
}

function handleMultiMoveDown(): void {
  const result = moveRowsDown(sortedSelectedIndices.value);
  selectedRowIndices.value = new Set(result.newIndices);
  handleMoveWarnings(result.referenceUpdateResult);
}

// Auto-advance composable (paste + advance to next row)
const {
  advanceToNextRow,
  handlePasteRow,
  handlePasteSource,
  handlePasteDestination
} = useAutoAdvance({
  selectedRowIndices,
  expandedCommentRowIndex,
  pasteAutoAdvance,
  totalRowCount: 70,
  pasteRow,
  pasteSource,
  pasteDestination
});

// Track accumulated reference updates for toast deduplication
let accumulatedReferenceCount = 0;
let accumulatedWarnings: Array<{ message: string; type: string }> = [];
let toastDebounceTimer: ReturnType<typeof setTimeout> | null = null;

function handleMoveWarnings(result: { updatedCount: number; warnings: Array<{ message: string; type: string }> }): void {
  // Accumulate reference count
  accumulatedReferenceCount += result.updatedCount;
  
  // Accumulate unique warnings
  const definitionOrderWarnings = result.warnings.filter(w => w.type === 'definition_order');
  for (const warning of definitionOrderWarnings) {
    if (!accumulatedWarnings.some(w => w.message === warning.message)) {
      accumulatedWarnings.push(warning);
    }
  }

  // Clear existing timer
  if (toastDebounceTimer) {
    clearTimeout(toastDebounceTimer);
  }

  // Debounce: show toast after 1 second of no moves
  toastDebounceTimer = setTimeout(() => {
    if (accumulatedReferenceCount > 0) {
      const msg = `Updated ${accumulatedReferenceCount} row reference${accumulatedReferenceCount > 1 ? 's' : ''}.`;
      showToast(msg, 'info');
      accumulatedReferenceCount = 0;
    }

    // Show accumulated warnings
    for (const warning of accumulatedWarnings) {
      showToast(warning.message, 'warning', 8000);
    }
    accumulatedWarnings = [];
  }, 1000);
}

function handleMultiClear(): void {
  clearRows(sortedSelectedIndices.value);
}

/**
 * Handle "noticing" a warning — moves it from row display to log monitor
 */
function handleNoticeWarning(warningId: string): void {
  const warning = noticeAnalyzerWarning(warningId);
  if (warning) {
    const logType = warning.severity === 'error' ? 'error' as const : warning.severity === 'warning' ? 'warning' as const : 'info' as const;
    const entryId = logAddEntry({
      type: logType,
      source: 'analyzer',
      message: warning.message,
      rowIndex: warning.rowIndex,
      details: warning.details,
      noticed: true,
      analyzerWarningId: warningId
    });
    // Entry is already marked as noticed
    void entryId;
  }
}

/**
 * Handle un-noticing a warning from the log monitor — restores it to row display
 */
function handleUnnoticeWarning(analyzerWarningId: string): void {
  unnoticeAnalyzerWarning(analyzerWarningId);
}

function setRowColor(color: string | null): void {
  for (const idx of selectedRowIndices.value) {
    const colorValue = color && COLOR_PALETTE[color] ? COLOR_PALETTE[color] : null;
    const cmd = new SetRowColorCommand(idx, colorValue, rowColors.value);
    executeCommand(cmd);
  }
  // Note: Vue 3 tracks Map operations, no need to create new Map
}

// O(1) lookup: target rowIndex → GhostRow
const previewRowMap = computed(() => {
  const map = new Map<number, GhostRow>();
  if (!importPreview.value) return map;
  const { targetIndex, ghostRows } = importPreview.value;
  ghostRows.forEach((gr, i) => map.set(targetIndex + i, gr));
  return map;
});

function isCutBoundaryRow(rowIndex: number): boolean {
  if (!importPreview.value || importPreview.value.cutCount === 0) return false;
  const { targetIndex, ghostRows } = importPreview.value;
  return rowIndex === targetIndex + ghostRows.length - 1;
}

function getRowPreviewClass(rowIndex: number): string | null {
  if (!importPreview.value) return null;
  return previewRowMap.value.has(rowIndex) ? 'row--preview-insert' : null;
}

async function onLocalFileSelected(file: File): Promise<void> {
  try {
    const result: LoadedFileResult = await loadLocalFile(file);
    localImportDoc.value = result.doc;
    localImportAnnotations.value = {
      rowComments: result.rowComments,
      rowColors: result.rowColors,
      globalComment: result.globalComment,
    };
    localImportFileName.value = file.name;
    reportWarnings(`Opened ${file.name}`, result.warnings, result.notes);
    showPresetLibraryModal.value = false;
    showLocalImportModal.value = true;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    showToast(`Failed to load "${file.name}": ${msg}`, 'error');
  }
}

// Clear preview when modals are closed
watch(showPresetLibraryModal, (v) => {
  if (!v) importPreview.value = null;
});

watch(showLocalImportModal, (v) => {
  if (!v) importPreview.value = null;
});

// The mapping table: its cursor takes the keys, its popups edit
const mappingTable = ref<InstanceType<typeof MappingTable> | null>(null);

// Keyboard shortcuts composable (registers/unregisters event listeners)
useKeyboardShortcuts({
  selectedRowIndices,
  sortedSelectedIndices,
  isCurrentLocked,
  pasteAutoAdvance,
  hasCopiedRow,
  hasCopiedRows,
  vimKeys,
  table: () => mappingTable.value,
  isModalOpen: () => showPresetLibraryModal.value || showLocalImportModal.value,
  handleSlotSwitch,
  undo,
  redo,
  copyRow,
  copyRows,
  cutRows,
  pasteRow,
  pasteRows,
  clearRow,
  clearRows,
  clearRowSelection,
  advanceToNextRow
});

onMounted(async () => {
  // Load row index display preference from localStorage
  initDisplayPreferences();

  // Auto-restore the active slot from IndexedDB cache
  await waitForCacheReady();
  const cached = loadFromSlot(activeSlot.value);
  if (cached && deserializeToDocument(cached)) {
    logInfo('system', `Auto-restored Slot ${activeSlot.value === 'A' ? '1' : '2'} from cache`);
  }
});

// Re-run analysis when row index display format changes
watchDisplayRowIndexAsHex(() => analyzeDocument());

// Auto-save to cache when document changes
watch(
  () => mappingDocument.value,
  () => {
    scheduleCacheSave();
  },
  { deep: true }
);

// Also save when colors or comments change
watch(rowColors, () => scheduleCacheSave(), { deep: true });
watch(rowComments, () => scheduleCacheSave(), { deep: true });
watch(globalComment, () => scheduleCacheSave());

// Watch for slot switching (history automatically switches with activeSlot)
watch(activeSlot, (newSlot, oldSlot) => {
  if (newSlot !== oldSlot) {
    logInfo('system', `Switched to Slot ${newSlot === 'A' ? '1' : '2'} (undo history preserved)`);
  }
});

function reset() {
  // Check lock state before resetting
  if (isCurrentLocked.value) {
    return;
  }

  if (fileInput.value) {
    fileInput.value.value = '';
  }
  mappingDocument.value = new MappingDocument();
  clearRowSelection();
  rowComments.value = {};
  rowColors.value.clear(); // Clear Map but preserve reference for undo commands
  globalComment.value = '';
  clearCurrentHistory(); // Clear undo history when resetting
  // Clear analysis warnings for empty document
  analyzeDocument();
}

function runAnalysis(): void {
  analyzeDocument();

  // Collect all current warnings as child entries
  const children: LogChildEntry[] = [];
  for (const rowWarnings of analyzerWarnings.value.values()) {
    for (const warning of rowWarnings) {
      children.push({
        type: warning.severity === 'error' ? 'error'
            : warning.severity === 'warning' ? 'warning'
            : 'info',
        message: warning.message,
        rowIndex: warning.rowIndex,
        details: warning.details,
      });
    }
  }

  if (children.length > 0) {
    const hasErrors = children.some(c => c.type === 'error');
    logAddEntry({
      type: hasErrors ? 'error' : 'warning',
      source: 'analyzer',
      message: `Analysis: ${children.length} issue${children.length !== 1 ? 's' : ''} found`,
      children,
    });
  } else {
    logInfo('analyzer', 'Analysis complete — no issues found');
  }
}

// Row field editing: source/destination base, function, extra selection + download helpers
const editing = useRowEditing({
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
});
const { applySourceLearn, applyDestinationLearn, downloadHtml, downloadMarkdown, downloadJson, downloadMap } = editing;

</script>
<template>
  <!-- Toast Notifications -->
  <ToastNotifications ref="toastNotifications" />

  <HelpLine :text="helpLineText" :serial="helpSerial" :error="helpIsError" />

  <header>
    <div class="pt-5">
      <img alt="NerdSeq Logo" class="logo" src="/src/assets/images/nerdseq-logo.png" height="100" />
      <h2 class="pt-3">Mapping File Editor</h2>
    </div>
  </header>

  <!-- Panel bar: flex container keeps all panels adjacent without JS position math -->
  <div id="panel-bar">

  <!-- Settings Panel (rightmost) -->
  <SettingsPanel
    v-model:display-row-index-as-hex="displayRowIndexAsHex"
    v-model:show-selection-toolbar="showSelectionToolbar"
    v-model:show-midi-monitor="showMidiMonitor"
    v-model:show-variable-monitor="showVariableMonitor"
    v-model:show-log-monitor="showLogMonitor"
    v-model:midi-learn-auto-advance="midiLearnAutoAdvance"
    v-model:paste-auto-advance="pasteAutoAdvance"
    v-model:vim-keys="vimKeys"
    :header-text="mappingDocument.header.headerText"
    :firmware-major="mappingDocument.header.majorVersion"
    :firmware-minor="mappingDocument.header.minorVersion"
    @expanded-change="settingsPanelExpanded = $event"
  />

  <!-- Selection Toolbar (docked to left of Settings) -->
  <SelectionToolbar
    v-if="showSelectionToolbar"
    :selected-count="selectedRowIndices.size"
    :has-copied-row="hasCopiedRow"
    :has-copied-rows="hasCopiedRows"
    :can-move-up="canMoveUp"
    :can-move-down="canMoveDown"
    :is-locked="isCurrentLocked"
    :active-slot="activeSlot"
    :is-locked-a="isLockedA"
    :is-locked-b="isLockedB"
    :has-data-a="hasDataA"
    :has-data-b="hasDataB"
    :file-name="mappingDocument.header.fileName"
    :global-comment="globalComment"
    @update:file-name="mappingDocument.header.fileName = $event"
    @update:global-comment="globalComment = $event ?? ''"
    @expanded-change="selectionToolbarExpanded = $event"
    @cut="handleMultiCut"
    @copy="handleMultiCopy"
    @paste="handleMultiPaste"
    @move-up="handleMultiMoveUp"
    @move-down="handleMultiMoveDown"
    @clear="handleMultiClear"
    @set-color="setRowColor"
    @cancel="clearRowSelection"
    @switch-slot="handleSlotSwitch"
    @reset="reset"
    @local-file-selected="onLocalFileSelected"
    @open-preset-library="showLocalImportModal = false; showPresetLibraryModal = true"
    @download-html="downloadHtml"
    @download-markdown="downloadMarkdown(false)"
    @download-markdown-ns="downloadMarkdown(true)"
    @download-json="downloadJson"
    @download-map="downloadMap"
  />

  <!-- MIDI Monitor (docked to left of Selection Toolbar) -->
  <MidiMonitor
    v-if="midiSupported && showMidiMonitor"
    @expanded-change="midiMonitorExpanded = $event"
  />

  <!-- Variable Monitor (docked to left of MIDI Monitor) -->
  <VariableMonitor
    v-if="showVariableMonitor"
    :variables="mappingDocument.variables"
    :variable-usage="variableUsage"
    :uses="uses"
    :display-row-index-as-hex="displayRowIndexAsHex"
    :rows="mappingDocument.rows"
    :warning-count="warningCount"
    :error-count="errorCount"
    @expanded-change="variableMonitorExpanded = $event"
    @scroll-to-row="handleScrollToRow"
    @analyze="runAnalysis"
  />

  <!-- Log Monitor (docked to left of Variable Monitor) -->
  <LogMonitor
    v-if="showLogMonitor"
    :display-row-index-as-hex="displayRowIndexAsHex"
    :undo-history="undoHistory"
    :redo-history="redoHistory"
    :can-undo="canUndo"
    :can-redo="canRedo"
    :undo-description="undoDescription"
    :redo-description="redoDescription"
    :active-slot="activeSlot"
    @undo="undo"
    @redo="redo"
    @expanded-change="logMonitorExpanded = $event"
    @scroll-to-row="handleScrollToRow"
    @unnotice-warning="handleUnnoticeWarning"
  />

  </div><!-- end panel-bar -->

  <!-- Preset Library Modal -->
  <PresetLibraryModal
    v-if="showPresetLibraryModal"
    :mapping-document="mappingDocument"
    :slot-is-empty="slotIsEmpty"
    :is-locked="isCurrentLocked"
    :import-into-slot="importIntoSlot"
    :report-warnings="reportWarnings"
    :show-toast="showToast"
    @close="showPresetLibraryModal = false"
    @preview-change="importPreview = $event"
  />

  <!-- Local Import Modal -->
  <LocalImportModal
    v-if="showLocalImportModal && localImportDoc"
    :loaded-doc="localImportDoc"
    :loaded-annotations="localImportAnnotations"
    :file-name="localImportFileName"
    :mapping-document="mappingDocument"
    :slot-is-empty="slotIsEmpty"
    :is-locked="isCurrentLocked"
    :import-into-slot="importIntoSlot"
    @close="showLocalImportModal = false"
    @preview-change="importPreview = $event"
  />

  <main>
    <div id="docEditor" class="pt-3">
      <MappingTable
        ref="mappingTable"
        class="pt-3"
        :rows="(mappingDocument.rows as MappingRow[])"
        :variables="(mappingDocument.variables as Variable[])"
        :version="mappingDocument.header"
        :is-locked="isCurrentLocked"
        :display-row-index-as-hex="displayRowIndexAsHex"
        :editing="editing"
        :selected="selectedRowIndices"
        :colors="rowColors"
        :has-warning="rowHasWarnings"
        :is-skipped="isRowSkipped"
        :number-help="rowIndexHelp"
        :row-class="getRowPreviewClass"
        @row-click="handleRowClick"
        @clear-row="clearRow"
      >
        <template #beside="{ row }">
          <MidiLearnExtra
            v-if="isMidiLearnSource(row)"
            side="source"
            :triplet="sourceTriplet(row)"
            :is-locked="isCurrentLocked"
            :auto-start="midiLearnAutoStartRow === row.index"
            :last-learned-message="lastLearnedMidiMessage"
            @update-last-message="(msg: string) => lastLearnedMidiMessage = msg"
            @learned="(r) => handleMidiLearned('source', row.index, r)"
          />
          <MidiLearnExtra
            v-if="isMidiLearnDestination(row)"
            side="destination"
            :triplet="destinationTriplet(row)"
            :is-locked="isCurrentLocked"
            :auto-start="midiLearnAutoStartRow === row.index"
            :last-learned-message="lastLearnedMidiMessage"
            @update-last-message="(msg: string) => lastLearnedMidiMessage = msg"
            @learned="(r) => handleMidiLearned('destination', row.index, r)"
          />
        </template>
        <template #detail="{ row }">
          <!-- Comment section (unfolds only when single row is selected) -->
          <RowCommentSection
            v-if="expandedCommentRowIndex === row.index"
            :row-index="row.index"
            :source-empty="row.source.type.key === EMPTY_KEY"
            :destination-empty="row.destination.type.key === EMPTY_KEY"
            :has-copied-source="hasCopiedSource"
            :has-copied-destination="hasCopiedDestination"
            :warnings="getRowWarnings(row.index)"
            :source-value="sourceShownValue(row.source, mappingDocument.variables)"
            :destination-value="destinationShownValue(row.destination, mappingDocument.variables, mappingVersion())"
            :is-source-skip="row.source.type.key === SOURCE_BASE.SKIP"
            :is-destination-skip="row.destination.type.key === DESTINATION_BASE.SKIP"
            :source-skip-active="row.source.type.key === SOURCE_BASE.SKIP && row.source.function.key !== EMPTY_KEY && Math.floor(row.source.function.key / 6) + 1 > 0"
            :destination-skip-active="row.destination.type.key === DESTINATION_BASE.SKIP && row.destination.function.key !== EMPTY_KEY && Math.floor(row.destination.function.key / 6) + 1 > 0"
            :is-locked="isCurrentLocked"
            :model-value="rowComments[row.index] || ''"
            @update:model-value="(val) => executeCommand(new SetRowCommentCommand(row.index, val, rowComments))"
            @copy-source="copySource"
            @paste-source="handlePasteSource"
            @clear-source="clearSource"
            @copy-destination="copyDestination"
            @paste-destination="handlePasteDestination"
            @clear-destination="clearDestination"
            @notice-warning="(warningId: string) => handleNoticeWarning(warningId)"
          />
        </template>
        <template #overlay="{ row }">
          <!-- Ghost overlay: shows incoming row data during import preview -->
          <div v-if="previewRowMap.has(row.index)" class="ghost-overlay" aria-hidden="true">
            <span class="ghost-src">← {{ previewRowMap.get(row.index)!.srcIndex }}</span>
            <span class="ghost-content">
              {{ previewRowMap.get(row.index)!.sourceType }}/{{ previewRowMap.get(row.index)!.sourceFunc }}
              → {{ previewRowMap.get(row.index)!.destType }}/{{ previewRowMap.get(row.index)!.destFunc }}
            </span>
            <span v-if="isCutBoundaryRow(row.index)" class="ghost-cut-badge">
              ↕ {{ importPreview!.cutCount }} cut
            </span>
          </div>
        </template>
      </MappingTable>
      <div id="variablesContainer" class="pt-3"></div>
    </div>
  </main>
</template>

<style scoped>
/* Panel bar: replaces individual JS-calculated right positions with CSS flex layout.
   Panels inside are positioned relative to the container, not fixed to the viewport. */
#panel-bar {
  position: fixed;
  top: 10px;
  right: 10px;
  display: flex;
  flex-direction: row-reverse;
  align-items: flex-start;
  gap: 8px;
  z-index: 1000;
  /* The bar is as tall as its tallest panel: only the panels take clicks, not the gaps below the others */
  pointer-events: none;
}

#panel-bar > :deep(*) {
  pointer-events: auto;
}

#panel-bar :deep(.base-panel) {
  position: relative !important;
  top: 0 !important;
  right: auto !important;
  transform: none !important;
  z-index: auto;
}

h2 {
  color: var(--color-text-yellow);
}

/* File input label wrapping MenuButton */
#fileInputLabel {
  display: inline-block;
  cursor: pointer;
}

#fileInputLabel :deep(.menu-btn):hover {
  background-color: var(--color-hover) !important;
  color: var(--color-text-primary) !important;
}

/* Download container styles */
.download-label {
  display: block;
  font-weight: bold;
  margin-bottom: 8px;
}

.download-buttons {
  display: inline-flex;
}

/* Analyze button warning state */
.analyze-btn.analyze-warning {
  background-color: #ffc107 !important;
  color: #000 !important;
}

/* Ghost overlay for import preview */
.ghost-overlay {
  position: absolute;
  /* Starts after the row number */
  left: 5ch;
  top: 0;
  right: 0;
  bottom: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 10px;
  pointer-events: none;
  font-size: 11px;
  font-weight: bold;
  color: #34cc99;
  background: rgba(5, 20, 15, 0.72);
  overflow: hidden;
  white-space: nowrap;
  z-index: 2;
  letter-spacing: 0.02em;
}

.ghost-src {
  color: rgba(52, 204, 153, 0.55);
  flex-shrink: 0;
  font-size: 10px;
  font-weight: normal;
}

.ghost-content {
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
  text-shadow: 0 0 6px rgba(52, 204, 153, 0.4);
}

.ghost-cut-badge {
  margin-left: auto;
  padding: 1px 5px;
  background: rgba(255, 80, 40, 0.15);
  border: 1px solid rgba(255, 80, 40, 0.7);
  color: rgba(255, 100, 50, 1);
  font-size: 9px;
  font-weight: bold;
  flex-shrink: 0;
  letter-spacing: 0;
}

/* Import preview overlays (7.5) */
:deep(.row--preview-insert) {
  outline: 2px dashed rgba(52, 204, 153, 0.5);
  background-color: rgba(52, 204, 153, 0.08) !important;
}

:deep(.row--preview-replace) {
  outline: 2px dashed rgba(220, 170, 0, 0.6);
  background-color: rgba(220, 170, 0, 0.08) !important;
}

.btn:hover {
  background-color: var(--color-hover) !important;
  color: var(--color-text-primary);
}

#buttonReset {
  background-color: var(--color-reset) !important;
}

#buttonReset:hover {
  background-color: var(--color-reset-hover) !important;
}

/* Locked state overlay for editor */
.editor-locked-overlay {
  position: relative;
}

.editor-locked-overlay::after {
  content: 'LOCKED';
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: rgba(220, 53, 69, 0.9);
  color: #fff;
  padding: 10px 30px;
  font-size: 24px;
  font-weight: bold;
  border-radius: 4px;
  pointer-events: none;
}

</style>
