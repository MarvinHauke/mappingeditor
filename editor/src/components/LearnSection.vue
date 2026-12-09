<script setup lang="ts">
/**
 * The MIDI learn controls in the Selection panel (plan 0005 step 6): one line per half of the shown
 * row that is on LRN, and a line for a learn listening on another row.
 */
import { computed, ref } from 'vue';
import type { Side } from '@/core';
import { listeningText } from '../composables/learnView';
import type { MidiLearn } from '../composables/useMidiLearn';
import { MIDI_INTERFACES } from '../constants/midi';
import { rowNumber } from '../services/rowWords';

const props = defineProps<{
  learn: MidiLearn;
  /** The shown row and its halves on LRN; no row while the panel shows a mark. */
  row: number | null;
  sides: Side[];
  isLocked: boolean;
  /** Row numbers follow the setting. */
  displayRowIndexAsHex: boolean;
}>();

const NAMES: Record<Side, string> = { source: 'Source', destination: 'Destination' };

const listensHere = (side: Side): boolean => props.learn.listening?.row === props.row && props.learn.listening?.side === side;
const status = computed(() => {
  void props.displayRowIndexAsHex;
  const at = props.learn.listening;
  return at ? listeningText(rowNumber(at.row), at.left) : '';
});
const elsewhere = computed(() => {
  const at = props.learn.listening;
  return at !== null && !(at.row === props.row && props.sides.includes(at.side));
});

const root = ref<HTMLElement | null>(null);
defineExpose({
  focus: (side: Side): void => root.value?.querySelector<HTMLElement>(`button[data-side="${side}"]`)?.focus({ preventScroll: true }),
});
</script>

<template>
  <!-- data-table-keys: the arrows keep walking the table from these buttons -->
  <div ref="root" class="ln-learn" data-table-keys>
    <div v-for="side in sides" :key="side" class="ln-line">
      <span class="ln-name">{{ NAMES[side] }} learn</span>
      <select
        v-model="learn.midiInterface" class="ln-select" :disabled="isLocked" aria-label="MIDI interface"
        data-help="MIDI interface: where the learn listens (the channel it writes follows it)"
      >
        <option v-for="i in MIDI_INTERFACES" :key="i.value" :value="i.value">{{ i.label }}</option>
      </select>
      <button
        type="button" class="ln-button" :data-side="side" :disabled="isLocked"
        :data-help="listensHere(side) ? 'Cancel: stops listening' : NAMES[side] + ' MIDI learn: click, then send the message within 10 seconds'"
        @click="listensHere(side) ? learn.stop() : row !== null && learn.start(row, side)"
      >{{ listensHere(side) ? 'Cancel' : 'Start Learning' }}</button>
      <span v-if="listensHere(side)" class="ln-status">{{ status }}</span>
    </div>
    <div v-if="elsewhere" class="ln-line">
      <span class="ln-status">{{ status }}</span>
      <button type="button" class="ln-button" data-help="Cancel: stops listening" @click="learn.stop()">Cancel</button>
    </div>
    <div v-if="learn.error" class="ln-error">{{ learn.error }}</div>
  </div>
</template>

<style scoped>
.ln-learn { display: flex; flex-direction: column; gap: 4px; }
.ln-line { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.ln-name { color: var(--dim); }
.ln-select, .ln-button { height: 22px; padding: 0 6px; background: var(--sunken); color: var(--fg); border: 1px solid var(--line) !important; font: inherit; line-height: 1; }
.ln-button { cursor: pointer; }
.ln-button:hover:not(:disabled) { background: var(--line); }
.ln-button:disabled, .ln-select:disabled { opacity: 0.5; cursor: not-allowed; }
.ln-status { color: var(--accent); }
.ln-error { color: var(--danger); }
</style>
