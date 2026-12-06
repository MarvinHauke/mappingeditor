<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { EMPTY_KEY, SourceExtra, rangeWord, rangeNumber, rangeLimits } from '@/core';
import type { ShownValue } from '../services/rowValues';

const props = defineProps<{
  modelValue: SourceExtra;
  isLocked?: boolean;
  /** On SRC: the referenced variable's value, or unknown for a row (services/rowValues). */
  incomingValue?: ShownValue;
}>();

const MAX_VALUE = rangeLimits('var', 'value').max;
/** Reports the new extra word (0 = SRC, 1-4096 = value 0-4095); the row's labels come from the lookup. */
const emit = defineEmits<{ 'update:value': [value: number] }>();
/** The row's extra, read-only here (the template and the code below read model.value). */
const model = { get value() { return props.modelValue; } };
const varInput = ref<HTMLInputElement>();
const varCheck = ref<HTMLInputElement>();
const disableNum = ref<boolean>(false);
const varValue = ref<number>(EMPTY_KEY);

/** The incoming number for the bar: 0 while unknown or unset. */
const incomingNumber = computed(() => props.incomingValue?.kind === 'value' ? props.incomingValue.value : 0);

function toPercent(value: number): number {
  if (value === EMPTY_KEY) return 0;
  return Math.round((value / MAX_VALUE) * 100);
}

function checkChanged() {
    if (varCheck.value?.checked) {
        disableNum.value = true;
        emit('update:value', rangeWord('var', { kind: 'pass' }));
        varValue.value = EMPTY_KEY;
        return
    }

    // Switch to fader/write mode with default value 0
    varValue.value = 0;
    disableNum.value = false;
    emit('update:value', rangeWord('var', { kind: 'value', number: 0 }));
}

function numChanged() {
    // Ensure we have a valid number
    const numValue = Number(varValue.value);
    if (isNaN(numValue)) return;

    // The stored word by the core's VAR range rule, clamped into 0-4095
    const word = rangeWord('var', { kind: 'value', number: numValue }, { clamp: true });
    const n = rangeNumber('var', word);
    const clampedValue = n && n.kind === 'value' ? n.number : 0;
    varValue.value = clampedValue;

    // Strip leading zeros from display (e.g. "05" → "5")
    nextTick(() => {
        if (varInput.value && varInput.value.value !== String(clampedValue)) {
            varInput.value.value = String(clampedValue);
        }
    });

    emit('update:value', word);
}

function selectAllOnFocus(event: FocusEvent) {
    (event.target as HTMLInputElement).select();
}

function onKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
        (event.target as HTMLInputElement).blur();
    }
}

/**
 * Shows a stored word (core VAR range rule): SRC (pass) ticks "From Row/Var"; a value sets the
 * fader; an empty or unreadable word shows the fader at 0 without writing (a loaded row stays as
 * read, plan 0002 story 30).
 */
function showWord(word: number) {
    const n = rangeNumber('var', word);
    const pass = n?.kind === 'pass';
    disableNum.value = pass;
    varValue.value = pass ? EMPTY_KEY : n?.kind === 'value' ? n.number : 0;
    if (varCheck.value) varCheck.value.checked = pass;
}

onMounted(() => showWord(model.value.keyOrValue));

// Sync local state when model changes externally (e.g. undo/redo)
watch(() => model.value?.keyOrValue, (newKey) => {
  if (newKey !== undefined) showWord(newKey);
});

</script>

