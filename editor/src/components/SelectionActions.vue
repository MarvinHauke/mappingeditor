<script setup lang="ts">
/**
 * The Selection panel's actions (plan 0005 step 5): on the mark, else the selected row, else the
 * cursor row. It only reports what was asked; the table's block actions do the work, as for the keys.
 */
import type { BlockCommand } from '../composables/useTableMark';

defineProps<{
  /** There is a mark or a selected row to let go. */
  canDeselect: boolean;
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
</script>

<template>
  <div class="selection-actions">
    <div class="button-row">
      <button class="action-btn" data-help="Copy: copies these rows or the marked fields · Ctrl/⌘+C with a mark or selected row" @click="emit('block', 'copy')">Copy</button>
      <button class="action-btn" :disabled="!hasBlock || isLocked" data-help="Paste: writes the copied block over, from the first of these rows · Ctrl/⌘+V" @click="emit('block', 'paste')">Paste</button>
      <button class="action-btn" :disabled="!hasBlock || isLocked" data-help="Insert: puts the copied rows in at the first of these rows; rows below move down · Ctrl/⌘+Shift+V" @click="emit('block', 'insert')">Insert</button>
    </div>
    <div class="button-row">
      <button class="action-btn btn-danger" :disabled="isLocked" data-help="Empty: empties these rows or the marked fields, and copies them · Ctrl/⌘+X with a mark or selected row" @click="emit('block', 'empty')">Empty</button>
      <button class="action-btn btn-danger" :disabled="isLocked" data-help="Delete: empties these rows whole, and copies them; no row moves · Ctrl/⌘+Shift+Backspace with a mark or selected row" @click="emit('block', 'delete')">Delete</button>
    </div>
    <div class="button-row">
      <button class="action-btn" :disabled="!canMoveUp || isLocked" data-help="Move up: moves these rows one row up" @click="emit('moveUp')">Move Up</button>
      <button class="action-btn" :disabled="!canMoveDown || isLocked" data-help="Move down: moves these rows one row down" @click="emit('moveDown')">Move Down</button>
    </div>
    <div class="button-row">
      <button class="action-btn btn-cancel" :disabled="!canDeselect" data-help="Deselect: ends the mark or lets the selected row go · Esc" @click="emit('cancel')">Deselect</button>
    </div>
  </div>
</template>

<style scoped>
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
