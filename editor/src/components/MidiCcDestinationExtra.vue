<script setup lang="ts">
/**
 * The MIDI CC destination extra (MCON, plan 0002 step 5): a controller 0-127 from the list, or with
 * NRPN ticked an NRPN number 0-9999, stored as 128 + number (Appendix A: 128-10127). Reports the new
 * word; the row's labels come from the lookup.
 */
import { ref, watch } from 'vue';
import { EMPTY_KEY, DestinationExtra } from '@/core';
import type { FieldOption } from '../composables/fieldChoices';

/** NRPN numbers start at word 128 (Appendix A, MCON extra). */
const NRPN_OFFSET = 128;
const MAX_NRPN = 9999;

const props = defineProps<{
  modelValue: DestinationExtra
  midiCcExtras: FieldOption[]
  isLocked?: boolean
}>();
const emit = defineEmits<{ 'update:value': [value: number] }>();

const isNrpnWord = (v: number) => v !== EMPTY_KEY && v >= NRPN_OFFSET;
const showNrpn = ref<boolean>(isNrpnWord(props.modelValue.keyOrValue));
const nrpnValue = ref<number>(isNrpnWord(props.modelValue.keyOrValue) ? props.modelValue.keyOrValue - NRPN_OFFSET : 0);

// Follow the row when it changes from outside (undo, paste)
watch(() => props.modelValue.keyOrValue, (v) => {
    if (isNrpnWord(v)) { showNrpn.value = true; nrpnValue.value = v - NRPN_OFFSET; }
    else if (v !== EMPTY_KEY) showNrpn.value = false;
});

function checkChanged(event: Event) {
    showNrpn.value = (event.target as HTMLInputElement).checked;
}

function numChanged() {
    const n = Math.max(0, Math.min(MAX_NRPN, Math.round(Number(nrpnValue.value) || 0)));
    nrpnValue.value = n;
    emit('update:value', n + NRPN_OFFSET);
}

function selectChanged(event: Event) {
    emit('update:value', parseInt((event.target as HTMLSelectElement).value));
}
</script>

<template>
    <div class="extras-container" :class="{ 'container-locked': isLocked }">
        <div class="first" :class="{ 'input-disabled': !showNrpn, 'section-locked': isLocked }" :title="modelValue.abbr">
            <label>NRPN:</label>
            <div>
                <input type="checkbox" class="form-check-input" :checked="showNrpn" @change="checkChanged" :disabled="isLocked" aria-label="NRPN" />
            </div>
        </div>
        <div class="second" :class="{ 'section-locked': isLocked }">
            <select v-if="!showNrpn" :value="modelValue.keyOrValue" :title="modelValue.description" class="form-select border-dark pt-1" @change="selectChanged"
                :class="{ 'select-empty': modelValue.keyOrValue === EMPTY_KEY, 'select-locked': isLocked }"
                :disabled="isLocked">
                <option v-for="extra in props.midiCcExtras" :key="extra.key" :value="extra.key" :title="extra.title">
                    {{ extra.text }}</option>
            </select>
            <input v-else type="number" class="form-control" v-model.number="nrpnValue"
                @change="numChanged()" :max="MAX_NRPN" :min="0" :title="modelValue.description" :disabled="isLocked" :class="{ 'input-locked': isLocked }" />
        </div>
    </div>
</template>

<style scoped>
/* Note: Base .extras-container, .input-disabled, .select-empty are in global form-elements.css */

.first {
    display: flex;
    flex-direction: row;
    justify-content: left;
    align-items: center;
    height: 100%;
    width: 30%;
    background-color: var(--color-primary);
}

.first>div {
    display: flex;
    width: var(--extras-checkbox-size);
    height: var(--extras-checkbox-size);
    padding-right: var(--extras-checkbox-padding-right);
}

.first>label {
    padding-left: var(--extras-label-padding-left);
    height: 100%;
    width: 6em;
    color: var(--color-text-primary);
}

.second {
    display: flex;
    flex-direction: row;
    justify-content: right;
    align-items: center;
    height: 100%;
    width: 70%;
    background-color: var(--color-primary);
}

.second>input {
    background-color: var(--color-primary);
    color: black;
}

.second>select {
  background-color: var(--color-primary);
  color: var(--color-text-primary);
}
</style>