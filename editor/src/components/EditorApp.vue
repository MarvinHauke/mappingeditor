<script setup lang="ts">
import { ref, computed, nextTick, onMounted, watch, watchEffect } from 'vue';
import { usesOf, MappingDocument, Row as MappingRow } from '@/core';
import MidiMonitor from './MidiMonitor.vue';
import VariablesPanel from './VariablesPanel.vue';
import SelectionPanel from './SelectionPanel.vue';
import LeftColumn from './LeftColumn.vue';
import DebugLines from './DebugLines.vue';
import SettingsMenu from './SettingsMenu.vue';
import FileMenu from './FileMenu.vue';
import AppHeader from './AppHeader.vue';
import SlotSwitch from './SlotSwitch.vue';
import RightColumn from './RightColumn.vue';
import HistoryPanel from './HistoryPanel.vue';
import ProblemsList from './ProblemsList.vue';
import { useRightColumn } from '../composables/useRightColumn';
import GhostOverlay from './GhostOverlay.vue';
import ImportPanel from './ImportPanel.vue';
import { useImportPanel } from '../composables/useImportPanel';
import MappingTable from './MappingTable.vue';
import ToastNotifications from './ToastNotifications.vue';
import HelpLine from './HelpLine.vue';
import AppShell from './AppShell.vue';
import { useRowActions } from '../composables/useRowActions';
import { useBlockActions } from '../composables/useBlockActions';
import { useStaticAnalyzer } from '../composables/useStaticAnalyzer';
import { useAnalysisRun } from '../composables/useAnalysisRun';
import { useWarningLog } from '../composables/useWarningLog';
import { useMappingCache } from '../composables/useMappingCache';
import { useActionHistory, type DeserializationContext } from '../composables/useActionHistory';
import { useVariableUsage } from '../composables/useVariableUsage';
import { useHelpLine, showHelpResult, showHelpLocked } from '../composables/useHelpLine';
import { useVariableEdit } from '../composables/useVariableEdit';
import { idleLine, usesText } from '../composables/helpLine';
import { keyHelpOpen } from '../composables/keyHelp';
import { useSkipAnalysis } from '../composables/useSkipAnalysis';
import { usePanelState } from '../composables/usePanelState';
import { useKeyboardShortcuts } from '../composables/useKeyboardShortcuts';
import { useAreaFocus } from '../composables/useAreaFocus';
import { useSideNav } from '../composables/useSideNav';
import { useDocumentSerialization } from '../composables/useDocumentSerialization';
import { useMappingImport } from '../composables/useMappingImport';
import { useImportPreview } from '../composables/useImportPreview';
import { useRowEditing } from '../composables/useRowEditing';
import { useProblemsSeen } from '../composables/useProblemsSeen';
import { useLeftColumn } from '../composables/useLeftColumn';
import { useSelectionTarget } from '../composables/useSelectionTarget';
import { slotGuard, refusedText } from '../composables/slotGuard';
import { lockedText } from '../composables/slotLock';
import { useSidePanels } from '../composables/useSidePanels';
import { rowNumber, setRowNumberFormat } from '../services/rowWords';

// The document and its annotations (plan 0001 Decision 17; not part of the .MAP)
const mappingDocument = ref<MappingDocument>(new MappingDocument());
// Vue's UnwrapRef<T> strips private class fields; this accessor restores the correct MappingDocument type
const doc = (): MappingDocument => mappingDocument.value as unknown as MappingDocument;
const rowComments = ref<Record<number, string>>({});
const rowColors = ref<Map<number, string>>(new Map());
const globalComment = ref('');
const { skippedBy } = useSkipAnalysis(doc);

// Which panels show and the settings, kept in localStorage; row numbers follow Settings → Row Index Format
const {
  showSelectionToolbar, showMidiMonitor, showVariableMonitor, showLogMonitor, midiLearnAutoAdvance,
  vimKeys, displayRowIndexAsHex, initDisplayPreferences, watchDisplayRowIndexAsHex,
} = usePanelState();
watch(displayRowIndexAsHex, (asHex) => setRowNumberFormat(asHex), { immediate: true });
const leftColumn = useLeftColumn(showSelectionToolbar, showMidiMonitor);
const { tabs: leftTabs, splitHeight } = leftColumn;
const rightColumn = useRightColumn(showVariableMonitor, showLogMonitor);

