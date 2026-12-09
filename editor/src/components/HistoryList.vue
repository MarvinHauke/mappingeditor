<script setup lang="ts">
/** The History view: undo and redo steps of the slot, newest first (plan 0008 step 2). */
import { computed } from 'vue';
import RowRefBadge from './RowRefBadge.vue';
import ClearButton from './ClearButton.vue';
import { formatTimestamp, toggleHelp } from '../composables/logView';
import { historyHidden, shownUndo } from '../composables/historyView';
import type { CommandMetadata } from '../commands/Command';

const props = defineProps<{
  undoHistory: CommandMetadata[];
  redoHistory: CommandMetadata[];
  canUndo: boolean;
  canRedo: boolean;
  undoDescription: string | null;
  redoDescription: string | null;
  activeSlot: 'A' | 'B';
}>();

const emit = defineEmits<{
  (e: 'scrollToRow', rowIndex: number): void;
  (e: 'undo'): void;
  (e: 'redo'): void;
}>();

const slotNumber = computed(() => (props.activeSlot === 'A' ? '1' : '2'));
const hiddenCount = computed({
  get: () => historyHidden.count[props.activeSlot],
  set: (v: number) => { historyHidden.count[props.activeSlot] = v; },
});
const showHidden = computed({
  get: () => historyHidden.show[props.activeSlot],
  set: (v: boolean) => { historyHidden.show[props.activeSlot] = v; },
});

const shown = computed(() => shownUndo(props.undoHistory, hiddenCount.value, showHidden.value));
const clearDisabled = computed(() => hiddenCount.value >= props.undoHistory.length && props.redoHistory.length === 0);
function clearHistory(): void {
  hiddenCount.value = props.undoHistory.length;
  showHidden.value = false;
}
const handleRowClick = (rowIndex: number | undefined): void => {
  if (rowIndex !== undefined) emit('scrollToRow', rowIndex);
};
</script>

<template>
  <div class="hl-view">
    <div class="filter-bar">
      <button
        type="button" class="filter-btn" :disabled="!canUndo"
        :data-help="undoDescription ? `Undo: takes back ${undoDescription} in slot ${slotNumber} · Ctrl/⌘+Z` : 'Undo: nothing to take back · Ctrl/⌘+Z'"
        @click="emit('undo')"
      >↶ Undo</button>
      <button
        type="button" class="filter-btn" :disabled="!canRedo"
        :data-help="redoDescription ? `Redo: does ${redoDescription} again in slot ${slotNumber} · Ctrl/⌘+Y` : 'Redo: nothing to do again · Ctrl/⌘+Y'"
        @click="emit('redo')"
      >↷ Redo</button>
      <span class="hl-slot">Slot {{ slotNumber }}</span>
      <div class="filter-end">
        <button
          v-if="hiddenCount > 0" type="button" class="filter-btn" :class="{ active: showHidden }" :aria-pressed="showHidden"
          :data-help="toggleHelp('H, the history entries you hid', showHidden)" @click="showHidden = !showHidden"
        >H</button>
        <ClearButton data-help="Clear: hides the history entries here; undo and redo still work" :disabled="clearDisabled" @click="clearHistory" />
      </div>
    </div>

    <div class="entries-list panel-scrollable">
      <div v-if="hiddenCount === 0 && undoHistory.length === 0 && redoHistory.length === 0" class="empty-state">No history for this slot</div>
      <div v-else-if="shown.length === 0 && redoHistory.length === 0" class="empty-state">History cleared</div>

      <div v-for="entry in shown" :key="'u-' + entry.stackNum" class="hl-entry" :class="{ 'hl-hidden': entry.wasHidden }" :data-help="entry.item.description">
        <span class="hl-index">{{ entry.stackNum }}</span>
        <span class="hl-time">{{ formatTimestamp(entry.item.timestamp) }}</span>
        <span class="hl-desc">{{ entry.item.description }}</span>
        <span v-if="entry.item.affectedRows.length > 0" class="hl-rows">
          <RowRefBadge v-for="rowIdx in entry.item.affectedRows" :key="rowIdx" :row-index="rowIdx" @click="handleRowClick($event)" />
        </span>
      </div>

      <div v-if="redoHistory.length > 0" class="hl-divider">↓ redo available ({{ redoHistory.length }})</div>

      <div v-for="(item, idx) in redoHistory" :key="'r-' + idx" class="hl-entry hl-redo" :data-help="item.description">
        <span class="hl-index">{{ idx + 1 }}</span>
        <span class="hl-time">{{ formatTimestamp(item.timestamp) }}</span>
        <span class="hl-desc">{{ item.description }}</span>
        <span v-if="item.affectedRows.length > 0" class="hl-rows">
          <RowRefBadge v-for="rowIdx in item.affectedRows" :key="rowIdx" :row-index="rowIdx" @click="handleRowClick($event)" />
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.hl-view { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.hl-slot { color: var(--dim); font-size: var(--text-tiny); padding: 0 4px; }
.hl-entry { display: flex; align-items: center; gap: 6px; padding: 3px 8px; border-bottom: 1px solid var(--line); }
.hl-redo { color: var(--dim); font-style: italic; }
.hl-hidden { opacity: 0.4; }
.hl-index, .hl-time { flex: none; color: var(--dim); font-size: var(--text-tiny); }
.hl-index { min-width: 16px; text-align: right; }
.hl-desc { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: var(--text-small); }
.hl-rows { display: flex; flex-wrap: wrap; gap: 2px; white-space: nowrap; }
.hl-divider { text-align: center; color: var(--dim); font-size: var(--text-tiny); padding: 3px 0; border-bottom: 1px dashed var(--line); }
</style>
