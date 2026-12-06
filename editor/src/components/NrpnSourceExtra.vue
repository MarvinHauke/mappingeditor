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
    <div class="extras-container" :class="{ 'container-locked': isLocked }">
        <label class="form-label" :class="{ 'label-locked': isLocked }">{{ LABEL_TEXT }}</label>
        <input type="number" class="form-control" aria-label="NRPN controller number"
            :value="shown(modelValue.keyOrValue)" @change="numChanged"
            data-help="NRPN number: the controller the source listens for, 0 to 9999 · type a number"
            :max="MAX_VALUE" :min="0" :disabled="isLocked" :class="{ 'input-locked': isLocked }" />
    </div>
</template>

<style scoped>
.extras-container {
    display: flex;
    flex-direction: row;
    justify-content: flex-start;
    align-items: center;
    height: 100%;
    width: 100%;
}

.extras-container input {
    padding: var(--form-padding-vertical) var(--form-padding-horizontal);
    height: 100%;
    width: 80px;
    background-color: var(--color-primary);
    border: none;
    color: black;
}

.extras-container label {
    display: flex;
    align-items: center;
    padding-left: var(--extras-label-padding-left);
    height: 100%;
    flex: 1;
    color: var(--color-text-primary);
    background-color: var(--color-primary);
    white-space: nowrap;
    font-size: 12px;
    margin: 0;
}
</style>