// Analysis, variable usage, who reads and writes what
const {
  problems, analyzeDocument, getRowWarnings, rowHasWarnings,
} = useStaticAnalyzer(mappingDocument);
const { variableUsage } = useVariableUsage(mappingDocument);
const uses = computed(() => usesOf(doc()));
watchDisplayRowIndexAsHex(() => analyzeDocument());

// Help line (plan 0003): the hovered or focused element's data-help, else the idle line
const { text: helpText, url: helpUrl, serial: helpSerial, isError: helpIsError, isLocked: helpIsLocked } = useHelpLine();
const helpLineText = computed(() => helpText.value ?? idleLine(doc(), uses.value));
/** The row number's help: who uses its result, its warnings, how to mark it. */
const rowIndexHelp = (index: number): string => {
  const warnings = rowHasWarnings(index) ? [getRowWarnings(index).map((w) => w.message).join('; ')] : [];
  return [`Row ${rowNumber(index)}`, ...warnings, usesText(uses.value.rows[index], index), 'click marks the row', 'Shift+click or drag marks more rows']
    .filter(Boolean).join(' · ');
};

// Toasts go to the debug lines; the History's notices are for what needs the user (plan 0015)
const { addDebug: logDebug, addError } = useWarningLog();
const toasts = ref<InstanceType<typeof ToastNotifications> | null>(null);
function showToast(message: string, type: 'success' | 'info' | 'warning' | 'error' = 'info', duration = 5000): void {
  toasts.value?.show(message, type, duration);
  logDebug('system', `Toast (${type}): ${message}`);
}

// Slots A/B and the per-slot undo history
const cache = useMappingCache();
const { activeSlot, isLockedA, isLockedB } = cache;
// An unreadable slot behaves as locked until the user resets it or imports into it (plan 0005 Decision 34)
const guardTick = ref(0);
const guard = slotGuard(() => guardTick.value++);
const unreadable = (slot: 'A' | 'B'): boolean => guardTick.value >= 0 && !guard.maySave(slot);
const isLocked = computed(() => cache.isCurrentLocked.value || unreadable(activeSlot.value));
watchEffect(() => { lockedText.value = unreadable(activeSlot.value) ? refusedText(activeSlot.value) : 'Slot is locked'; });
const releaseSlot = (): void => guard.release(activeSlot.value);
const isCurrentLocked = cache.isCurrentLocked; // the slot's own lock
// The table's dashed frame: the slot's lock, or bytes that cannot be read (held as locked)
const lockFrame = computed(() => unreadable(activeSlot.value)
  ? { label: 'Unreadable', help: lockedText.value }
  : isCurrentLocked.value ? { label: 'Locked', help: `Slot ${activeSlot.value === 'A' ? 1 : 2} is locked · changes are refused · Unlock in the header` } : null);
const history = useActionHistory({
  activeSlot,
  isLockedA: computed(() => isLockedA.value || unreadable('A')),
  isLockedB: computed(() => isLockedB.value || unreadable('B')),
  // Read when a stored history is rebuilt: the mapping and the comment record are replaced on a restore
  context: () => ({ rowColors: rowColors.value, rowComments: rowComments.value, mappingDocument: doc(), importTarget: slotTarget }) as DeserializationContext,
  onExecute: (cmd) => {
    showHelpResult(`Done: ${cmd.getDescription()} · Ctrl/⌘+Z undoes`); // plan 0003 Decision 11
  },
  onUndo: (cmd) => {
    showHelpResult(`Undone: ${cmd.getDescription()}`);
  },
  onRedo: (cmd) => {
    showHelpResult(`Redone: ${cmd.getDescription()}`);
  },
});
const { executeCommand, undo, redo } = history;

