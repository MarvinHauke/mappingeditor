<script setup lang="ts">
/**
 * The Selection panel's actions (plan 0012 Decision 16): on the mark, else on the selected row. It
 * only reports what was asked; the table's block actions do the work, as for the keys.
 */
import { computed } from 'vue';
import type { BlockCommand } from '../composables/useTableMark';

const props = defineProps<{
  /** The rows the actions take; 0 with neither a mark nor a selected row. */
  rowCount: number;
  hasBlock: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  isLocked: boolean;
}>();

const emit = defineEmits<{
  block: [command: BlockCommand];
  moveUp: [];
  moveDown: [];
  cancel: [];
}>();

const hint = computed(() => (props.hasBlock
  ? 'Copied: click a row number, then Paste or Insert'
  : 'Click a row number; Shift+click or drag marks'));

</script>

<template>
  <div v-if="!rowCount" class="no-selection">
    <div class="empty-message">No rows selected</div>
    <div class="hint">{{ hint }}</div>
  </div>

  <div v-else class="selection-actions">
    <div class="button-row">
      <button class="action-btn" data-help="Copy: copies the mark or the selected row · Ctrl/⌘+C" @click="emit('block', 'copy')">Copy</button>
      <button class="action-btn" :disabled="!hasBlock || isLocked" data-help="Paste: writes the copied block over, from the first marked or selected row · Ctrl/⌘+V" @click="emit('block', 'paste')">Paste</button>
      <button class="action-btn" :disabled="!hasBlock || isLocked" data-help="Insert: puts the copied rows in at the first marked or selected row; rows below move down · Ctrl/⌘+Shift+V" @click="emit('block', 'insert')">Insert</button>
    </div>
    <div class="button-row">
      <button class="action-btn btn-danger" :disabled="isLocked" data-help="Empty: empties the marked fields or the selected row, and copies them · Ctrl/⌘+X" @click="emit('block', 'empty')">Empty</button>
      <button class="action-btn btn-danger" :disabled="isLocked" data-help="Delete: empties the marked or selected rows whole, and copies them; no row moves · Ctrl/⌘+Shift+Backspace" @click="emit('block', 'delete')">Delete</button>
    </div>
    <div class="button-row">
      <button class="action-btn" :disabled="!canMoveUp || isLocked" data-help="Move up: moves the marked or selected rows one row up" @click="emit('moveUp')">Move Up</button>
      <button class="action-btn" :disabled="!canMoveDown || isLocked" data-help="Move down: moves the marked or selected rows one row down" @click="emit('moveDown')">Move Down</button>
    </div>
    <div class="button-row">
      <button class="action-btn btn-cancel" data-help="Deselect: ends the mark or lets the selected row go · Esc" @click="emit('cancel')">Deselect</button>
    </div>
  </div>
</template>

<style scoped>
.no-selection {
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-align: center;
  padding: 4px 0;
}

.empty-message {
  color: var(--fg);
  font-weight: bold;
  font-size: 11px;
}

.hint {
  color: var(--dim);
  font-size: 10px;
}

.selection-actions {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.button-row {
  display: flex;
  gap: 2px;
}

.action-btn {
  flex: 1;
  padding: 4px 6px;
  border: 1px solid var(--line);
  background-color: transparent;
  color: var(--fg);
  cursor: pointer;
  font-size: 10px;
  font-weight: bold;
  transition: background-color 0.15s;
  text-align: center;
}

.action-btn:hover:not(:disabled) {
  background-color: var(--line);
}

.action-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.action-btn.btn-danger {
  background-color: color-mix(in srgb, var(--danger) 10%, transparent);
  border-color: var(--danger);
  color: var(--danger);
}

.action-btn.btn-danger:hover:not(:disabled) {
  background-color: color-mix(in srgb, var(--danger) 25%, transparent);
}

.action-btn.btn-cancel {
  background-color: transparent;
  border-color: var(--line);
  color: var(--dim);
}

.action-btn.btn-cancel:hover:not(:disabled) {
  background-color: var(--line);
  color: var(--fg);
}
</style>
