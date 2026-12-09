<script setup lang="ts">
/** The Log list: filter toggles, then the entries and the edits in time order (plan 0008 Decision 11). */
import { ref, computed } from 'vue';
import RowRefBadge from './RowRefBadge.vue';
import ClearButton from './ClearButton.vue';
import { useWarningLog, type LogEntry, type LogEntryType, type LogEntrySource } from '../composables/useWarningLog';
import { formatTime, formatTimestamp, typeColor, toggleHelp, sessionLogText } from '../composables/logView';
import { logLines } from '../composables/historyView';
import type { CommandMetadata } from '../commands/Command';

const props = defineProps<{
  undoHistory: CommandMetadata[];
  redoHistory: CommandMetadata[];
  activeSlot: 'A' | 'B';
}>();

const emit = defineEmits<{
  (e: 'scrollToRow', rowIndex: number): void;
  (e: 'unnoticeWarning', analyzerWarningId: string): void;
}>();

const { entries, filteredEntries, filterByType, filterBySource, showNoticed, showEdits, clearLog, entryCount, unnoticeEntry } = useWarningLog();

const lines = computed(() => logLines(filteredEntries.value, props.undoHistory, props.redoHistory, showEdits.value));

// Several entries can be open at once
const expandedEntryIds = ref<Set<number>>(new Set());
const isExpanded = (entry: LogEntry): boolean => expandedEntryIds.value.has(entry.id);

function toggleTypeFilter(type: LogEntryType): void {
  if (filterByType.value.has(type)) filterByType.value.delete(type);
  else filterByType.value.add(type);
  filterByType.value = new Set(filterByType.value);
}

function toggleSourceFilter(source: LogEntrySource): void {
  if (filterBySource.value.has(source)) filterBySource.value.delete(source);
  else filterBySource.value.add(source);
  filterBySource.value = new Set(filterBySource.value);
}

/** A click on a noticed entry un-notices it (it shows in its row again); else it opens or closes. */
function toggleExpanded(entry: LogEntry): void {
  if (entry.noticed && entry.analyzerWarningId) {
    emit('unnoticeWarning', entry.analyzerWarningId);
    unnoticeEntry(entry.id);
    return;
  }
  if (expandedEntryIds.value.has(entry.id)) expandedEntryIds.value.delete(entry.id);
  else expandedEntryIds.value.add(entry.id);
  expandedEntryIds.value = new Set(expandedEntryIds.value);
}

const handleRowClick = (rowIndex: number | undefined): void => {
  if (rowIndex !== undefined) emit('scrollToRow', rowIndex);
};

