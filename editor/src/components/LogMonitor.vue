<script setup lang="ts">
/** The right column's lower panel: tabs History (your edits and the notices, Undo / Redo in the heading) | Problems (plans 0008 Decision 11, 0015). */
import { ref, toRef } from 'vue';
import PanelFrame from './PanelFrame.vue';
import LogEntries from './LogEntries.vue';
import ProblemsList from './ProblemsList.vue';
import { useWarningLog } from '../composables/useWarningLog';
import { useProblemsSeen } from '../composables/useProblemsSeen';
import { stepHelp } from '../composables/historyView';
import type { AnalyzerWarning } from '../composables/useStaticAnalyzer';
import type { CommandMetadata } from '../commands/Command';

const props = defineProps<{
  undoHistory: CommandMetadata[];
  redoHistory: CommandMetadata[];
  canUndo: boolean;
  canRedo: boolean;
  undoDescription: string | null;
  redoDescription: string | null;
  activeSlot: 'A' | 'B';
  problems: AnalyzerWarning[];
}>();

const emit = defineEmits<{
  (e: 'scrollToRow', rowIndex: number): void;
  (e: 'undo'): void;
  (e: 'redo'): void;
}>();

const { entryCount, warningCount, errorCount } = useWarningLog();
const { lines, counts, toggle } = useProblemsSeen(toRef(props, 'problems'), toRef(props, 'activeSlot'));
const tab = ref<'history' | 'problems'>('history');
</script>

<template>
  <PanelFrame ruled title="History" :help="tab === 'history' ? 'History: your edits, with Undo and Redo, and the notices that need you' : 'Problems: what the analysis found in the mapping · click jumps to the row'">
    <template #title>
      <span class="lm-tabs" data-group="views">
        <button type="button" class="lm-tab" :class="{ 'lm-on': tab === 'history' }" :aria-pressed="tab === 'history'" data-help="History: your edits and the notices that need you" @click="tab = 'history'">History<span v-if="entryCount > 0" class="lm-count">{{ entryCount }}</span></button>
        <button type="button" class="lm-tab" :class="{ 'lm-on': tab === 'problems' }" :aria-pressed="tab === 'problems'" data-help="Problems: what the analysis found in the mapping · click one to jump to its row" @click="tab = 'problems'">Problems<span v-if="problems.length > 0" class="lm-count">{{ counts.unseen }}<template v-if="counts.seen > 0"> · {{ counts.seen }} seen</template></span></button>
      </span>
    </template>
    <template #header-extra>
      <template v-if="tab === 'history'">
        <span v-if="warningCount > 0" class="lm-badge lm-warn" data-help="Warnings among the notices">{{ warningCount }}</span>
        <span v-if="errorCount > 0" class="lm-badge lm-error" data-help="Errors among the notices">{{ errorCount }}</span>
        <button type="button" class="lm-step" data-group="heading" :disabled="!canUndo" :data-help="stepHelp('Undo', undoDescription)" @click="emit('undo')">Undo</button>
        <button type="button" class="lm-step" data-group="heading" :disabled="!canRedo" :data-help="stepHelp('Redo', redoDescription)" @click="emit('redo')">Redo</button>
      </template>
    </template>

    <LogEntries
      v-if="tab === 'history'"
      :undo-history="undoHistory" :redo-history="redoHistory" :active-slot="activeSlot"
      @scroll-to-row="emit('scrollToRow', $event)"
    />
    <ProblemsList v-else :lines="lines" @scroll-to-row="emit('scrollToRow', $event)" @toggle-seen="toggle(lines[$event].problem)" />
  </PanelFrame>
</template>

<style scoped>
/* The tabs as the Variables panel's Values | Uses: plain words, amber when open */
.lm-tabs { display: inline-flex; gap: 2px; }
.lm-tab { height: 20px; padding: 0 8px; background: transparent; border: 0; color: var(--dim); font: inherit; font-size: var(--text-small); letter-spacing: 0; text-transform: none; line-height: 20px; cursor: pointer; }
.lm-tab:hover, .lm-tab:focus-visible { background: var(--line); color: var(--fg); }
.lm-tab.lm-on { color: var(--accent); background: transparent; }
.lm-count { margin-left: 4px; color: var(--dim); }
.lm-badge { padding: 0 5px; border-radius: 6px; font-size: var(--text-tiny); color: var(--bg); white-space: nowrap; }
.lm-warn { background: var(--warn); }
.lm-error { background: var(--danger); }
/* Undo and Redo: plain words, dim when there is nothing to do */
.lm-step { border: 0; background: none; padding: 0 2px; font: inherit; letter-spacing: inherit; text-transform: none; color: var(--fg); cursor: pointer; }
.lm-step:hover:not(:disabled), .lm-step:focus-visible { color: var(--accent); }
.lm-step:disabled { color: var(--dim); opacity: 0.5; cursor: default; }
</style>
