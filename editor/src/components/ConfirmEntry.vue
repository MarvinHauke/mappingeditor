<script setup lang="ts">
/**
 * A menu entry for what can't be undone: the first press turns it into the question, a second press
 * within a few seconds does it. Closing the menu forgets the first press.
 */
import { onBeforeUnmount, ref } from 'vue';

defineProps<{ label: string; question: string; disabled?: boolean }>();
const emit = defineEmits<{ confirmed: [] }>();

const ASKS_MS = 4000;
const asking = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

function press(event: MouseEvent): void {
  // The second click of a double click is no answer
  if (event.detail > 1) return;
  clearTimeout(timer);
  if (asking.value) {
    asking.value = false;
    emit('confirmed');
    return;
  }
  asking.value = true;
  timer = setTimeout(() => { asking.value = false; }, ASKS_MS);
}

/** A held Enter would press again and again. */
function held(event: KeyboardEvent): void {
  if (event.repeat) event.preventDefault();
}

onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <button type="button" :disabled="disabled" @click="press" @keydown.enter="held">{{ asking ? question : label }}</button>
</template>
