<script setup lang="ts">
/**
 * The Selection panel's actions (plan 0005 step 5): on the mark, else the cursor row. It only reports what was asked; the table's block actions do the work, as for the keys.
 */
import type { BlockCommand } from '../composables/useTableMark';

defineProps<{
  /** There is a mark to end. */
  canEndMark: boolean;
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
    <button class="ui-btn sa-btn" data-help="Copy: copies these rows or the marked fields · Ctrl/⌘+C" @click="emit('block', 'copy')">Copy</button>
    <button class="ui-btn sa-btn" :disabled="!hasBlock || isLocked" data-help="Paste: writes the copied block over, from the first of these rows · Ctrl/⌘+V" @click="emit('block', 'paste')">Paste</button>
    <button class="ui-btn sa-btn" :disabled="!hasBlock || isLocked" data-help="Insert: puts the copied rows in at the first of these rows; rows below move down · Ctrl/⌘+Shift+V" @click="emit('block', 'insert')">Insert</button>
    <button class="ui-btn sa-btn sa-danger" :disabled="isLocked" :data-help="clearLabel + ': empties ' + (clearsFields ? 'the marked fields' : 'these rows whole, with comment and colour') + ', and copies them; no row moves · x, Delete, Ctrl/⌘+X'" @click="emit('block', 'clear')">{{ clearLabel }}</button>
    <button class="ui-btn sa-btn" :disabled="!canMoveUp || isLocked" data-help="Move up: moves these rows one row up" @click="emit('moveUp')">Move Up</button>
    <button class="ui-btn sa-btn" :disabled="!canMoveDown || isLocked" data-help="Move down: moves these rows one row down" @click="emit('moveDown')">Move Down</button>
    <button class="ui-btn sa-btn sa-cancel" :disabled="!canEndMark" data-help="End mark: lets the mark go; the cursor stays · Esc" @click="emit('cancel')">End mark</button>
  </div>
</template>

<style scoped>
/* Framed buttons in three columns; a greyed one keeps its frame, dimmed (.ui-btn) */
.selection-actions { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; }
.sa-btn { padding: 4px 6px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.sa-btn:disabled { cursor: not-allowed; }
.sa-danger { color: var(--danger); }
.sa-cancel { color: var(--dim); }
.sa-cancel:hover:not(:disabled) { color: var(--fg); }
</style>