/** A click on a History entry (plan 0015 Decision 11): undo or redo to that step, then show its rows. */
function goToStep(verb: 'undo' | 'redo', times: number, rows: { first: number; last: number } | null): void {
  // A locked slot refuses undo and redo, not marking the rows
  if (times > 0 && isLocked.value) return showHelpLocked();
  for (let i = 0; i < times; i++) (verb === 'undo' ? undo : redo)();
  // The table settles on the changed rows first
  if (rows) void nextTick().then(() => mappingTable.value?.showRows(rows.first, rows.last));
}
// Problems: the analyzer runs after each change, debounced (plan 0015)
useAnalysisRun({ analyzeDocument, undoHistory: history.history, redoHistory: history.redoHistory, problemCount: () => problems.value.length });
// The Problems tab: its lines with their seen marks, and the count on the tab ("5" and "· 2 seen" dim)
const problemsSeen = useProblemsSeen(problems, activeSlot, () => [history.history.value.length, history.redoHistory.value.length, history.history.value[history.history.value.length - 1]?.timestamp].join(':'));
const problemLines = problemsSeen.lines;
const problemsCount = computed(() => (problems.value.length === 0 ? null : problemsSeen.counts.value));

/** An empty mapping; `force` also in a locked slot (a switch to an empty locked slot). */
function reset(force = false): void {
  if (isCurrentLocked.value && !force) return;
  mappingDocument.value = new MappingDocument();
  rowComments.value = {};
  rowColors.value.clear(); // Clear Map but preserve reference for undo commands
  globalComment.value = '';
  history.clearCurrentHistory();
  analyzeDocument();
}

// Reset slot is the user's own word: an unreadable slot may be saved again
function resetSlot(): void {
  if (isCurrentLocked.value) return;
  releaseSlot();
  reset();
}

// Saving to the slot, restoring it, switching slots
const { handleSlotSwitch, saveNow } = useDocumentSerialization({
  mappingDocument, doc, rowColors, rowComments, globalComment, analyzeDocument, reset,
  guard, history, logDebug, showToast, ...cache,
});
onMounted(initDisplayPreferences);

// Row changes, field editing, import into the slot, the table's mark
const { clearSource, clearDestination, moveRowsUp, moveRowsDown } = useRowActions({ doc, rowComments, executeCommand });
const editing = useRowEditing({
  mappingDocument, doc, executeCommand, stepCommand: history.stepCommand, endStepRun: history.endStepRun,
  rowComments, rowColors, globalComment, showToast,
});
const { importIntoSlot: importInto, reportWarnings, target: slotTarget } = useMappingImport({
  doc, rowComments, rowColors, globalComment, executeCommand, analyze: analyzeDocument, showToast,
  notify: (message, type, duration) => toasts.value?.show(message, type, duration),
});
// An import is the user loading something: an unreadable slot may be saved again
const importIntoSlot: typeof importInto = (...args) => {
  // The command would be refused in a held slot: let it go first, hold it again if the import fails
  const held = unreadable(activeSlot.value);
  releaseSlot();
  const result = importInto(...args);
  if (!result && held) guard.markUnreadable(activeSlot.value);
  return result;
};
const { setVariableValue } = useVariableEdit(doc, executeCommand);
const blocks = useBlockActions(slotTarget, executeCommand);
const importPanel = useImportPanel({
  slotRows: () => doc().rows, importInto: importIntoSlot,
  target: slotTarget, executeCommand, isLocked: () => isLocked.value,
  slotNumber: () => (activeSlot.value === 'A' ? '1' : '2'), reportWarnings, showToast,
  reportError: (message) => { addError('system', message); },
  saveNow: () => saveNow(), reveal: () => shell.value?.openDrawer('left'),
});
const { previewRowMap, cutAt, rowClass } = useImportPreview(() => importPanel.preview.value);

// The mapping table: its cursor takes the keys, its popups edit
const mappingTable = ref<InstanceType<typeof MappingTable> | null>(null);
const sideNav = useSideNav();
const { moveArea } = useAreaFocus(() => void mappingTable.value?.focusCursor(), {
  open: (side) => shell.value?.openDrawerByKey(side) ?? false,
  close: () => shell.value?.closeDrawer(),
});
useKeyboardShortcuts({
  vimKeys, table: () => mappingTable.value, moveArea, focusTable: () => void mappingTable.value?.focusCursor(),
  sideMove: sideNav.move, restsAfterSide: sideNav.restsAfterSide,
  isModalOpen: () => keyHelpOpen.value,
  previewing: () => importPanel.open.value,
  handleSlotSwitch, undo, redo,
});

