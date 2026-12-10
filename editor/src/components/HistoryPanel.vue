<script setup lang="ts">
/** The History tab's content: the notices and your edits (LogEntries), with the notice badges and Undo / Redo on its tool line (plans 0008 Decision 11, 0015). */
import LogEntries from './LogEntries.vue';
import { useWarningLog } from '../composables/useWarningLog';
import { stepHelp } from '../composables/historyView';
import type { CommandMetadata } from '../commands/Command';

defineProps<{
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

const { warningCount, errorCount } = useWarningLog();
</script>

<template>
  <LogEntries :undo-history="undoHistory" :redo-history="redoHistory" :active-slot="activeSlot" @scroll-to-row="emit('scrollToRow', $event)">
    <template #tools>
      <span v-if="warningCount > 0" class="hp-badge hp-warn" data-help="Warnings among the notices">{{ warningCount }}</span>
      <span v-if="errorCount > 0" class="hp-badge hp-error" data-help="Errors among the notices">{{ errorCount }}</span>
      <button type="button" class="hp-step" :disabled="!canUndo" :data-help="stepHelp('Undo', undoDescription)" @click="emit('undo')">Undo</button>
      <button type="button" class="hp-step" :disabled="!canRedo" :data-help="stepHelp('Redo', redoDescription)" @click="emit('redo')">Redo</button>
    </template>
  </LogEntries>
</template>

<style scoped>
.hp-badge { padding: 0 5px; border-radius: 6px; font-size: var(--text-tiny); color: var(--bg); white-space: nowrap; }
.hp-warn { background: var(--warn); }
.hp-error { background: var(--danger); }
.hp-step { border: 0; background: none; padding: 0 2px; font: inherit; font-size: var(--text-small); color: var(--fg); cursor: pointer; }
.hp-step:hover:not(:disabled), .hp-step:focus-visible { color: var(--accent); }
.hp-step:disabled { color: var(--dim); opacity: 0.5; cursor: default; }
</style>
