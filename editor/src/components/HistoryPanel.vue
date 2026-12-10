<script setup lang="ts">
/** The History tab's content: the notices and your edits (LogEntries) (plan 0015; Undo and Redo are in the header, plan 0005 Decision 37). */
import LogEntries from './LogEntries.vue';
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

</script>

<template>
  <LogEntries :undo-history="undoHistory" :redo-history="redoHistory" :active-slot="activeSlot" @scroll-to-row="emit('scrollToRow', $event)" @go-to-step="(verb, times, rows) => emit('goToStep', verb, times, rows)">
  </LogEntries>
</template>