// The Selection panel: what it shows, and what its actions do
const target = useSelectionTarget({
  rows: () => doc().rows, rowComments, rowColors, executeCommand, clearSource, clearDestination,
  moveRowsUp, moveRowsDown, table: () => mappingTable.value, showToast,
});
const { tableMark, cursorRow, panelShows, panelRow } = target;

// The side columns with the table: MIDI learn, strips, drawers
const shell = ref<InstanceType<typeof AppShell> | null>(null);
const selectionPanel = ref<InstanceType<typeof SelectionPanel> | null>(null);
const side = useSidePanels({
  rows: () => doc().rows, activeSlot, isLocked, autoAdvance: midiLearnAutoAdvance,
  applyLearn: (row, side, learned) => (side === 'source' ? editing.applySourceLearn : editing.applyDestinationLearn)(row, learned),
  leftTabs, wanted: leftColumn.wanted, rightTabs: rightColumn.tabs, rightWanted: rightColumn.wanted, debug: leftColumn.debug,
  panels: { selection: showSelectionToolbar, variables: showVariableMonitor, log: showLogMonitor },
  shell, table: mappingTable, selectionPanel,
});

const SAVE = {
  map: editing.downloadMap,
  json: editing.downloadJson,
  html: editing.downloadHtml,
  markdown: () => editing.downloadMarkdown(false),
  'markdown-ns': () => editing.downloadMarkdown(true),
};
</script>

