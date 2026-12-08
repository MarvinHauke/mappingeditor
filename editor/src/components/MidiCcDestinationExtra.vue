<script setup lang="ts">
/**
 * The MIDI CC destination extra (MCON, plan 0002 step 5): a controller 0-127 from the list, or with
 * NRPN ticked an NRPN number 0-9999, stored by the core's range rule (Appendix A: 128-10127). Reports the new
 * word; the row's labels come from the lookup.
 */
import { ref, watch } from 'vue';
import { DestinationExtra, rangeWord, rangeNumber, rangeLimits } from '@/core';
import type { FieldOption } from '../composables/fieldChoices';

/** NRPN numbers 0-9999 (stored from word 128 on; the core's MCON range rule, Decision 29). */
const MAX_NRPN = rangeLimits('mcon', 'nrpn').max;
/** The NRPN number a stored word holds, or null for a controller or an empty word. */
function nrpnOf(word: number): number | null {
    const n = rangeNumber('mcon', word);
    return n && n.kind === 'nrpn' ? n.number : null;
}

const props = defineProps<{
  modelValue: DestinationExtra
  midiCcExtras: FieldOption[]
  isLocked?: boolean
}>();
const emit = defineEmits<{ 'update:value': [value: number] }>();

const showNrpn = ref<boolean>(nrpnOf(props.modelValue.keyOrValue) !== null);
const nrpnValue = ref<number>(nrpnOf(props.modelValue.keyOrValue) ?? 0);

// Follow the row when it changes from outside (undo, paste)
watch(() => props.modelValue.keyOrValue, (v) => {
    const n = nrpnOf(v);
    if (n !== null) { showNrpn.value = true; nrpnValue.value = n; }
    else showNrpn.value = false;
});

function checkChanged(event: Event) {
    showNrpn.value = (event.target as HTMLInputElement).checked;
}

function numChanged() {
    const word = rangeWord('mcon', { kind: 'nrpn', number: Number(nrpnValue.value) || 0 }, { clamp: true });
    nrpnValue.value = nrpnOf(word) ?? 0;
    emit('update:value', word);
}

function selectChanged(event: Event) {
    emit('update:value', parseInt((event.target as HTMLSelectElement).value));
}
</script>

<template>
    <div class="extras-container">
        <div class="mcc-first" data-help="NRPN: sends an NRPN number instead of a controller · tick it">
            <label>NRPN:</label>
            <div>
                <input type="checkbox" :checked="showNrpn" @change="checkChanged" :disabled="isLocked" aria-label="NRPN" />
            </div>
        </div>
        <div class="mcc-second">
            <select v-if="!showNrpn" :value="modelValue.keyOrValue" @change="selectChanged"
                :disabled="isLocked">
                <option v-for="extra in props.midiCcExtras" :key="extra.key" :value="extra.key">
                    {{ extra.text }}</option>
            </select>
            <input v-else type="number" v-model.number="nrpnValue"
                @change="numChanged()" :max="MAX_NRPN" :min="0" data-help="NRPN number: the controller sent, 0 to 9999 · type a number" :disabled="isLocked" />
        </div>
    </div>
</template>

<style scoped>
.mcc-first { display: flex; align-items: center; padding-right: 8px; }
.mcc-second { display: flex; flex: 1; min-width: 0; height: 100%; }
</style>
