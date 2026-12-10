<script setup lang="ts">
/** The History tab's content: the notices and your edits (LogEntries), with the notice badges on its tool line (plans 0008 Decision 11, 0015; Undo and Redo are in the header, plan 0005 Decision 37). */
import LogEntries from './LogEntries.vue';
import { useWarningLog } from '../composables/useWarningLog';
import type { CommandMetadata } from '../commands/Command';

defineProps<{
  undoHistory: CommandMetadata[];
  redoHistory: CommandMetadata[];
  activeSlot: 'A' | 'B';
}>();

const emit = defineEmits<{
  (e: 'scrollToRow', rowIndex: number): void;
  (e: 'goToStep', verb: 'undo' | 'redo', times: number, rows: { first: number; last: number } | null): void;
}>();

const { warningCount, errorCount } = useWarningLog();
</script>

<template>
  <LogEntries :undo-history="undoHistory" :redo-history="redoHistory" :active-slot="activeSlot" @scroll-to-row="emit('scrollToRow', $event)" @go-to-step="(verb, times, rows) => emit('goToStep', verb, times, rows)">
    <template #tools>
      <span v-if="warningCount > 0" class="hp-badge hp-warn" data-help="Warnings among the notices">{{ warningCount }}</span>
      <span v-if="errorCount > 0" class="hp-badge hp-error" data-help="Errors among the notices">{{ errorCount }}</span>
    </template>
  </LogEntries>
</template>

<style scoped>
.hp-badge { padding: 0 5px; border-radius: 6px; font-size: var(--text-tiny); color: var(--bg); white-space: nowrap; }
.hp-warn { background: var(--warn); }
.hp-error { background: var(--danger); }
</style>
