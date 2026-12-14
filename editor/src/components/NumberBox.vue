<script setup lang="ts">
/**
 * The number box of a number extra (plan 0004 step 3): NRPN source, VAR source, MIDI CC destination.
 * Decimal in, a ghost of the cell beside it. Like the field picker it only reports what was chosen;
 * Enter or Set writes, Esc or a press outside keeps the old value. Its keys are the picker's.
 */
import { computed, onMounted, ref, watch } from 'vue';
import { manualLink, numberBox, type Side, type Triplet, type Version } from '@/core';
import { createKeyMatcher } from '../composables/keyTable';
import { numberHelp, readTyped } from '../composables/numberEntry';
import { clearHelpNotice, showHelpError } from '../composables/useHelpLine';
import { usePressOutside } from '../composables/usePressOutside';
import { lockedText, readOnlyText } from '../composables/slotLock';
import { usePopupPlacement } from '../composables/usePopupPlacement';

const props = defineProps<{
  side: Side;
  triplet: Triplet;
  version: Version;
  isLocked: boolean;
  alignRight?: boolean;
}>();

const emit = defineEmits<{
  set: [value: number];
  clear: [];
  back: [];
  close: [refocus: boolean];
}>();

const box = ref<HTMLElement | null>(null);
const input = ref<HTMLInputElement | null>(null);

// null for the moment a changed row has no number extra any more and the box is not yet gone
const limits = computed(() => numberBox(props.side, props.triplet));
const manual = computed(() => manualLink(props.side, 'extra', props.triplet, props.version));
const current = computed(() => limits.value?.text ?? '');
const typed = ref(current.value);
/** Nothing typed yet, or the box emptied: Enter keeps the stored word. */
const untouched = computed(() => typed.value.trim() === '' || typed.value === current.value);
const result = computed(() => readTyped(props.side, props.triplet, props.version, typed.value));
const help = computed(() => numberHelp(props.side, props.triplet, result.value));

// A row changed under the open box (undo and redo close it first)
watch(current, (text) => { typed.value = text; });
watch(typed, clearHelpNotice);

function set(): void {
  if (untouched.value) emit('close', true);
  else if (result.value.word !== undefined) emit('set', result.value.word);
  else showHelpError(result.value.error ?? help.value);
}

function setSrc(): void {
  const src = readTyped(props.side, props.triplet, props.version, 'SRC').word;
  if (src !== undefined) emit('set', src);
}

const match = createKeyMatcher();

function onKey(event: KeyboardEvent): void {
  if (event.isComposing) return;
  const binding = match(event, false, 'picker');
  if (!binding || binding === 'pending') return;
  // A button keeps its own Enter
  if (binding.action === 'pickSet' && (event.target as HTMLElement).tagName === 'BUTTON') return;
  // With digits typed, Left and Shift+Backspace belong to the box
  if (!untouched.value && (event.key === 'ArrowLeft' || binding.action === 'pickClear')) return;
  switch (binding.action) {
    case 'pickSet': if (!event.repeat) set(); break;
    case 'pickClear': emit('clear'); break;
    case 'pickBack': emit('back'); break;
    case 'pickAbort': emit('close', true); break;
    default: return;
  }
  event.preventDefault();
  event.stopPropagation();
}

usePressOutside(box, () => emit('close', false));
// Full height: title, field and footer
const { above } = usePopupPlacement(box, 100);

onMounted(() => {
  input.value?.focus({ preventScroll: true });
  input.value?.select();
});
</script>

<template>
  <div
    ref="box"
    class="nbox-box"
    :class="{ 'nbox-right': alignRight, 'nbox-above': above, 'nbox-readonly': isLocked }"
    role="dialog"
    :aria-label="'Enter ' + side + ' extra'"
    :data-help="help"
    :data-manual="manual ?? undefined"
    @keydown="onKey"
    @click.stop
  >
    <div class="nbox-title">Enter {{ side }} extra</div>
    <div v-if="isLocked" class="nbox-locked">{{ readOnlyText() }}</div>
    <div class="nbox-field">
      <input
        ref="input"
        v-model="typed"
        class="nbox-input"
        type="text"
        inputmode="numeric"
        aria-label="Decimal number"
        :data-table-undo="typed === current || undefined"
        autocomplete="off"
        spellcheck="false"
      />
      <span class="nbox-ghost" :class="{ 'nbox-refused': result.error }">{{ result.error ? 'not accepted' : result.ghost }}</span>
      <span class="nbox-unit">dec</span>
    </div>
    <div class="nbox-foot">
      <button type="button" class="ui-btn ui-btn-slim" data-help="Set: writes the typed number (Enter)" @click="set">Set</button>
      <button v-if="limits?.takesSrc" type="button" class="ui-btn ui-btn-slim" data-help="SRC: takes the value from the variable or row instead of a number" @click="setSrc">SRC</button>
      <button type="button" class="ui-btn ui-btn-slim" data-help="Clear: empties the extra (Shift+Backspace)" @click="emit('clear')">Clear</button>
      <span class="nbox-keys">Enter → Set · Esc → Abort</span>
    </div>
  </div>
</template>

<style scoped>
.nbox-box {
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 20;
  width: max-content;
  max-width: var(--popup-max, none);
  min-width: min(40ch, var(--popup-max, 40ch));
  background: var(--surface);
  border: 1px solid var(--dim);
  box-shadow: 0 6px 20px var(--shadow);
  color: var(--fg);
  font-size: var(--text-small);
  line-height: 20px;
  text-align: left;
  white-space: nowrap;
  cursor: default;
  user-select: text;
  scroll-margin: var(--scroll-room);
}
.nbox-right { left: auto; right: 0; }
.nbox-above { top: auto; bottom: 100%; }

.nbox-title { padding: 2px 8px; color: var(--accent); }
.nbox-locked { padding: 2px 8px; color: var(--locked); }
.nbox-field {
  display: flex;
  align-items: center;
  gap: 1ch;
  padding: 2px 8px;
  background: var(--sunken);
  border-block: 1px solid var(--line);
}
.nbox-input { flex: 1; width: 8ch; background: transparent; color: var(--fg); border: 0; outline: none; font: inherit; }
.nbox-ghost, .nbox-unit, .nbox-keys { color: var(--dim); }
.nbox-refused { color: var(--danger); }
.nbox-foot { display: flex; align-items: center; gap: 6px; padding: 4px 8px; }
.nbox-keys { margin-left: auto; padding-left: 1ch; font-size: var(--text-small); }
/* A locked slot greys what could change it, as the popup does */
.nbox-readonly :is(.nbox-field, .nbox-foot) { opacity: 0.45; }
</style>
