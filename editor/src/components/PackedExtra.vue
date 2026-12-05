<script setup lang="ts">
/**
 * A packed-word extra edited part by part (plan 0002, step 5): CALC/SKIP operands, I2C address +
 * port, MIDI CC source mode + controller + value. The parts and choices come from packedExtras.ts,
 * the written word from the core's editPackedExtra; this component draws them and reports the word.
 */
import { computed } from 'vue';
import { EMPTY_KEY, editPackedExtra, fitExtra, type Side, type Triplet, type Version } from '@/core';
import { packedState, type PartOption } from '../composables/packedExtras';
import { useWarningLog } from '../composables/useWarningLog';

const props = defineProps<{
  side: Side;
  triplet: Triplet;
  version: Version;
  /** The user's row-index setting (long names of row operands). */
  displayRowIndexAsHex: boolean;
  isLocked?: boolean;
}>();

const emit = defineEmits<{ 'update:value': [value: number] }>();
const { addDebug } = useWarningLog();

const state = computed(() => packedState(props.side, props.triplet, props.version, !props.displayRowIndexAsHex));
const shownParts = computed(() => (state.value?.parts ?? []).map((part, index) => ({ part, index })).filter((p) => p.part.shown));

/** The options of a part in their groups, in order (one unnamed group when the part has none). */
function groups(options: PartOption[]): { label: string; options: PartOption[] }[] {
  const out: { label: string; options: PartOption[] }[] = [];
  for (const o of options) {
    const label = o.group ?? '';
    const last = out[out.length - 1];
    if (last && last.label === label) last.options.push(o);
    else out.push({ label, options: [o] });
  }
  return out;
}

function titleOf(index: number): string {
  const part = state.value?.parts[index];
  if (!part) return '';
  const chosen = part.options.find((o) => o.key === part.value);
  const text = part.name + ': ' + (chosen?.title ?? '');
  return state.value?.note ? text + ' — ' + state.value.note : text;
}

function onChange(event: Event, index: number): void {
  const value = parseInt((event.target as HTMLSelectElement).value);
  let word: number;
  try {
    // The device's field rule (Decision 19): an edit starts from the extra fitted to its function,
    // so untouched parts get the device's clamp; nothing is fitted before a real edit
    const fitted = { ...props.triplet, extra: fitExtra(props.side, props.triplet, props.version) };
    word = editPackedExtra(props.side, fitted, props.version, index, value);
  } catch (error) {
    // Expected only for an "as read" value out of its range (I2C part above 127): keep the row as is,
    // and leave a trace in the debug log for anything else
    addDebug('system', 'Packed extra not edited: ' + (error instanceof Error ? error.message : String(error)));
    (event.target as HTMLSelectElement).value = String(state.value?.parts[index]?.value ?? EMPTY_KEY);
    return;
  }
  emit('update:value', word);
}
</script>

<template>
  <div class="extras-container pke-container" :class="{ 'container-locked': isLocked, 'pke-has-note': state?.note }">
    <select
      v-for="{ part, index } in shownParts"
      :key="part.name"
      :value="part.value"
      :aria-label="part.name"
      :title="titleOf(index)"
      class="pke-select form-select border-dark pt-1"
      :class="{ 'select-empty': part.value === EMPTY_KEY, 'select-locked': isLocked }"
      :disabled="isLocked"
      @change="onChange($event, index)"
    >
      <template v-for="g in groups(part.options)" :key="g.label">
        <optgroup v-if="g.label" :label="g.label">
          <option v-for="o in g.options" :key="o.key" :value="o.key" :title="o.title" :disabled="o.disabled">{{ o.text }}</option>
        </optgroup>
        <template v-else>
          <option v-for="o in g.options" :key="o.key" :value="o.key" :title="o.title" :disabled="o.disabled">{{ o.text }}</option>
        </template>
      </template>
    </select>
  </div>
</template>

<style scoped>
/* Note: .extras-container and .select-empty are in global form-elements.css */
.pke-container {
  gap: var(--grid-gap);
}

.pke-select {
  flex: 1 1 0;
  min-width: 0;
  background-color: var(--color-primary);
  color: var(--color-text-primary);
}

/* The device reads this word differently than written (operand FF, old-form I2C): see the title */
.pke-has-note .pke-select {
  text-decoration: underline dotted;
}
</style>