<template>
    <div class="extras-container" :class="{ 'container-locked': isLocked }">
        <div class="first" :class="{ 'input-disabled': !disableNum, 'section-locked': isLocked }" data-help="From Row/Var: takes the value from a variable or a row instead of a start value · tick it">
            <label for="varCheck">From Row/Var:</label>
            <div>
                <input type="checkbox" class="form-check-input" id="varCheck" ref="varCheck" @change="checkChanged" :disabled="isLocked" />
            </div>
        </div>
        <div class="second" :class="{ 'input-disabled': disableNum, 'section-locked': isLocked }">
            <!-- Editable fader mode -->
            <div v-if="!disableNum" class="fader-container" data-help="Start value: what the variable holds when the mapping starts, 0 to 4095 · drag, or type a number">
                <div class="fader-fill" :style="{ width: toPercent(varValue) + '%' }">
                    <div class="fader-handle"></div>
                </div>

                <!-- Invisible range slider for mouse interaction -->
                <input
                    type="range"
                    class="fader-slider"
                    min="0"
                    :max="MAX_VALUE"
                    v-model.number="varValue"
                    @input="numChanged"
                    :disabled="isLocked"
                />

                <!-- Number input for value display and keyboard entry -->
                <input
                    type="number"
                    class="fader-input"
                    min="0"
                    :max="MAX_VALUE"
                    v-model.number="varValue"
                    @input="numChanged"
                    @focus="selectAllOnFocus"
                    @keydown="onKeydown"
                    :disabled="isLocked"
                    ref="varInput"
                />
            </div>

            <!-- Read-only fader mode -->
            <div v-else class="fader-container">
                <div class="fader-fill" :style="{ width: toPercent(incomingNumber) + '%' }">
                    <div class="fader-handle"></div>
                </div>
                <div class="fader-display" :data-help="incomingValue?.kind === 'unknown' ? incomingValue.title : 'Incoming value: what the chosen variable or row holds now'">
                    {{ incomingValue?.kind === 'unknown' ? incomingValue.label : incomingNumber }}</div>
            </div>
        </div>
    </div>
</template>

<style scoped>
/* Note: Base .extras-container, .input-disabled are in global form-elements.css */

.first {
    display: flex;
    flex-direction: row;
    justify-content: left;
    align-items: center;
    height: 100%;
    width: 50%;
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
    width: 15em;
    color: var(--color-text-primary);
}

.second {
    display: flex;
    flex-direction: row;
    justify-content: stretch;
    align-items: stretch;
    height: 100%;
    width: 50%;
    background-color: var(--color-primary);
    padding: 0;
}

/* Fader container with technical hardware styling */
.fader-container {
    position: relative;
    width: 100%;
    height: 100%;
    background: repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.3) 0px, transparent 1px, transparent 4px), #1a1a1a;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    border-left: 1px solid #0a0a0a;
    border-right: 1px solid #2a2a2a;
    box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.8);
}

/* Gradient fill showing current value */
.fader-fill {
    position: absolute;
    left: 0;
    top: 0;
    height: 100%;
    background: linear-gradient(180deg, rgba(52, 204, 153, 0.5) 0%, rgba(52, 204, 153, 0.4) 50%, rgba(52, 204, 153, 0.5) 100%);
    transition: width 0.1s ease;
    z-index: 0;
    pointer-events: none;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1), inset 0 -1px 0 rgba(0, 0, 0, 0.3);
}

/* Position indicator handle */
.fader-handle {
    position: absolute;
    right: -1px;
    top: 0;
    width: 2px;
    height: 100%;
    background: linear-gradient(180deg, #aaa 0%, #888 50%, #666 100%);
    box-shadow: 1px 0 0 rgba(255, 255, 255, 0.3), -1px 0 2px rgba(0, 0, 0, 0.5);
    pointer-events: none;
}

/* Invisible range slider for mouse interaction */
.fader-slider {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    cursor: ew-resize;
    z-index: 1;
    margin: 0;
}

.fader-slider:disabled {
    cursor: not-allowed;
}

/* Number input field */
.fader-input {
    position: relative;
    z-index: 2;
    width: 70px;
    height: 70%;
    background: transparent;
    border: none;
    color: #34cc99;
    text-align: center;
    font-size: 14px;
    font-weight: 700;
    font-family: 'Courier New', Courier, monospace;
    outline: none;
    padding: 4px 6px;
    -moz-appearance: textfield;
    text-shadow: 0 0 4px rgba(52, 204, 153, 0.5);
}

.fader-input:focus {
    color: #F1F700;
    text-shadow: 0 0 6px rgba(241, 247, 0, 0.6);
}

.fader-input:disabled {
    opacity: 0.4;
    cursor: not-allowed;
}

/* Remove number input spinners */
.fader-input::-webkit-outer-spin-button,
.fader-input::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
}

/* Display value in read-only mode */
.fader-display {
    position: relative;
    z-index: 2;
    color: #34cc99;
    font-size: 14px;
    font-weight: 700;
    font-family: 'Courier New', Courier, monospace;
    text-shadow: 0 0 4px rgba(52, 204, 153, 0.5);
}
</style>