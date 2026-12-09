<script setup lang="ts">
/** The Log panel: Log and History views under tabs (plan 0008 step 2: split into LogEntries and HistoryList). */
import { ref, computed, watch } from 'vue';
import PanelFrame from './PanelFrame.vue';
import LogEntries from './LogEntries.vue';
import HistoryList from './HistoryList.vue';
import { useWarningLog } from '../composables/useWarningLog';
import { historyHidden } from '../composables/historyView';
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
  (e: 'unnoticeWarning', analyzerWarningId: string): void;
  (e: 'undo'): void;
  (e: 'redo'): void;
}>();

const { entryCount, warningCount, errorCount } = useWarningLog();

const activeView = ref<'log' | 'history'>('history');
const panelTitle = computed(() => (entryCount.value === 0 ? 'Log Monitor' : `Logs (${entryCount.value})`));
// The cut never exceeds the stack (after an aggressive undo). Here, not in HistoryList: this one is
// mounted whatever tab is open, so a later edit is not counted into the hidden part.
watch(() => props.undoHistory.length, (length) => {
  if (length < historyHidden.count[props.activeSlot]) historyHidden.count[props.activeSlot] = length;
});
const historyCount = computed(() => props.undoHistory.length - historyHidden.count[props.activeSlot]);
</script>

<template>
  <PanelFrame ruled :title="panelTitle" help="Log: what the editor noticed and did, with the undo history">
    <template #header-extra>
      <span v-if="warningCount > 0" class="lm-badge lm-warn" data-help="Warnings in the log">{{ warningCount }}</span>
      <span v-if="errorCount > 0" class="lm-badge lm-error" data-help="Errors in the log">{{ errorCount }}</span>
    </template>

    <div class="lm-content">
      <div class="lm-tabs">
        <button type="button" class="filter-btn lm-tab" :class="{ active: activeView === 'log' }" data-help="Log: shows what the editor noticed and did" @click="activeView = 'log'">Log</button>
        <button type="button" class="filter-btn lm-tab" :class="{ active: activeView === 'history' }" data-help="History: the undo and redo steps of this slot" @click="activeView = 'history'">
          History<span v-if="historyCount > 0" class="lm-count">{{ historyCount }}</span>
        </button>
      </div>

      <LogEntries
        v-if="activeView === 'log'"
        :undo-history="undoHistory" :redo-history="redoHistory" :active-slot="activeSlot"
        @scroll-to-row="emit('scrollToRow', $event)" @unnotice-warning="emit('unnoticeWarning', $event)"
      />
      <HistoryList
        v-else
        :undo-history="undoHistory" :redo-history="redoHistory" :can-undo="canUndo" :can-redo="canRedo"
        :undo-description="undoDescription" :redo-description="redoDescription" :active-slot="activeSlot"
        @scroll-to-row="emit('scrollToRow', $event)" @undo="emit('undo')" @redo="emit('redo')"
      />
    </div>
  </PanelFrame>
</template>

<style scoped>
.lm-content { display: flex; flex-direction: column; flex: 1; min-height: 0; }
/* Tabs as plain words: amber when open */
.lm-tabs { display: flex; gap: 2px; padding: 2px 8px 0; }
.lm-tab { flex: none; gap: 6px; padding: 2px 8px; border-color: transparent; }
.lm-tab.active { border-color: transparent; }
.lm-count { color: var(--dim); }
.lm-tab.active .lm-count { color: inherit; }
.lm-badge { padding: 0 5px; border-radius: 6px; font-size: var(--text-tiny); color: var(--bg); white-space: nowrap; }
.lm-warn { background: var(--warn); }
.lm-error { background: var(--danger); }
</style>
