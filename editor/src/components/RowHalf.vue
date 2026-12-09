<script setup lang="ts">
/** One half of a row in the Selection panel: its three fields, a click edits one; its value below. */
import type { FieldName } from '@/core';
import ClearButton from './ClearButton.vue';
import type { FieldLine, ValueLine } from '../composables/selectionView';

defineProps<{
  title: 'Source' | 'Destination';
  fields: FieldLine[];
  /** Null while the Values are folded. */
  value: ValueLine | null;
  isLocked: boolean;
}>();

const emit = defineEmits<{ field: [field: FieldName]; clear: [] }>();
</script>

<template>
  <div class="rh-half">
    <div class="rh-title">
      <span>{{ title }}</span>
      <ClearButton :disabled="isLocked || fields[0].long === '—'" :data-help="'Clear ' + title.toLowerCase() + ': empties this half of the row'" :aria-label="'Clear ' + title.toLowerCase()" @click="emit('clear')">X</ClearButton>
    </div>
    <button v-for="line in fields" :key="line.field" type="button" class="rh-field" :data-help="line.help + ' · click edits it'" @click="emit('field', line.field)">
      <span class="rh-name">{{ line.name }}</span><span class="rh-short">{{ line.short }}</span><span class="rh-long">{{ line.long }}</span>
    </button>
    <div v-if="value" class="rh-value" :data-help="value.help ?? title + ' value: what the row holds without running'">
      <span class="rh-text">{{ value.text }}</span>
      <span class="rh-bar"><span :style="{ width: value.percent + '%' }"></span></span>
    </div>
  </div>
</template>

<style scoped>
.rh-half { display: flex; flex-direction: column; }
.rh-title { display: flex; justify-content: space-between; align-items: center; height: 24px; color: var(--dim); border-bottom: 1px solid var(--line); }
.rh-field { display: grid; grid-template-columns: 9ch 8ch 1fr; gap: 8px; align-items: center; height: 22px; padding: 0 4px; background: transparent; border: 0; color: var(--fg); font: inherit; text-align: left; cursor: pointer; }
.rh-field:hover, .rh-field:focus-visible { background: var(--line); }
.rh-name { color: var(--dim); }
.rh-short { white-space: pre; font-size: var(--text-small); }
.rh-long { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.rh-value { padding: 2px 4px; color: var(--dim); }
.rh-text { display: block; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.rh-bar { display: block; height: 4px; background: var(--sunken); }
.rh-bar span { display: block; height: 100%; background: var(--accent); }
</style>
