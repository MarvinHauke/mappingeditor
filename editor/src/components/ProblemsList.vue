<script setup lang="ts">
/** The Checks list: what the analyzer found, one line each; a click jumps to the row, the check box marks it seen (plan 0015). */
import SymbolIcon from './SymbolIcon.vue';
import { computed } from 'vue';
import RowRefBadge from './RowRefBadge.vue';
import type { ProblemLine } from '../composables/problemSeen';
import type { AnalyzerWarning } from '../composables/useStaticAnalyzer';

const props = defineProps<{ lines: ProblemLine<AnalyzerWarning>[] }>();
const seenCount = computed(() => props.lines.filter((line) => line.seen).length);
const emit = defineEmits<{ (e: 'scrollToRow', rowIndex: number): void; (e: 'toggleSeen', index: number): void }>();
</script>

<template>
  <div class="pl-list panel-scrollable" data-group="list">
    <div v-if="lines.length === 0" class="empty-state"><span>All checks passed</span></div>
    <div v-else class="pl-head" aria-hidden="true">
      <span class="pl-hcheck" data-help="Seen: tick a check to mark it as seen"><SymbolIcon name="check" /></span><span class="pl-hbar"></span><span class="pl-hrow" data-help="Row: the row the check is about">Row</span><span class="pl-htext" data-help="Check: what the analysis found">Check</span><span v-if="seenCount > 0" class="pl-hseen" data-help="Seen: checks you marked as seen; they sit at the bottom">{{ seenCount }} seen</span>
    </div>
    <div
      v-for="({ problem, seen }, i) in lines" :key="problem.id" class="pl-item" :class="{ 'pl-seen': seen }" data-item role="button"
      :data-help="((problem.full ?? problem.message) + (problem.details ? ' · ' + problem.details : '')) + ' · Space marks it ' + (seen ? 'unseen' : 'seen') + ', Enter jumps to the row'"
      @click="emit('scrollToRow', problem.rowIndex)"
      @keydown.enter.prevent="emit('scrollToRow', problem.rowIndex)" @keydown.space.prevent="emit('toggleSeen', i)"
    >
      <input
        type="checkbox" class="pl-check" tabindex="-1" :checked="seen" :aria-label="'Seen: ' + (problem.full ?? problem.message)"
        data-help="Seen: marks the check as seen; it dims and moves to the bottom" @click.stop @change="emit('toggleSeen', i)"
      />
      <span class="pl-bar" :style="{ background: problem.severity === 'error' ? 'var(--danger)' : problem.severity === 'warning' ? 'var(--warn)' : 'var(--dim)' }"></span>
      <span class="pl-rowcol"><RowRefBadge :row-index="problem.rowIndex" @click.stop="emit('scrollToRow', $event)" /></span>
      <span class="pl-text">{{ problem.message }}</span>
    </div>
  </div>
</template>

<style scoped>
.pl-list { flex: 1; min-height: 0; overflow-y: auto; }
/* A dim head line, as Uses has: the columns of an item (check box, bar, row badge, text) */
.pl-head { display: flex; align-items: center; gap: 6px; padding: 2px 8px; border-bottom: 1px solid var(--line); color: var(--dim); font-size: var(--text-tiny); letter-spacing: 0.04em; text-transform: uppercase; }
.pl-hcheck { flex: none; width: 13px; text-align: center; }
.pl-hbar { flex: none; width: 3px; }
/* The row column is as wide in the head as in an item, so Check starts over the texts */
.pl-hrow, .pl-rowcol { flex: none; width: 4ch; font-size: var(--text-tiny); }
.pl-htext { flex: 1; }
.pl-hseen { margin-left: auto; }
.pl-item { display: flex; align-items: center; gap: 6px; padding: 3px 8px; border-bottom: 1px solid var(--line); cursor: pointer; }
.pl-item:hover { background: var(--line); }
.pl-check { flex: none; margin: 1px 0 0; accent-color: var(--accent); cursor: pointer; }
.pl-bar { flex: none; width: 3px; height: 14px; margin-top: 1px; border-radius: 1px; }
/* A problem is one line: it ends in "…" at the narrowest width; the help line has the whole text */
.pl-text { flex: 1; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; color: var(--fg); font-size: var(--text-small); line-height: 1.3; }
/* A seen problem is dim */
.pl-seen > :not(.pl-check) { opacity: 0.45; }
</style>
