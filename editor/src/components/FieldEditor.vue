<script setup lang="ts">
/**
 * What opens at a cell (plan 0004 steps 2-5): the field picker for base, function and a list extra,
 * the number box for a number extra, two boxes for I2C and a MIDI CC source, and the operand editor
 * for CALC and SKIP. The table writes what is set and walks on; the editors of two values write as
 * they go and stay open.
 */
import { computed } from 'vue';
import type { FieldName, Row, Side, Version } from '@/core';
import FieldPicker from './FieldPicker.vue';
import NumberBox from './NumberBox.vue';
import PartBoxes from './PartBoxes.vue';
import OperandEditor from './OperandEditor.vue';
import { extraControlOf } from '../composables/fieldChoices';
import type { useRowEditing } from '../composables/useRowEditing';
import { showHelpError } from '../composables/useHelpLine';
import { tripletOf } from '../services/rowWords';
import { lockedText } from '../composables/slotLock';

const props = defineProps<{
  row: Row;
  side: Side;
  field: FieldName;
  version: Version;
  isLocked: boolean;
  editing: ReturnType<typeof useRowEditing>;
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
  if (props.isLocked) showHelpError(lockedText.value);
  else props.editing.setFieldValue(props.row.index, props.side, 'extra', word);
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
    :document="editing.currentDocument()"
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
  <OperandEditor
    v-else
    :side="side"
    :triplet="triplet"
    :version="version"
    :row="row.index"
    :document="editing.currentDocument()"
    :is-locked="isLocked"
    :align-right="alignRight"
    @write="partWritten"
    @clear="emit('clear')"
    @close="(refocus) => emit('close', refocus)"
  />
</template>
