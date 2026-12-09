<script setup lang="ts">
import _ from "lodash";
import { ref, shallowRef, computed, nextTick, onMounted, onUnmounted, watch } from 'vue';
import {
  usesOf,
  type FieldName, type Mark, type Side,
} from '@/core';
import type { Annotations } from '@/core';
import { MappingDocument, Row as MappingRow, type Variable } from '@/core';

import MidiMonitor from './MidiMonitor.vue';
import VariablesPanel from './VariablesPanel.vue';
import SelectionPanel from './SelectionPanel.vue';
import LeftColumn from './LeftColumn.vue';
import { useLeftColumn } from '../composables/useLeftColumn';
import { TAB_NAMES } from '../composables/leftTabs';
import SettingsMenu from './SettingsMenu.vue';
import FileMenu from './FileMenu.vue';
import AppHeader from './AppHeader.vue';
import SlotSwitch from './SlotSwitch.vue';
import LogMonitor from './LogMonitor.vue';
import PresetLibraryModal from './PresetLibraryModal.vue';
import LocalImportModal from './LocalImportModal.vue';
import MappingTable from './MappingTable.vue';
import ToastNotifications from './ToastNotifications.vue';
import { useRowActions } from '../composables/useRowActions';
import { useBlockActions } from '../composables/useBlockActions';
import { useStaticAnalyzer } from '../composables/useStaticAnalyzer';
import { useWarningLog, type LogChildEntry } from '../composables/useWarningLog';
import { useMappingCache, waitForCacheReady } from '../composables/useMappingCache';
import { useActionHistory, type DeserializationContext } from '../composables/useActionHistory';
import { useVariableUsage } from '../composables/useVariableUsage';
import { useHelpLine, showHelpError, showHelpResult } from '../composables/useHelpLine';
import { idleLine, usesText } from '../composables/helpLine';
import HelpLine from './HelpLine.vue';
import AppShell from './AppShell.vue';
import { keyHelpOpen } from '../composables/keyHelp';
import { useSkipAnalysis } from '../composables/useSkipAnalysis';
import { useRowSelection } from '../composables/useRowSelection';
import { usePanelState } from '../composables/usePanelState';
import { useKeyboardShortcuts } from '../composables/useKeyboardShortcuts';
import { useDocumentSerialization } from '../composables/useDocumentSerialization';
import { loadLocalFile, type LoadedFileResult, type ImportPreview, type GhostRow } from '../composables/usePresetImport';
import { useMappingImport } from '../composables/useMappingImport';
import {
  BatchCommand, SetRowColorCommand, SetRowCommentCommand,
  SetVariableValueCommand,
} from '../commands';
import { COLOR_PALETTE } from '../constants/colors';
import { useRowEditing } from '../composables/useRowEditing';
import { useMidiLearn } from '../composables/useMidiLearn';
import { rowNumber, rowsText, setRowNumberFormat } from '../services/rowWords';
import { shownBy } from '../composables/selectionView';

const mappingDocument = ref<MappingDocument>(new MappingDocument());
// Vue's UnwrapRef<T> strips private class fields; this accessor restores the correct MappingDocument type
const doc = (): MappingDocument => mappingDocument.value as unknown as MappingDocument;
const showPresetLibraryModal = ref(false);
const importPreview = ref<ImportPreview | null>(null);
const showLocalImportModal = ref(false);
const localImportDoc = shallowRef<MappingDocument | null>(null);
const localImportFileName = ref('');
const localImportAnnotations = shallowRef<Annotations>({ rowComments: {}, rowColors: {}, globalComment: '' });

// Skip analysis composable
const { skippedBy } = useSkipAnalysis(doc);


// Row comments storage (keyed by row index)
const rowComments = ref<Record<number, string>>({});

// The mapping's global comment (Annotations, plan 0001 Decision 17); not part of the .MAP
const globalComment = ref('');

// Row selection composable
const {
  selectedRowIndex,
  handleRowClick,
  handleScrollToRow,
  clearRowSelection
} = useRowSelection();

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


// Panel state composable (which panels show and the settings, kept in localStorage)
const {
  showSelectionToolbar,
  showMidiMonitor,
  showVariableMonitor,
  showLogMonitor,
  midiLearnAutoAdvance,
  vimKeys,
  displayRowIndexAsHex,
  initDisplayPreferences,
  watchDisplayRowIndexAsHex
} = usePanelState();


const leftColumn = useLeftColumn(showSelectionToolbar, showMidiMonitor);
const { tabs: leftTabs, splitHeight } = leftColumn;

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
} = useStaticAnalyzer(mappingDocument);

// Variable Usage tracking
const { variableUsage } = useVariableUsage(mappingDocument);

/** Who reads and writes each variable and row (the core's usesOf; plan 0003 Decision 10). */
const uses = computed(() => usesOf(doc()));

