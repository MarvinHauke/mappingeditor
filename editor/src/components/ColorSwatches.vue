<script setup lang="ts">
/** The row colours: one click colours the rows the Selection panel shows (plan 0005 step 4). */
import SymbolIcon from './SymbolIcon.vue';
import { COLOR_PALETTE, ROW_COLORS } from '../constants/colors';
import { rowColorName } from '../composables/rowColorName';

defineProps<{ current?: string; isLocked: boolean }>();
/** A name of the palette, or null to take the colour off. */
const emit = defineEmits<{ pick: [name: string | null] }>();
</script>

<template>
  <div class="cw-row">
    <button
      v-for="color in ROW_COLORS" :key="color.name" type="button" class="cw-swatch" :class="{ 'cw-current': current === COLOR_PALETTE[color.name] }"
      :style="{ backgroundColor: rowColorName(color.value) }" :disabled="isLocked"
      :aria-label="color.name" :data-help="'Color ' + color.name + ': gives these rows this background'"
      @click="emit('pick', color.name)"
    ></button>
    <button type="button" class="cw-swatch" :disabled="isLocked" aria-label="No colour" data-help="No color: takes the colour off these rows" @click="emit('pick', null)"><SymbolIcon name="close" /></button>
  </div>
</template>

<style scoped>
.cw-row { display: flex; gap: 4px; }
.cw-swatch { display: flex; align-items: center; justify-content: center; flex: 1; height: 22px; padding: 0; border: 1px solid var(--line); background: transparent; color: var(--fg); cursor: pointer; }
.cw-swatch:hover:not(:disabled), .cw-swatch:focus-visible { border-color: var(--accent); }
.cw-current { outline: 2px solid var(--accent); }
.cw-swatch:disabled { opacity: 0.4; cursor: not-allowed; }
</style>
