<script setup lang="ts">
/** One half of a row in the Selection panel: its three fields, a click edits one; its value below. */
import type { FieldName } from '@/core';
import { onBeforeUnmount, ref, watch } from 'vue';
import ClearButton from './ClearButton.vue';
import ValueRow from './ValueRow.vue';
import { askAgain } from '../composables/askAgain';
import { showHelpResult } from '../composables/useHelpLine';
import type { FieldLine, ValueLine } from '../composables/selectionView';

const props = defineProps<{
  title: 'Source' | 'Destination';
  /** The row shown: another row forgets a question. */
  row: number;
  fields: FieldLine[];
  /** Null while the Values are folded. */
  value: ValueLine | null;
  isLocked: boolean;
}>();

const emit = defineEmits<{ field: [field: FieldName]; clear: [] }>();

// Clearing a half asks for a second press (it may not be undoable after a reload); Esc, another row
// or 4 s forget the question
const asking = ref(false);
const ask = askAgain(4000, (value) => {
  asking.value = value;
  if (value) window.addEventListener('keydown', onKey, true);
  else window.removeEventListener('keydown', onKey, true);
});
function onKey(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  // One Esc does one thing: the mark, the selection and the drawer skip a prevented key
  event.preventDefault();
  ask.cancel();
}
function pressClear(event: MouseEvent): void {
  // A double click or a held Enter is no answer
  if (event.detail > 1) return;
  const side = props.title.toLowerCase();
  if (ask.press()) emit('clear');
  else showHelpResult(`Clear ${side}? press the button again to empty this half · Esc cancels`);
}
watch(() => props.row, () => ask.cancel());
onBeforeUnmount(() => ask.cancel());
</script>

<template>
  <div class="rh-half">
    <div class="rh-title">
      <span>{{ title }}</span>
      <ClearButton :asking="asking" :disabled="isLocked || fields[0].long === '—'" :data-help="asking ? 'Clear ' + title.toLowerCase() + '? press again to empty this half · Esc cancels' : 'Clear ' + title.toLowerCase() + ': empties this half of the row · asks to press again'" :aria-label="asking ? 'Clear ' + title.toLowerCase() + '? press again' : 'Clear ' + title.toLowerCase()" @click="pressClear" @keydown.enter="(e: KeyboardEvent) => e.repeat && e.preventDefault()"/>
    </div>
    <button v-for="line in fields" :key="line.field" type="button" class="rh-field" :data-help="line.help + ' · click edits it'" @click="emit('field', line.field)">
      <span class="rh-name">{{ line.name }}</span><span class="rh-short">{{ line.short }}</span><span class="rh-long">{{ line.long }}</span>
    </button>
    <div v-if="value" class="rh-value" :data-help="value.help ?? title + ' value: what the row holds without running'">
      <span class="rh-name">Value</span>
      <ValueRow :flag="value.flag" :text="value.text" :hex="value.hex" :fill="value.fill" />
    </div>
  </div>
</template>

<style scoped>
.rh-half { display: flex; flex-direction: column; }
/* A heading: small dim capitals, a thin rule above it across the column (plan 0008 Decision 9) */
.rh-title { display: flex; justify-content: space-between; align-items: center; height: 28px; margin: 4px -14px 0; padding: 0 14px; border-top: 1px solid var(--line); color: var(--dim); font-size: var(--text-tiny); text-transform: uppercase; letter-spacing: 0.08em; }
.rh-field { display: grid; grid-template-columns: 9ch calc(10ch + 8px) 1fr; gap: 8px; align-items: center; height: 24px; padding: 0 4px; background: transparent; border: 0; color: var(--fg); font: inherit; text-align: left; cursor: pointer; }
.rh-field:hover, .rh-field:focus-visible { background: var(--line); }
.rh-name { color: var(--dim); }
.rh-short { white-space: pre; font-size: var(--text-small); }
.rh-long { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
/* One more row of the fields' grid: label, then the value's columns from the short column on (Decision 10) */
.rh-value { --vr-gap: 4px; --vr-pad: 1ch; --vr-colgap: 8px; display: grid; grid-template-columns: 9ch 1fr; gap: 8px; align-items: center; height: 24px; padding: 0 4px; }
</style>
