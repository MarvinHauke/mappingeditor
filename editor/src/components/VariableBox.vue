<script setup lang="ts">
/**
 * The number box of a variable's start value (the table's number box, for A to P): decimal in, the
 * hex ghost beside it, ↑↓ step by 1 (Shift 16). It only reports: Enter or Set gives the value, Esc or a
 * press outside keeps the old one.
 */
import { computed, onMounted, ref, watch } from 'vue';
import { OUT_OF_RANGE_HELP, isOutOfRange, readVariableTyped, stepVariable, variableBoxHelp } from '../composables/variableEntry';
import { clearHelpNotice, showHelpError } from '../composables/useHelpLine';
import { usePressOutside } from '../composables/usePressOutside';

const props = defineProps<{
  letter: string;
  /** The start value now stored (may be above 4095, read from a file). */
  value: number;
  /** Where the box opens: the clicked value's box. */
  anchor: { left: number; right: number; top: number; bottom: number };
}>();

const emit = defineEmits<{ set: [value: number]; close: [refocus: boolean] }>();

const box = ref<HTMLElement | null>(null);
const input = ref<HTMLInputElement | null>(null);
const typed = ref(String(props.value));
const outOfRange = isOutOfRange(props.value);
const result = computed(() => readVariableTyped(typed.value));
const unchanged = computed(() => typed.value.trim() === '' || typed.value.trim() === String(props.value));
const help = computed(() => (outOfRange && unchanged.value ? OUT_OF_RANGE_HELP : variableBoxHelp(result.value)));
watch(typed, clearHelpNotice);

// Opens below the value, or above it when the window ends there; chosen once so it does not jump
const BOX_HEIGHT = 90;
const style = computed(() => {
  const above = props.anchor.bottom + BOX_HEIGHT > window.innerHeight;
  return {
    right: `${Math.max(0, window.innerWidth - props.anchor.right)}px`,
    ...(above ? { bottom: `${window.innerHeight - props.anchor.top}px` } : { top: `${props.anchor.bottom}px` }),
  };
});

function set(): void {
  if (unchanged.value) emit('close', true);
  else if (result.value.value !== undefined) emit('set', result.value.value);
  else showHelpError(result.value.error ?? help.value);
}

function onKey(event: KeyboardEvent): void {
  if (event.isComposing) return;
  const target = event.target as HTMLElement;
  if (event.key === 'Enter') {
    if (target.tagName === 'BUTTON') return; // a button keeps its own Enter
    if (!event.repeat) set();
  } else if (event.key === 'Escape') {
    emit('close', true);
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    const current = result.value.value ?? props.value;
    typed.value = String(stepVariable(current, event.key === 'ArrowUp' ? 1 : -1, event.shiftKey));
  } else {
    return;
  }
  event.preventDefault();
  event.stopPropagation();
}

usePressOutside(box, () => emit('close', false));

onMounted(() => {
  input.value?.focus({ preventScroll: true });
  input.value?.select();
});
</script>

<template>
  <div ref="box" class="vbox-box" :style="style" role="dialog" :aria-label="'Start value of variable ' + letter" :data-help="help" @keydown="onKey" @click.stop>
    <div class="vbox-title">Variable {{ letter }} start value</div>
    <div class="vbox-field">
      <input
        ref="input" v-model="typed" class="vbox-input" :class="{ 'vbox-unknown': outOfRange && unchanged }" type="text" inputmode="numeric"
        aria-label="Decimal number" autocomplete="off" spellcheck="false"
      />
      <span class="vbox-ghost" :class="{ 'vbox-refused': result.error }">{{ result.error ? 'not accepted' : result.ghost }}</span>
      <span class="vbox-unit">dec</span>
    </div>
    <div class="vbox-foot">
      <button type="button" class="ui-btn ui-btn-slim" data-help="Set: stores the typed number (Enter)" @click="set">Set</button>
      <span class="vbox-keys">Enter → Set · Esc → Abort</span>
    </div>
  </div>
</template>

<style scoped>
.vbox-box {
  position: fixed;
  z-index: 30;
  width: max-content;
  min-width: 30ch;
  background: var(--surface);
  border: 1px solid var(--dim);
  box-shadow: 0 6px 20px var(--shadow);
  color: var(--fg);
  font-size: var(--text-small);
  line-height: 20px;
  text-align: left;
  white-space: nowrap;
}
.vbox-title { padding: 2px 8px; color: var(--accent); }
.vbox-field { display: flex; align-items: center; gap: 1ch; padding: 2px 8px; background: var(--sunken); border-block: 1px solid var(--line); }
.vbox-input { flex: 1; width: 8ch; background: transparent; color: var(--fg); border: 0; outline: none; font: inherit; }
.vbox-unknown { color: var(--unknown); }
.vbox-ghost, .vbox-unit, .vbox-keys { color: var(--dim); }
.vbox-refused { color: var(--danger); }
.vbox-foot { display: flex; align-items: center; gap: 8px; padding: 2px 8px; }
.vbox-keys { margin-left: auto; font-size: var(--text-tiny); }
</style>