// Row numbers on the line and in undo descriptions follow Settings → Row Index Format (plan 0003, Decision 16)
watch(displayRowIndexAsHex, (asHex) => setRowNumberFormat(asHex), { immediate: true });

// Help line (plan 0003): the hovered or focused element's data-help, else the idle line
const { text: helpText, serial: helpSerial, isError: helpIsError } = useHelpLine();
const helpLineText = computed(() => helpText.value ?? idleLine(doc(), uses.value));
/** The row number's help: who uses its result, its warnings, how to select it ("Row 1F · read by row 24 · selects it …"). */
const rowIndexHelp = (index: number): string => {
  const warnings = rowHasWarnings(index) ? [getRowWarnings(index).map((w) => w.message).join('; ')] : [];
  return [`Row ${rowNumber(index)}`, ...warnings, usesText(uses.value.rows[index], index), 'selects it (again: lets go)', 'Shift+click or drag marks rows']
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
    showHelpResult(`Done: ${cmd.getDescription()} · Ctrl/⌘+Z undoes`); // plan 0003 Decision 11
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
  clearRow,
  clearSource,
  clearDestination,
  moveRowsUp,
  moveRowsDown
} = useRowActions({
  doc,
  rowComments,  // Pass rowComments so they swap with rows
  executeCommand  // Enable undo/redo for clipboard operations
});

// Document serialization & cache management
const {
  deserializeToDocument,
  scheduleCacheSave,
  flushCacheSave,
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
const { slotIsEmpty, importIntoSlot, reportWarnings, target: slotTarget } = useMappingImport({
  doc,
  rowComments,
  rowColors,
  globalComment,
  executeCommand,
  analyze: () => runAnalysis(),
  showToast,
  notify: (message, type, duration) => toastNotifications.value?.show(message, type, duration),
});

// Copy, paste and empty of the table's mark (plan 0012)
const blocks = useBlockActions(slotTarget, executeCommand);

// Variable slider handler
function updateVariableValue(variableIndex: number, value: number): void {
  if (variableIndex >= 0 && variableIndex < mappingDocument.value.variables.length) {
    const cmd = new SetVariableValueCommand(variableIndex, value, doc());
    executeCommand(cmd);
    scheduleCacheSave();
  }
}

// What the Selection panel shows and its actions take: the mark, else the selected row, else the
// cursor row (plan 0005 Decision 15)
const tableMark = shallowRef<Mark | null>(null);
const cursorRow = ref(0);
const panelShows = computed(() => shownBy(tableMark.value, selectedRowIndex.value, cursorRow.value));
// Before the first mapping is loaded there are no rows yet
const panelRow = computed(() => mappingDocument.value.rows[panelShows.value.rows[0]] as MappingRow | undefined);
const canMoveUp = computed(() => panelShows.value.rows[0] > 0);
const canMoveDown = computed(() => panelShows.value.rows[panelShows.value.rows.length - 1] < 69);

function handleMove(direction: -1 | 1): void {
  const { kind, rows } = panelShows.value;
  const result = (direction < 0 ? moveRowsUp : moveRowsDown)(rows);
  if (kind === 'selected') selectedRowIndex.value = result.newIndices[0] ?? null;
  else mappingTable.value?.shiftRows(direction);
  handleMoveWarnings(result.referenceUpdateResult);
}

function setRowComment(rowIndex: number, text: string): void {
  if (text !== (rowComments.value[rowIndex] ?? '')) executeCommand(new SetRowCommentCommand(rowIndex, text, rowComments.value));
}

const clearHalf = (rowIndex: number, side: Side): void => (side === 'source' ? clearSource : clearDestination)(rowIndex);

function endMark(): void {
  mappingTable.value?.endMark();
  clearRowSelection();
}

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

/** The swatches colour the rows the Selection panel shows. */
function setRowColor(color: string | null): void {
  const colorValue = color && COLOR_PALETTE[color] ? COLOR_PALETTE[color] : null;
  const rows = panelShows.value.rows;
  const commands = rows.map((idx) => new SetRowColorCommand(idx, colorValue, rowColors.value));
  if (commands.length === 1) executeCommand(commands[0]);
  else executeCommand(new BatchCommand(commands, `Colour ${rowsText(rows)}`));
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
  selectedRowIndex,
  vimKeys,
  table: () => mappingTable.value,
  isModalOpen: () => showPresetLibraryModal.value || showLocalImportModal.value || keyHelpOpen.value,
  handleSlotSwitch,
  undo,
  redo,
  clearRowSelection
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

// A reload or a closed tab right after a change: save it now. The comment box is left first, so what
// is typed in it is saved too
const leaving = (): void => {
  (document.activeElement as HTMLElement | null)?.blur();
  // Not called directly: the comment just written schedules its save in Vue's next flush
  void nextTick(flushCacheSave);
};
onMounted(() => window.addEventListener('pagehide', leaving));
onUnmounted(() => window.removeEventListener('pagehide', leaving));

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
  stepCommand,
  endStepRun,
  rowComments,
  rowColors,
  globalComment,
  showToast,
});
const { applySourceLearn, applyDestinationLearn, downloadHtml, downloadMarkdown, downloadJson, downloadMap } = editing;

