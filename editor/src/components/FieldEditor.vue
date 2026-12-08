<script setup lang="ts">
/**
 * What opens at a cell (plan 0004 steps 2-4): the field picker for base, function and a list extra,
 * the number box for a number extra, two boxes for I2C and a MIDI CC source, and for CALC/SKIP
 * operands the old two-list control in a popup (step 5 replaces it). The table writes what is set and
 * walks on; the two boxes write as they go and stay open.
 */
import { computed } from 'vue';
import type { FieldName, Row, Side, Version } from '@/core';
import FieldPicker from './FieldPicker.vue';
import NumberBox from './NumberBox.vue';
import PartBoxes from './PartBoxes.vue';
import FieldPopup from './FieldPopup.vue';
import PackedExtra from './PackedExtra.vue';
import { extraControlOf } from '../composables/fieldChoices';
import type { useRowEditing } from '../composables/useRowEditing';
import { showHelpError } from '../composables/useHelpLine';
import { tripletOf } from '../services/rowWords';

const props = defineProps<{
  row: Row;
  side: Side;
  field: FieldName;
  version: Version;
  isLocked: boolean;
  displayRowIndexAsHex: boolean;
  editing: ReturnType<typeof useRowEditing>;
  /** The cell's help text, for the popup. */
  help: string;
  alignRight: boolean;
}>();

const emit = defineEmits<{
  set: [value: number];
  clear: [];
  back: [];
  close: [refocus: boolean];
}>();

const triplet = computed(() => tripletOf(props.row[props.side]));
const kind = computed(() => (props.field === 'extra' ? extraControlOf(props.side, triplet.value) : 'list'));

function partWritten(word: number): void {
  if (props.isLocked) showHelpError('Slot is locked');
  else props.editing.setFieldValue(props.row.index, props.side, 'extra', word);
}

function packedChanged(value: number): void {
  if (props.side === 'source') props.editing.handleSourceExtraUpdate(props.row.index, value);
  else props.editing.handleDestExtraUpdate(props.row.index, value);
}
</script>

<template>
  <FieldPicker
    v-if="kind === 'list'"
    :key="field"
    :side="side"
    :field="field"
    :triplet="triplet"
    :version="version"
    :is-locked="isLocked"
    :align-right="alignRight"
    @set="(v) => emit('set', v)"
    @clear="emit('clear')"
    @back="emit('back')"
    @close="(refocus) => emit('close', refocus)"
  />
  <NumberBox
    v-else-if="kind === 'number'"
    :side="side"
    :triplet="triplet"
    :version="version"
    :is-locked="isLocked"
    :align-right="alignRight"
    @set="(v) => emit('set', v)"
    @clear="emit('clear')"
    @back="emit('back')"
    @close="(refocus) => emit('close', refocus)"
  />
  <PartBoxes
    v-else-if="kind === 'parts'"
    :side="side"
    :triplet="triplet"
    :version="version"
    :is-locked="isLocked"
    :align-right="alignRight"
    @write="partWritten"
    @clear="emit('clear')"
    @back="emit('back')"
    @close="(refocus) => emit('close', refocus)"
  />
  <FieldPopup v-else :help="help" wide :locked="isLocked" :align-right="alignRight" @close="(refocus) => emit('close', refocus)" @back="emit('back')">
    <PackedExtra
      :side="side"
      :triplet="triplet"
      :version="version"
      :display-row-index-as-hex="displayRowIndexAsHex"
      :is-locked="isLocked"
      @update:value="packedChanged"
    />
  </FieldPopup>
</template>
