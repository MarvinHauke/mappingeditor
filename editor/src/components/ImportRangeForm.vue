<script setup lang="ts">
/**
 * The row-range form both import dialogs share (plan 0008 step 2): which rows of the file, and where
 * they go. It only shows and reports; the numbers are kept (and clamped) by useImportRange.
 */
defineProps<{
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
const typed = (e: Event): number => +(e.target as HTMLInputElement).value;
</script>

<template>
  <div class="irf-form">
    <div class="irf-group">
      <span class="irf-label">From file</span>
      <div class="irf-line">
        <span class="irf-word">Start</span>
        <input type="number" class="ui-input irf-input" :value="startLine" :min="0" :max="rowCount - 1" aria-label="Start row"
          data-help="Start: the first row of the block to import · type a row number" @change="emit('start', typed($event))" />
        <span class="irf-steps">
          <button type="button" class="irf-step" data-help="First row of the block: one lower" aria-label="Start row down" @click="emit('start', startLine - 1)">▴</button>
          <button type="button" class="irf-step" data-help="First row of the block: one higher" aria-label="Start row up" @click="emit('start', startLine + 1)">▾</button>
        </span>
        <span class="irf-word">to</span>
        <input type="number" class="ui-input irf-input" :value="endLine" :min="startLine" :max="rowCount - 1" aria-label="Last row"
          data-help="To: the last row of the block to import · type a row number" @change="emit('end', typed($event))" />
        <span class="irf-steps">
          <button type="button" class="irf-step" data-help="Last row of the block: one lower" aria-label="End row down" @click="emit('end', endLine - 1)">▴</button>
          <button type="button" class="irf-step" data-help="Last row of the block: one higher" aria-label="End row up" @click="emit('end', endLine + 1)">▾</button>
        </span>
        <span class="irf-count">{{ selectedCount }} rows</span>
      </div>
    </div>

    <div class="irf-group">
      <span class="irf-label">Insert at</span>
      <div class="irf-line">
        <input type="number" class="ui-input irf-input" :value="targetRow" :min="0" :max="lastRow" aria-label="Insert row"
          data-help="Insert at: the row where the block goes in; it overwrites as many rows as it has · type a row number" @change="emit('target', typed($event))" />
        <span class="irf-steps">
          <button type="button" class="irf-step" data-help="Insert row: one lower" aria-label="Insert row down" @click="emit('target', targetRow - 1)">▴</button>
          <button type="button" class="irf-step" data-help="Insert row: one higher" aria-label="Insert row up" @click="emit('target', targetRow + 1)">▾</button>
        </span>
        <button type="button" class="ui-btn irf-free" data-help="First free row: sets Insert at to the first empty row" @click="emit('firstFree')">↓ First free row</button>
      </div>
    </div>

    <div v-if="selectedCount > 0" class="irf-note">Rows {{ targetRow }}–{{ lastTargetRow }} will be overwritten</div>
  </div>
</template>

<style scoped>
.irf-form { display: flex; flex-direction: column; gap: 8px; }
.irf-group { display: flex; flex-direction: column; gap: 3px; }
.irf-label { color: var(--dim); font-size: var(--text-tiny); text-transform: uppercase; letter-spacing: 0.08em; }
.irf-line { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.irf-word { color: var(--dim); font-size: var(--text-tiny); }
.irf-input { width: 4.5ch; text-align: center; -moz-appearance: textfield; appearance: textfield; }
.irf-input::-webkit-outer-spin-button, .irf-input::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.irf-steps { display: flex; flex-direction: column; }
.irf-step { height: 11px; padding: 0 3px; background: transparent; border: 0; color: var(--dim); font-size: var(--text-tiny); line-height: 1; cursor: pointer; }
.irf-step:hover, .irf-step:focus-visible { color: var(--accent); }
.irf-count { color: var(--dim); font-size: var(--text-tiny); }
.irf-free { margin-left: auto; font-size: var(--text-tiny); }
.irf-note { color: var(--warn); font-size: var(--text-tiny); }
</style>
