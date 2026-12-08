<script setup lang="ts">
/**
 * What opens at a cell (plan 0004 steps 2 and 3): the field picker for base, function and a list
 * extra, the number box for a number extra, and for a packed extra the old two-part control in a
 * popup (steps 4 and 5 replace it). The table writes what is reported and walks on.
 */
import { computed } from 'vue';
import type { FieldName, Row, Side, Version } from '@/core';
import FieldPicker from './FieldPicker.vue';
import NumberBox from './NumberBox.vue';
import FieldPopup from './FieldPopup.vue';
import PackedExtra from './PackedExtra.vue';
import { extraControlOf } from '../composables/fieldChoices';
import type { useRowEditing } from '../composables/useRowEditing';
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
