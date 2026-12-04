<script setup lang="ts">
import { computed } from 'vue';
import { DestinationExtra } from '@/core';
import { EMPTY_KEY, EMPTY_ABBR, EMPTY_DESCRIPTION } from '@/core';
import type { FieldOption } from '../composables/fieldChoices';

const props = defineProps<{
  modelValue: DestinationExtra,
  dualExtras: FieldOption[],
  isLocked?: boolean
}>();

const emit = defineEmits<{
  'update:modelValue': [value: DestinationExtra]
}>();

const keyOrValue = computed({
  get() {
    return props.modelValue.keyOrValue;
  },
  set(newValue: number) {
    const selectedExtra = props.dualExtras?.find(x => x.key === newValue);
    if (selectedExtra) {
      emit('update:modelValue', new DestinationExtra(newValue, selectedExtra.abbr, selectedExtra.description));
    } else {
      emit('update:modelValue', new DestinationExtra(EMPTY_KEY, EMPTY_ABBR, EMPTY_DESCRIPTION));
    }
  }
});

</script>

<template>
  <select v-model.number="keyOrValue" :title="props.modelValue.description" class="form-select border-dark pt-1"
    :class="{ 'select-empty': props.modelValue.keyOrValue === EMPTY_KEY, 'select-locked': isLocked }"
    :disabled="isLocked">
    <option v-for="extra in props.dualExtras" :key="extra.key" :value="extra.key" :title="extra.title">
      {{ extra.text }}
    </option>
  </select>
</template>

<style scoped>
.select-empty {
  background-color: grey !important;
  color: black;
}
</style>