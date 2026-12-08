<script setup lang="ts">
/** The NRPN source extra: the NRPN controller number 0-9999 (Appendix A). Reports the new word; the row's labels come from the lookup. */
import { SourceExtra, rangeWord, rangeNumber, rangeLimits } from '@/core';

defineProps<{
  modelValue: SourceExtra
  isLocked?: boolean
}>();
const emit = defineEmits<{ 'update:value': [value: number] }>();

const LABEL_TEXT = "NRPN Controller #";
const MAX_VALUE = rangeLimits('nrpn', 'nrpn').max;
/** The number the stored word holds (core range rule), '' for an empty or unreadable word. */
const shown = (word: number) => rangeNumber('nrpn', word)?.kind === 'nrpn' ? (rangeNumber('nrpn', word) as { number: number }).number : '';

function numChanged(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.value === '') return;
    const word = rangeWord('nrpn', { kind: 'nrpn', number: Number(input.value) || 0 }, { clamp: true });
    input.value = String(shown(word));
    emit('update:value', word);
}
</script>

<template>
    <div class="extras-container">
        <label>{{ LABEL_TEXT }}</label>
        <input type="number" aria-label="NRPN controller number"
            :value="shown(modelValue.keyOrValue)" @change="numChanged"
            data-help="NRPN number: the controller the source listens for, 0 to 9999 · type a number"
            :max="MAX_VALUE" :min="0" :disabled="isLocked" />
    </div>
</template>
