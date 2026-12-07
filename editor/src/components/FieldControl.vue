<script setup lang="ts">
/**
 * The control that edits one field of a row, as the table's cells held it until plan 0004: a list,
 * or one of the extra components. Shown in the field's popup; steps 2-5 replace it.
 */
import { computed } from 'vue';
import {
  EMPTY_KEY,
  type Row, type SourceExtra, type DestinationExtra, type Variable, type Version,
} from '@/core';
import PackedExtra from './PackedExtra.vue';
import NrpnSourceExtra from './NrpnSourceExtra.vue';
import VariableSourceExtra from './VariableSourceExtra.vue';
import MidiCcDestinationExtra from './MidiCcDestinationExtra.vue';
import DualDestinationExtra from './DualDestinationExtra.vue';
import { baseOptions, functionOptions, extraOptions, controllerOptions, extraControlOf } from '../composables/fieldChoices';
import type { FieldStop } from '../composables/tableCursor';
import type { useRowEditing } from '../composables/useRowEditing';
import { tripletOf } from '../services/rowWords';
import { varIncomingValue } from '../services/rowValues';

const props = defineProps<{
  row: Row;
  stop: FieldStop;
  version: Version;
  variables: Variable[];
  isLocked: boolean;
  displayRowIndexAsHex: boolean;
  editing: ReturnType<typeof useRowEditing>;
}>();

const side = computed(() => props.stop.side);
const isSource = computed(() => side.value === 'source');
const triplet = computed(() => tripletOf(props.row[side.value]));

/** Which control edits the field; base and function are always a list. */
const kind = computed(() => (props.stop.field === 'extra' ? extraControlOf(side.value, triplet.value) : 'list'));

const options = computed(() => {
  const list = { base: baseOptions, function: functionOptions, extra: extraOptions }[props.stop.field];
  return list(side.value, triplet.value, props.version);
});

function listChanged(event: Event): void {
  const e = props.editing;
  const handlers = {
    base: [e.sourceTypeSelectionChanged, e.destinationTypeSelectionChanged],
    function: [e.sourceFunctionSelectionChanged, e.destinationFunctionSelectionChanged],
    extra: [e.sourceExtraSelectionChanged, e.destinationExtraSelectionChanged],
  }[props.stop.field];
  handlers[isSource.value ? 0 : 1](event, props.row.index);
}

function extraChanged(value: number): void {
  if (isSource.value) props.editing.handleSourceExtraUpdate(props.row.index, value);
  else props.editing.handleDestExtraUpdate(props.row.index, value);
}
</script>

<template>
  <select
    v-if="kind === 'list'"
    :value="triplet[stop.field]"
    :aria-label="side + ' ' + stop.field"
    class="form-select fc-select"
    :disabled="isLocked"
    :class="{ 'select-empty': triplet[stop.field] === EMPTY_KEY, 'select-locked': isLocked }"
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
