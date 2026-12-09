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
  /** "Clear row 4", "Clear rows 4–7", "Clear fields". */
  clearLabel: string;
  /** The mark covers only some fields: Clear leaves comment and colour. */
  clearsFields: boolean;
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
      <button class="action-btn" data-help="Copy: copies these rows or the marked fields · Ctrl/⌘+C" @click="emit('block', 'copy')">Copy</button>
      <button class="action-btn" :disabled="!hasBlock || isLocked" data-help="Paste: writes the copied block over, from the first of these rows · Ctrl/⌘+V" @click="emit('block', 'paste')">Paste</button>
      <button class="action-btn" :disabled="!hasBlock || isLocked" data-help="Insert: puts the copied rows in at the first of these rows; rows below move down · Ctrl/⌘+Shift+V" @click="emit('block', 'insert')">Insert</button>
    </div>
    <div class="button-row">
      <button class="action-btn sa-danger" :disabled="isLocked" :data-help="clearLabel + ': empties ' + (clearsFields ? 'the marked fields' : 'these rows whole, with comment and colour') + ', and copies them; no row moves · x, Delete, Ctrl/⌘+X'" @click="emit('block', 'clear')">{{ clearLabel }}</button>
    </div>
    <div class="button-row">
      <button class="action-btn" :disabled="!canMoveUp || isLocked" data-help="Move up: moves these rows one row up" @click="emit('moveUp')">Move Up</button>
      <button class="action-btn" :disabled="!canMoveDown || isLocked" data-help="Move down: moves these rows one row down" @click="emit('moveDown')">Move Down</button>
    </div>
    <div class="button-row">
      <button class="action-btn sa-cancel" :disabled="!canDeselect" data-help="Deselect: ends the mark or lets the selected row go · Esc" @click="emit('cancel')">Deselect</button>
    </div>
  </div>
</template>

<style scoped>
.selection-actions { display: flex; flex-direction: column; gap: 2px; }
.button-row { display: flex; gap: 2px; }

/* Flat: no frame, a grey fill on hover; Clear in red text */
.action-btn {
  flex: 1;
  padding: 4px 6px;
  border: 0;
  background: transparent;
  color: var(--fg);
  cursor: pointer;
  font: inherit;
  font-size: var(--text-small);
  text-align: center;
}
.action-btn:hover:not(:disabled), .action-btn:focus-visible { background: var(--line); }
.action-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.action-btn.sa-danger { color: var(--danger); }
.action-btn.sa-cancel { color: var(--dim); }
.action-btn.sa-cancel:hover:not(:disabled) { color: var(--fg); }
</style>
