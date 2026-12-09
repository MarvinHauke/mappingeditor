<script setup lang="ts">
/** The History panel: your edits and the notices (what needs you), Undo / Redo in the heading (plans 0008 Decision 11, 0015). */
import { computed } from 'vue';
import PanelFrame from './PanelFrame.vue';
import LogEntries from './LogEntries.vue';
import { useWarningLog } from '../composables/useWarningLog';
import { stepHelp } from '../composables/historyView';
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
const panelTitle = computed(() => (entryCount.value === 0 ? 'History' : `History (${entryCount.value})`));
</script>

<template>
  <PanelFrame ruled :title="panelTitle" help="History: your edits, with Undo and Redo, and the notices that need you">
    <template #header-extra>
      <span v-if="warningCount > 0" class="lm-badge lm-warn" data-help="Warnings among the notices">{{ warningCount }}</span>
      <span v-if="errorCount > 0" class="lm-badge lm-error" data-help="Errors among the notices">{{ errorCount }}</span>
      <button type="button" class="lm-step" data-group="heading" :disabled="!canUndo" :data-help="stepHelp('Undo', undoDescription)" @click="emit('undo')">Undo</button>
      <button type="button" class="lm-step" data-group="heading" :disabled="!canRedo" :data-help="stepHelp('Redo', redoDescription)" @click="emit('redo')">Redo</button>
    </template>

    <LogEntries
      :undo-history="undoHistory" :redo-history="redoHistory" :active-slot="activeSlot"
      @scroll-to-row="emit('scrollToRow', $event)" @unnotice-warning="emit('unnoticeWarning', $event)"
    />
  </PanelFrame>
</template>

<style scoped>
.lm-badge { padding: 0 5px; border-radius: 6px; font-size: var(--text-tiny); color: var(--bg); white-space: nowrap; }
.lm-warn { background: var(--warn); }
.lm-error { background: var(--danger); }
/* Undo and Redo: plain words, dim when there is nothing to do */
.lm-step { border: 0; background: none; padding: 0 2px; font: inherit; letter-spacing: inherit; text-transform: none; color: var(--fg); cursor: pointer; }
.lm-step:hover:not(:disabled), .lm-step:focus-visible { color: var(--accent); }
.lm-step:disabled { color: var(--dim); opacity: 0.5; cursor: default; }
</style>