const scrollToLearnRow = (row: number): void => {
  document.querySelector(`[data-row-index="${row}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};
const learn = useMidiLearn({
  rows: () => doc().rows,
  slot: () => activeSlot.value,
  isLocked: () => isCurrentLocked.value,
  autoAdvance: () => midiLearnAutoAdvance.value,
  apply: (row, side, learned) => (side === 'source' ? applySourceLearn : applyDestinationLearn)(row, learned),
  advanced: (row) => {
    selectedRowIndex.value = row;
    scrollToLearnRow(row);
  },
});

// On the Selection tab's label while another tab is open (plan 0005 Decision 30)
const learnNote = computed(() => (learn.listening ? `${rowNumber(learn.listening.row)} ${learn.listening.left} s` : ''));

const selectionPanel = ref<InstanceType<typeof SelectionPanel> | null>(null);

// A column that does not fit is a strip of these names (plan 0005 step 8)
const appShell = ref<InstanceType<typeof AppShell> | null>(null);
const strips = computed(() => ({
  left: leftTabs.value.shown.map((tab) => ({
    id: tab,
    label: tab === 'selection' && learnNote.value ? `${TAB_NAMES[tab]} · ${learnNote.value}` : TAB_NAMES[tab],
  })),
  right: [
    ...(showVariableMonitor.value ? [{ id: 'variables', label: 'Variables' }] : []),
    ...(showLogMonitor.value ? [{ id: 'log', label: 'Log' }] : []),
  ],
}));
function openFromStrip(side: 'left' | 'right', id: string): void {
  if (side === 'left' && (id === 'selection' || id === 'connections')) leftColumn.wanted.value = id;
}
/** A drawer would cover what it leads to: it closes first. */
function editFromPanel(row: number, side: Side, field: FieldName): void {
  appShell.value?.closeDrawer();
  void mappingTable.value?.openAt(row, side, field);
}
function scrollFromPanel(row: number): void {
  appShell.value?.closeDrawer();
  handleScrollToRow(row);
}
// The learn's controls are the panel's: without it there is nothing to see or cancel
watch(showSelectionToolbar, (shown) => { if (!shown) learn.stop(); });
/** A LRN field was opened: the panel shows its row and the Learn button takes the focus. */
async function openLearn(row: number, side: Side): Promise<void> {
  if (!showSelectionToolbar.value) return showHelpResult('LRN: turn the Selection panel on under Settings → Panels');
  if (isCurrentLocked.value) return showHelpError('Slot is locked');
  if (leftTabs.value.pinned !== 'selection') leftColumn.wanted.value = 'selection';
  appShell.value?.openDrawer('left');
  if (selectedRowIndex.value !== row) clearRowSelection();
  await nextTick();
  selectionPanel.value?.focusLearn(side);
  await nextTick();
  showHelpResult('LRN: press Start Learning in the Selection panel');
}

const SAVE = {
  map: downloadMap,
  json: downloadJson,
  html: downloadHtml,
  markdown: () => downloadMarkdown(false),
  'markdown-ns': () => downloadMarkdown(true),
};
const save = (format: keyof typeof SAVE): void => SAVE[format]();

</script>
<template>
  <!-- Toast Notifications -->
  <ToastNotifications ref="toastNotifications" />

  <HelpLine :text="helpLineText" :serial="helpSerial" :error="helpIsError" :vim-keys="vimKeys" />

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

  <AppShell
    :left-empty="leftTabs.shown.length === 0"
    :pinned="leftTabs.pinned"
    :split-height="splitHeight"
    ref="appShell"
    :strips="strips"
    @strip="openFromStrip"
    :right-empty="!showVariableMonitor && !showLogMonitor"
  >
    <template #header>
      <AppHeader v-model:name="mappingDocument.header.fileName" v-model:description="globalComment" :is-locked="isCurrentLocked">
        <SlotSwitch
          :active-slot="activeSlot"
          :is-locked-a="isLockedA"
          :is-locked-b="isLockedB"
          :has-data-a="hasDataA"
          :has-data-b="hasDataB"
          @switch-slot="handleSlotSwitch"
        />
        <FileMenu
          :is-locked="isCurrentLocked"
          @local-file="onLocalFileSelected"
          @preset-library="showLocalImportModal = false; showPresetLibraryModal = true"
          @save="save"
          @reset="reset"
        />
        <SettingsMenu
          v-model:display-row-index-as-hex="displayRowIndexAsHex"
          v-model:show-selection-toolbar="showSelectionToolbar"
          v-model:show-midi-monitor="showMidiMonitor"
          v-model:show-variable-monitor="showVariableMonitor"
          v-model:show-log-monitor="showLogMonitor"
          v-model:midi-learn-auto-advance="midiLearnAutoAdvance"
          v-model:vim-keys="vimKeys"
          :header-text="mappingDocument.header.headerText"
          :firmware-major="mappingDocument.header.majorVersion"
          :firmware-minor="mappingDocument.header.minorVersion"
        />
      </AppHeader>
    </template>

    <template #left="{ split }">
      <LeftColumn
        :tabs="leftTabs"
        :split="split"
        :dragged="splitHeight !== null"
        :notes="{ selection: learnNote }"
        @open="(tab) => leftColumn.wanted.value = tab"
        @pin="(tab) => leftColumn.pin.value = tab"
        @resize="(height) => splitHeight = height"
      >
        <template #selection>
          <SelectionPanel
            v-if="panelRow"
            :room="splitHeight ?? split"
            ref="selectionPanel"
            :learn="learn"
            :shown="panelShows"
            :mark="tableMark"
            :row="panelRow"
            :version="mappingDocument.header"
            :mapping="doc()"
            :display-row-index-as-hex="displayRowIndexAsHex"
            :comment="rowComments[panelRow.index] ?? ''"
            :color="rowColors.get(panelRow.index)"
            :warnings="getRowWarnings(panelRow.index)"
            :uses="usesText(uses.rows[panelRow.index], panelRow.index)"
            :is-locked="isCurrentLocked"
            :has-block="blocks.clipboard.value !== null"
            :can-move-up="canMoveUp"
            :can-move-down="canMoveDown"
            @field="editFromPanel"
            @clear-half="clearHalf"
            @comment="setRowComment"
            @color="setRowColor"
            @notice="handleNoticeWarning"
            @block="(command) => mappingTable?.runBlock(command)"
            @move="handleMove"
            @deselect="endMark"
          />
        </template>
        <template #connections>
          <MidiMonitor />
        </template>
      </LeftColumn>
    </template>

    <template #right="{ variablesForm }">
      <!-- Variables -->
      <VariablesPanel
        v-if="showVariableMonitor"
        :variables="mappingDocument.variables"
        :variable-usage="variableUsage"
        :uses="uses"
        :form="variablesForm"
        :warning-count="warningCount"
        :error-count="errorCount"
        @scroll-to-row="scrollFromPanel"
        @analyze="runAnalysis"
      />

      <!-- Log -->
      <LogMonitor
        v-if="showLogMonitor"
        :undo-history="undoHistory"
        :redo-history="redoHistory"
        :can-undo="canUndo"
        :can-redo="canRedo"
        :undo-description="undoDescription"
        :redo-description="redoDescription"
        :active-slot="activeSlot"
        @undo="undo"
        @redo="redo"
        @scroll-to-row="scrollFromPanel"
        @unnotice-warning="handleUnnoticeWarning"
      />
    </template>

      <MappingTable
        ref="mappingTable"
        :rows="(mappingDocument.rows as MappingRow[])"
        :version="mappingDocument.header"
        :is-locked="isCurrentLocked"
        :display-row-index-as-hex="displayRowIndexAsHex"
        :editing="editing"
        :blocks="blocks"
        :vim-keys="vimKeys"
        :selected="selectedRowIndex"
        :colors="rowColors"
        :has-warning="rowHasWarnings"
        :skipped-by="skippedBy"
        :number-help="rowIndexHelp"
        :row-class="getRowPreviewClass"
        @row-click="handleRowClick"
        @clear-row="clearRow"
        @mark-start="clearRowSelection"
        @mark-change="tableMark = $event"
        @cursor-row="cursorRow = $event"
        @learn-field="openLearn"
      >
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
  </AppShell>
</template>

<style scoped>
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
  color: var(--fg);
  background: color-mix(in srgb, var(--bg) 80%, transparent);
  overflow: hidden;
  white-space: nowrap;
  z-index: 2;
  letter-spacing: 0.02em;
}

.ghost-src {
  color: var(--dim);
  flex-shrink: 0;
  font-size: 10px;
  font-weight: normal;
}

.ghost-content {
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.ghost-cut-badge {
  margin-left: auto;
  padding: 1px 5px;
  border: 1px solid var(--danger);
  color: var(--danger);
  font-size: 9px;
  font-weight: bold;
  flex-shrink: 0;
  letter-spacing: 0;
}

/* Import preview overlays (7.5) */
:deep(.row--preview-insert) {
  outline: 2px dashed var(--dim);
}

:deep(.row--preview-replace) {
  outline: 2px dashed var(--warn);
}
</style>