function downloadLog(): void {
  const text = sessionLogText(entries.value, props.undoHistory, props.redoHistory, props.activeSlot);
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `nerdseq-log-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}

const TYPES: { type: LogEntryType; label: string }[] = [
  { type: 'info', label: 'Info entries' },
  { type: 'warning', label: 'Warning entries' },
  { type: 'error', label: 'Error entries' },
];
const SOURCES: { source: LogEntrySource; letter: string; label: string; what: string }[] = [
  { source: 'analyzer', letter: 'A', label: 'Analyzer entries', what: 'what the static analysis found' },
  { source: 'reference', letter: 'R', label: 'Reference entries', what: 'row reference changes' },
  { source: 'system', letter: 'S', label: 'System entries', what: 'file and system messages' },
  { source: 'command', letter: 'C', label: 'Command entries', what: 'undo and redo that failed' },
];
</script>

<template>
  <div class="le-view">
    <div class="filter-bar" data-group="toggles">
      <div class="filter-group">
        <button
          v-for="t in TYPES" :key="t.type" type="button" class="filter-btn"
          :class="{ active: filterByType.has(t.type) }" :aria-pressed="filterByType.has(t.type)" :aria-label="t.label"
          :data-help="toggleHelp(t.label, filterByType.has(t.type))" @click="toggleTypeFilter(t.type)"
        ><span class="type-dot" :style="{ background: typeColor(t.type) }"></span></button>
      </div>
      <div class="filter-group">
        <button
          v-for="s in SOURCES" :key="s.source" type="button" class="filter-btn"
          :class="{ active: filterBySource.has(s.source) }" :aria-pressed="filterBySource.has(s.source)" :aria-label="s.label"
          :data-help="toggleHelp(s.letter + ', ' + s.label.toLowerCase() + ' (' + s.what + ')', filterBySource.has(s.source))" @click="toggleSourceFilter(s.source)"
        >{{ s.letter }}</button>
        <button
          type="button" class="filter-btn" :class="{ active: showNoticed }" :aria-pressed="showNoticed" aria-label="Noticed warnings"
          :data-help="toggleHelp('N, noticed warnings (the ones you acknowledged)', showNoticed)" @click="showNoticed = !showNoticed"
        >N</button>
        <button
          type="button" class="filter-btn" :class="{ active: showEdits }" :aria-pressed="showEdits" aria-label="Edits"
          :data-help="toggleHelp('E, edits (your changes, from the undo history; the colour toggles do not hide them)', showEdits)" @click="showEdits = !showEdits"
        >E</button>
      </div>
      <div class="filter-end">
        <button type="button" class="filter-btn" aria-label="Download the log" data-help="Download: saves the log and the undo history as a text file" @click="downloadLog">↓</button>
        <ClearButton data-help="Clear: empties the log entries · your edits stay, the undo history is not touched" :disabled="entryCount === 0" @click="clearLog" />
      </div>
    </div>

    <div class="entries-list panel-scrollable" data-group="list">
      <div v-if="lines.length === 0" class="empty-state">
        <span v-if="entryCount === 0 && undoHistory.length + redoHistory.length === 0">No log entries</span>
        <span v-else>No entries match filters</span>
      </div>

      <template v-for="line in lines" :key="line.key">
      <div
        v-if="line.kind === 'edit'" class="le-entry le-edit" data-item role="button" :class="{ 'le-undone': line.undone }"
        @keydown.enter.space.prevent="line.item.affectedRows.length && emit('scrollToRow', line.item.affectedRows[0])"
        :data-help="line.undone ? 'Taken back: ' + line.item.description + ' · Redo does it again' : line.item.description"
      >
        <div class="le-head">
          <span class="le-type" style="background: var(--line)"></span>
          <span class="le-time">{{ formatTimestamp(line.item.timestamp) }}</span>
          <span class="le-source">E</span>
          <span v-if="line.item.affectedRows.length > 0" class="le-row le-rows">
            <RowRefBadge v-for="rowIdx in line.item.affectedRows" :key="rowIdx" :row-index="rowIdx" @click="handleRowClick($event)" />
          </span>
        </div>
        <div class="le-message">{{ line.item.description }}</div>
      </div>
      <div
        v-else
        class="le-entry" data-item role="button"
        @keydown.enter.space.prevent="line.entry.rowIndex !== undefined && !line.entry.children?.length ? handleRowClick(line.entry.rowIndex) : toggleExpanded(line.entry)"
        :class="{ 'le-open': isExpanded(line.entry), 'le-noticed': line.entry.noticed }" :data-help="line.entry.message" @click="toggleExpanded(line.entry)"
      >
        <div class="le-head">
          <span class="le-type" :style="{ background: typeColor(line.entry.type) }"></span>
          <span v-if="line.entry.noticed" class="le-check" data-help="Noticed: this warning is hidden in its row · click shows it again">✓</span>
          <span v-if="line.entry.children?.length" class="le-arrow" :class="{ 'le-arrow-open': isExpanded(line.entry) }">▶</span>
          <span class="le-time">{{ formatTime(line.entry.timestamp) }}</span>
          <span class="le-source">{{ line.entry.source.charAt(0).toUpperCase() }}</span>
          <RowRefBadge v-if="line.entry.rowIndex !== undefined" class="le-row" :row-index="line.entry.rowIndex" @click="handleRowClick($event)" />
        </div>
        <div class="le-message">{{ line.entry.message }}</div>
        <div v-if="isExpanded(line.entry) && line.entry.details" class="le-details">{{ line.entry.details }}</div>
        <div v-if="isExpanded(line.entry) && line.entry.children && line.entry.children.length" class="le-children">
          <div v-for="(child, idx) in line.entry.children" :key="idx" class="le-child">
            <span class="le-type" :style="{ background: typeColor(child.type) }"></span>
            <RowRefBadge v-if="child.rowIndex !== undefined" :row-index="child.rowIndex" @click="handleRowClick($event)" />
            <span class="le-child-text">{{ child.message }}</span>
          </div>
        </div>
      </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.le-view { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.le-entry { padding: 3px 8px; border-bottom: 1px solid var(--line); cursor: pointer; }
.le-entry:hover { background: var(--line); }
.le-open { background: var(--surface); }
.le-head { display: flex; align-items: center; gap: 6px; color: var(--dim); font-size: var(--text-tiny); }
.le-type { flex: none; width: 3px; height: 11px; border-radius: 1px; }
.le-source { color: var(--dim); border: 1px solid var(--line); padding: 0 3px; border-radius: 2px; }
.le-row { margin-left: auto; }
.le-message { color: var(--fg); font-size: var(--text-small); line-height: 1.3; word-break: break-word; }
.le-details { margin-top: 3px; padding: 3px 4px; background: var(--sunken); color: var(--dim); font-size: var(--text-tiny); line-height: 1.4; }
.le-undone { opacity: 0.5; }
.le-undone .le-message { text-decoration: line-through; }
.le-rows { display: flex; flex-wrap: wrap; gap: 2px; white-space: nowrap; }
.le-noticed { opacity: 0.5; }
.le-noticed:hover { opacity: 0.8; }
.le-check { color: var(--accent); }
.le-arrow { font-size: var(--text-tiny); transition: transform 0.15s ease; }
.le-arrow-open { transform: rotate(90deg); }
.le-children { margin-top: 3px; padding-left: 8px; border-left: 1px solid var(--line); }
.le-child { display: flex; align-items: center; gap: 6px; padding: 1px 0; }
.le-child-text { flex: 1; color: var(--dim); font-size: var(--text-tiny); line-height: 1.3; word-break: break-word; }
</style>