<template>
  <ToastNotifications ref="toasts" />
  <HelpLine :text="helpLineText" :serial="helpSerial" :error="helpIsError" :locked="helpIsLocked" :url="helpUrl" :vim-keys="vimKeys" />
  <AppShell
    ref="shell"
    :left-empty="leftTabs.shown.length === 0 && !importPanel.open.value"
    :right-empty="!showVariableMonitor && !showLogMonitor"
    :pinned="leftTabs.pinned"
    :split-height="splitHeight" :right-pinned="rightColumn.tabs.value.pinned !== null" :variables-height="rightColumn.variablesHeight.value"
    :strips="side.strips.value" :lock-frame="lockFrame"
    @strip="side.openFromStrip"
    @table="mappingTable?.focusCursor()"
  >
    <template #header>
      <AppHeader v-model:name="mappingDocument.header.fileName" v-model:description="globalComment" :is-locked="isLocked">
        <SlotSwitch
          :active-slot="activeSlot" :is-locked-a="isLockedA" :is-locked-b="isLockedB"
          :has-data-a="cache.hasDataA.value" :has-data-b="cache.hasDataB.value" @switch-slot="handleSlotSwitch"
          :can-undo="history.canUndo.value" :can-redo="history.canRedo.value"
          :undo-description="history.undoDescription.value" :redo-description="history.redoDescription.value"
          @undo="undo" @redo="redo"
        />
        <FileMenu
          :is-locked="isCurrentLocked"
          @local-file="importPanel.chooseFile($event)"
          @preset-library="importPanel.show('presets')"
          @save="(format) => SAVE[format]()"
          @reset="resetSlot"
        />
        <SettingsMenu
          :header-text="mappingDocument.header.headerText"
          :firmware-major="mappingDocument.header.majorVersion"
          :firmware-minor="mappingDocument.header.minorVersion"
        />
      </AppHeader>
    </template>

    <template #left="{ split }">
      <ImportPanel
        v-if="importPanel.open.value"
        :tab="importPanel.tab.value" :source="importPanel.source.value" :loading="importPanel.loading.value"
        :presets="importPanel.presets.value" :presets-error="importPanel.presetsError.value"
        :is-locked="isLocked" :slot-number="activeSlot === 'A' ? '1' : '2'" :add="importPanel.add" :lock-text="lockedText" :defer="() => keyHelpOpen || (mappingTable?.isEditing() ?? false)"
        @tab="importPanel.setTab" @file="importPanel.chooseFile" @preset="importPanel.choosePreset"
        @replace="importPanel.replace" @close="importPanel.close"
      />
      <LeftColumn
        v-show="!importPanel.open.value"
        :tabs="leftTabs" :split="split" :dragged="splitHeight !== null" :notes="{ selection: side.learnNote.value }"
        :debug="leftColumn.debug.value"
        @open="(tab) => leftColumn.wanted.value = tab" @debug="(open) => leftColumn.debug.value = open"
        @pin="(tab) => leftColumn.pin.value = tab"
        @resize="(height) => splitHeight = height"
      >
        <template #selection>
          <SelectionPanel
            v-if="panelRow"
            ref="selectionPanel"
            :room="splitHeight ?? split"
            :learn="side.learn"
            :shown="panelShows"
            :mark="tableMark"
            :row="panelRow"
            :version="mappingDocument.header"
            :mapping="doc()"
            :display-row-index-as-hex="displayRowIndexAsHex"
            :comments="rowComments"
            :color="rowColors.get(panelRow.index)"
            :warnings="getRowWarnings(panelRow.index)"
            :uses="usesText(uses.rows[panelRow.index], panelRow.index)"
            :is-locked="isLocked"
            :has-block="blocks.clipboard.value !== null"
            :can-move-up="target.canMoveUp.value"
            :can-move-down="target.canMoveDown.value"
            @field="side.editFromPanel"
            @clear-half="target.clearHalf"
            @comment="target.setComment"
            @color="target.setColor"
            @block="(command) => mappingTable?.runBlock(command)"
            @move="target.move"
          />
        </template>
        <template #debug><DebugLines /></template>
        <template #connections><MidiMonitor :mapping="doc()" @scroll-to-row="side.scrollFromPanel" /></template>
      </LeftColumn>
    </template>

    <template #right="{ variablesForm, variablesHeight: dragged }">
      <RightColumn
        :tabs="rightColumn.tabs.value" :height="dragged" :problems="problemsCount"
        @open="(tab) => rightColumn.wanted.value = tab" @pin="(tab) => rightColumn.pin.value = tab"
        @resize="(height) => rightColumn.variablesHeight.value = height"
      >
        <template #variables>
          <VariablesPanel
            :variables="mappingDocument.variables" :variable-usage="variableUsage" :uses="uses" :form="variablesForm"
            :is-locked="isLocked"
            @scroll-to-row="side.scrollFromPanel" @set-value="setVariableValue"
          />
        </template>
        <template #history>
          <HistoryPanel
            :undo-history="history.history.value" :redo-history="history.redoHistory.value"
            :active-slot="activeSlot"
            @scroll-to-row="side.scrollFromPanel" @go-to-step="goToStep"
          />
        </template>
        <template #problems>
          <ProblemsList :lines="problemLines" @scroll-to-row="side.scrollFromPanel" @toggle-seen="problemsSeen.toggle(problemLines[$event].problem)" />
        </template>
      </RightColumn>
    </template>

    <MappingTable
      ref="mappingTable"
      :rows="(mappingDocument.rows as MappingRow[])"
      :version="mappingDocument.header"
      :is-locked="isLocked"
      :display-row-index-as-hex="displayRowIndexAsHex"
      :editing="editing"
      :blocks="blocks"
      :vim-keys="vimKeys"
      :colors="rowColors"
      :has-warning="rowHasWarnings"
      :skipped-by="skippedBy"
      :number-help="rowIndexHelp"
      :row-class="rowClass"
      @mark-change="tableMark = $event"
      @cursor-row="cursorRow = $event"
      @learn-field="side.openLearn"
    >
      <template #overlay="{ row }">
        <GhostOverlay
          v-if="previewRowMap.has(row.index) && importPanel.preview.value"
          :ghost="previewRowMap.get(row.index)!" :index="row.index" :document="importPanel.preview.value.document"
          :display-row-index-as-hex="displayRowIndexAsHex" :cut-count="cutAt(row.index)"
        />
      </template>
    </MappingTable>
  </AppShell>
</template>

