<script setup lang="ts">
/**
 * The row-range form of the Import panel's Add rows (plans 0008, 0014): which rows of the file, and where
 * they go. It only shows and reports; the numbers are kept (and clamped) by useImportRange.
 */
import SymbolButton from './SymbolButton.vue';
import { nextTick } from 'vue';
import { parseRowNumber, rowNumber } from '../services/rowWords';

const props = defineProps<{
  /** Rows in the file; the last row to take is one less. */
  rowCount: number;
  lastRow: number;
  startLine: number;
  endLine: number;
  targetRow: number;
  selectedCount: number;
  lastTargetRow: number;
}>();
const emit = defineEmits<{ start: [row: number]; end: [row: number]; target: [row: number]; firstFree: [] }>();
/** A typed row in the app's Row Index Format; anything else, or a row the form clamps back, shows the kept value again. */
function typed(e: Event, current: () => number, send: (row: number) => void): void {
  const input = e.target as HTMLInputElement;
  const row = parseRowNumber(input.value);
  if (row !== null) send(row);
  void nextTick(() => { input.value = rowNumber(current()); });
}
</script>

<template>
  <div class="irf-form">
    <div class="irf-group">
      <span class="irf-label">From file</span>
      <div class="irf-line">
        <span class="irf-word">Start</span>
        <input type="text" class="ui-input irf-input" :value="rowNumber(startLine)" aria-label="Start row"
          data-help="Start: the first row of the block to import · type a row number" @change="typed($event, () => props.startLine, (r) => emit('start', r))" />
        <span class="irf-steps">
          <SymbolButton class="irf-step" symbol="chevron-up" data-help="First row of the block: one row earlier" aria-label="Start row one row earlier" @click="emit('start', startLine - 1)" />
          <SymbolButton class="irf-step" symbol="chevron-down" data-help="First row of the block: one row later" aria-label="Start row one row later" @click="emit('start', startLine + 1)" />
        </span>
        <span class="irf-word">to</span>
        <input type="text" class="ui-input irf-input" :value="rowNumber(endLine)" aria-label="Last row"
          data-help="To: the last row of the block to import · type a row number" @change="typed($event, () => props.endLine, (r) => emit('end', r))" />
        <span class="irf-steps">
          <SymbolButton class="irf-step" symbol="chevron-up" data-help="Last row of the block: one row earlier" aria-label="End row one row earlier" @click="emit('end', endLine - 1)" />
          <SymbolButton class="irf-step" symbol="chevron-down" data-help="Last row of the block: one row later" aria-label="End row one row later" @click="emit('end', endLine + 1)" />
        </span>
        <span class="irf-count">{{ selectedCount }} rows</span>
      </div>
    </div>

    <div class="irf-group">
      <span class="irf-label">Insert at</span>
      <div class="irf-line">
        <input type="text" class="ui-input irf-input" :value="rowNumber(targetRow)" aria-label="Insert row"
          data-help="Insert at: the row where the block goes in; it overwrites as many rows as it has · type a row number" @change="typed($event, () => props.targetRow, (r) => emit('target', r))" />
        <span class="irf-steps">
          <SymbolButton class="irf-step" symbol="chevron-up" data-help="Insert row: one row earlier" aria-label="Insert row one row earlier" @click="emit('target', targetRow - 1)" />
          <SymbolButton class="irf-step" symbol="chevron-down" data-help="Insert row: one row later" aria-label="Insert row one row later" @click="emit('target', targetRow + 1)" />
        </span>
        <button type="button" class="ui-btn irf-free" data-help="First free row: sets Insert at to the first empty row" @click="emit('firstFree')">First free row</button>
      </div>
    </div>

    <div v-if="selectedCount > 0" class="irf-note">Rows {{ rowNumber(targetRow) }}–{{ rowNumber(lastTargetRow) }} will be overwritten</div>
  </div>
</template>

<style scoped>
.irf-form { display: flex; flex-direction: column; gap: 8px; }
.irf-group { display: flex; flex-direction: column; gap: 3px; }
.irf-label { color: var(--dim); font-size: var(--text-tiny); text-transform: uppercase; letter-spacing: 0.08em; }
.irf-line { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.irf-word { color: var(--dim); font-size: var(--text-tiny); }
.irf-input { width: 4.5ch; text-align: center; }
.irf-steps { display: flex; flex-direction: column; }
.irf-count { color: var(--dim); font-size: var(--text-tiny); }
.irf-free { margin-left: auto; font-size: var(--text-tiny); }
.irf-note { color: var(--warn); font-size: var(--text-tiny); }
</style>
