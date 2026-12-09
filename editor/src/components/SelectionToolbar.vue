<script setup lang="ts">
/** The Selection panel: the actions on the mark, else on the selected row (plan 0012). */
import { computed, ref } from 'vue';
import BasePanel from './BasePanel.vue';
import SelectionActions from './SelectionActions.vue';
import type { BlockCommand } from '../composables/useTableMark';

const props = defineProps<{
  /** The rows the actions take: the mark's, else the selected one. */
  rowCount: number;
  isMarked: boolean;
  hasBlock: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  isLocked: boolean;
}>();

const emit = defineEmits<{
  (e: 'block', command: BlockCommand): void;
  (e: 'moveUp'): void;
  (e: 'moveDown'): void;
  (e: 'setColor', color: string | null): void;
  (e: 'cancel'): void;
}>();

const storageKey = 'selection-toolbar-expanded';
const isExpanded = ref(localStorage.getItem(storageKey) === 'true');

/** Folded it is just "Selection"; open it says how many rows the actions take. */
const panelTitle = computed(() => {
  if (!isExpanded.value || props.rowCount === 0) return 'Selection';
  return `${props.rowCount} row${props.rowCount === 1 ? '' : 's'} ${props.isMarked ? 'marked' : 'selected'}`;
});
</script>

<template>
  <BasePanel
    :title="panelTitle"
    :storage-key="storageKey"
    custom-max-height="none"
    @expanded-change="isExpanded = $event"
  >
    <div class="st-content">
      <SelectionActions
        :row-count="rowCount"
        :has-block="hasBlock"
        :can-move-up="canMoveUp"
        :can-move-down="canMoveDown"
        :is-locked="isLocked"
        @block="(command) => emit('block', command)"
        @move-up="emit('moveUp')"
        @move-down="emit('moveDown')"
        @set-color="(color) => emit('setColor', color)"
        @cancel="emit('cancel')"
      />
    </div>
  </BasePanel>
</template>

<style scoped>
.st-content { padding: 8px 4px; }
</style>
