<script setup lang="ts">
/** The Problems list: what the analyzer found, one line each; a click jumps to the row (plan 0015). */
import RowRefBadge from './RowRefBadge.vue';
import type { AnalyzerWarning } from '../composables/useStaticAnalyzer';

defineProps<{ problems: AnalyzerWarning[] }>();
const emit = defineEmits<{ (e: 'scrollToRow', rowIndex: number): void }>();
</script>

<template>
  <div class="pl-list panel-scrollable" data-group="list">
    <div v-if="problems.length === 0" class="empty-state"><span>No problems found</span></div>
    <div
      v-for="problem in problems" :key="problem.id" class="pl-item" data-item role="button"
      :data-help="problem.details ? problem.message + ' · ' + problem.details : problem.message"
      @click="emit('scrollToRow', problem.rowIndex)" @keydown.enter.space.prevent="emit('scrollToRow', problem.rowIndex)"
    >
      <span class="pl-bar" :style="{ background: problem.severity === 'error' ? 'var(--danger)' : problem.severity === 'warning' ? 'var(--warn)' : 'var(--dim)' }"></span>
      <RowRefBadge :row-index="problem.rowIndex" @click.stop="emit('scrollToRow', $event)" />
      <span class="pl-text">{{ problem.message }}</span>
    </div>
  </div>
</template>

<style scoped>
.pl-list { flex: 1; min-height: 0; overflow-y: auto; }
.pl-item { display: flex; align-items: flex-start; gap: 6px; padding: 3px 8px; border-bottom: 1px solid var(--line); cursor: pointer; }
.pl-item:hover { background: var(--line); }
.pl-bar { flex: none; width: 3px; height: 14px; margin-top: 1px; border-radius: 1px; }
.pl-text { flex: 1; min-width: 0; color: var(--fg); font-size: var(--text-small); line-height: 1.3; word-break: break-word; }
</style>
