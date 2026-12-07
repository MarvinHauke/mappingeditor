<script setup lang="ts">
/**
 * The control that edits a row's extra, as the table's cells held it until plan 0004: a list, or one
 * of the extra components. Shown in the field's popup; steps 3-5 replace it (base and function have
 * the field picker).
 */
import { computed } from 'vue';
import {
  EMPTY_KEY,
  type Row, type Side, type SourceExtra, type DestinationExtra, type Variable, type Version,
} from '@/core';
import PackedExtra from './PackedExtra.vue';
import NrpnSourceExtra from './NrpnSourceExtra.vue';
import VariableSourceExtra from './VariableSourceExtra.vue';
import MidiCcDestinationExtra from './MidiCcDestinationExtra.vue';
import DualDestinationExtra from './DualDestinationExtra.vue';
import { extraOptions, controllerOptions, extraControlOf } from '../composables/fieldChoices';
import type { useRowEditing } from '../composables/useRowEditing';
import { tripletOf } from '../services/rowWords';
import { varIncomingValue } from '../services/rowValues';

const props = defineProps<{
  row: Row;
  side: Side;
  version: Version;
  variables: Variable[];
  isLocked: boolean;
  displayRowIndexAsHex: boolean;
  editing: ReturnType<typeof useRowEditing>;
}>();

const isSource = computed(() => props.side === 'source');
const triplet = computed(() => tripletOf(props.row[props.side]));

/** Which control edits the extra. */
const kind = computed(() => extraControlOf(props.side, triplet.value));

const options = computed(() => extraOptions(props.side, triplet.value, props.version));

function listChanged(event: Event): void {
  const e = props.editing;
  (isSource.value ? e.sourceExtraSelectionChanged : e.destinationExtraSelectionChanged)(event, props.row.index);
}

function extraChanged(value: number): void {
  if (isSource.value) props.editing.handleSourceExtraUpdate(props.row.index, value);
  else props.editing.handleDestExtraUpdate(props.row.index, value);
}
</script>

<template>
  <select
    v-if="kind === 'list'"
    :value="triplet.extra"
    :aria-label="side + ' extra'"
    class="form-select fc-select"
    :disabled="isLocked"
    :class="{ 'select-empty': triplet.extra === EMPTY_KEY, 'select-locked': isLocked }"
    @change="listChanged"
  >
    <option v-for="o in options" :key="o.key" :value="o.key">{{ o.text }}</option>
  </select>

  <PackedExtra
    v-else-if="kind === 'packed'"
    :side="side"
    :triplet="triplet"
    :version="version"
    :display-row-index-as-hex="displayRowIndexAsHex"
    :is-locked="isLocked"
    @update:value="extraChanged"
  />
  <NrpnSourceExtra
    v-else-if="kind === 'nrpn'"
    :model-value="row.source.extra as SourceExtra"
    :is-locked="isLocked"
    @update:value="extraChanged"
  />
  <VariableSourceExtra
    v-else-if="kind === 'var'"
    :model-value="row.source.extra as SourceExtra"
    :is-locked="isLocked"
    :incoming-value="varIncomingValue(row.source, variables)"
    @update:value="extraChanged"
  />
  <MidiCcDestinationExtra
    v-else-if="kind === 'mcon'"
    :model-value="row.destination.extra as DestinationExtra"
    :midi-cc-extras="controllerOptions(triplet, version)"
    :is-locked="isLocked"
    @update:value="extraChanged"
  />
  <DualDestinationExtra
    v-else-if="kind === 'dual'"
    :model-value="row.destination.extra as DestinationExtra"
    :dual-extras="extraOptions('destination', triplet, version)"
    :is-locked="isLocked"
    @update:model-value="(v) => extraChanged((v as DestinationExtra).keyOrValue)"
  />
</template>

<style scoped>
.fc-select {
  background-color: var(--color-primary);
  color: var(--color-text-primary);
  height: var(--form-height);
}
</style>
