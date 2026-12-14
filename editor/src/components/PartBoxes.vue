<script setup lang="ts">
/**
 * The two values of an I2C or MIDI CC source extra side by side (plan 0004 step 4; Decisions 25, 26,
 * 38): decimal boxes as the number box has them, and a MIDI CC source's level / event switch. A typed
 * value is written on Enter, Set or when the other box is entered; the editor stays open until Esc,
 * a press outside, or Enter in its last box.
 */
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue';
import { manualLink, partBoxes, type PartBox, type Side, type Triplet, type Version } from '@/core';
import { createKeyMatcher } from '../composables/keyTable';
import { partHelp, readPart, switchedCcMode } from '../composables/numberEntry';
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
  /** A new extra word; the editor stays open. */
  write: [word: number];
  clear: [];
  back: [];
  close: [refocus: boolean];
}>();

const root = ref<HTMLElement | null>(null);
const boxes = computed(() => partBoxes(props.side, props.triplet, props.version) ?? []);
const manual = computed(() => manualLink(props.side, 'extra', props.triplet, props.version));
const isCc = computed(() => boxes.value[0]?.name === 'controller');
const isEvent = computed(() => boxes.value.length > 1 && isCc.value);
const title = computed(() => (isCc.value ? 'MIDI CC: controller' + (isEvent.value ? ' and value' : '') : 'I2C: address and port'));

/** What stands in each box, by part. */
const typed = reactive<Record<number, string>>({});
// A box follows its value when that changes, unless something else is typed in it
watch(boxes, (now, before) => {
  for (const box of now) {
    const old = before?.find((b) => b.part === box.part)?.text;
    if (old === box.text) continue;
    const mine = typed[box.part];
    if (old === undefined || !mine?.trim() || mine === old) typed[box.part] = box.text;
  }
}, { immediate: true });

const untouched = (box: PartBox): boolean => !typed[box.part]?.trim() || typed[box.part] === box.text;
const read = (box: PartBox) => readPart(props.side, props.triplet, props.version, box, typed[box.part] ?? '');

const active = ref(0);
const activeBox = computed(() => boxes.value[Math.min(active.value, boxes.value.length - 1)]);
const help = computed(() => (activeBox.value ? partHelp(activeBox.value, read(activeBox.value)) : ''));

const inputs = (): HTMLInputElement[] => Array.from(root.value?.querySelectorAll('input') ?? []);

function focusBox(index: number): void {
  const input = inputs()[index];
  input?.focus({ preventScroll: true });
  input?.select();
}

/** Writes what was typed into a box; false when it is refused. */
function commit(box: PartBox): boolean {
  if (untouched(box)) return true;
  const result = read(box);
  if (result.word === undefined) {
    showHelpError(result.error ?? help.value);
    return false;
  }
  emit('write', result.word);
  return true;
}

function entered(index: number): void {
  active.value = index;
  boxes.value.filter((_, i) => i !== index).forEach(commit);
}

/** Set: every typed value, then done. */
async function set(): Promise<void> {
  for (const index of boxes.value.keys()) {
    const box = boxes.value[index];
    if (box && !commit(box)) return;
    // The next value is written into the word this one made
    await nextTick();
  }
  emit('close', true);
}

function enter(): void {
  const box = activeBox.value;
  if (!box || !commit(box)) return;
  if (active.value < boxes.value.length - 1) void nextTick(() => focusBox(active.value + 1));
  else emit('close', true);
}

async function switchMode(): Promise<void> {
  const word = switchedCcMode(props.side, props.triplet, props.version);
  if (word === null) return;
  emit('write', word);
  await nextTick();
  focusBox(0);
}

const match = createKeyMatcher();

function onKey(event: KeyboardEvent): void {
  if (event.isComposing) return;
  const two = boxes.value.length > 1;
  // Tab and Shift+Tab switch between the two values (Decision 28)
  if (event.key === 'Tab' && (two || !event.shiftKey)) {
    event.preventDefault();
    if (two) focusBox(active.value === 0 ? 1 : 0);
    return;
  }
  const binding = match(event, false, 'picker');
  if (!binding || binding === 'pending') return;
  const onButton = (event.target as HTMLElement).tagName === 'BUTTON';
  const box = activeBox.value;
  // With digits typed, Left and Shift+Backspace belong to the box; Left in two boxes moves the caret
  if (box && !untouched(box) && (event.key === 'ArrowLeft' || binding.action === 'pickClear')) return;
  if (event.key === 'ArrowLeft' && two) return;
  switch (binding.action) {
    case 'pickSet':
      if (onButton) return;
      if (!event.repeat) enter();
      break;
    case 'pickMode': if (!event.repeat) void switchMode(); break;
    case 'pickClear': emit('clear'); break;
    case 'pickBack': emit('back'); break;
    case 'pickAbort': emit('close', true); break;
    default: return;
  }
  event.preventDefault();
  event.stopPropagation();
}

watch(() => Object.values(typed).join(), clearHelpNotice);

usePressOutside(root, () => emit('close', false));
// Full height: title, mode buttons, boxes and footer
const { above } = usePopupPlacement(root, 170);

onMounted(() => {
  focusBox(0);
});
</script>

<template>
  <div
    ref="root"
    class="pbox-box"
    :class="{ 'pbox-right': alignRight, 'pbox-above': above, 'pbox-readonly': isLocked }"
    role="dialog"
    :aria-label="title"
    :data-help="help"
    :data-manual="manual ?? undefined"
    @keydown="onKey"
    @click.stop
  >
    <div class="pbox-title">{{ title }}</div>
    <div v-if="isLocked" class="pbox-locked">{{ readOnlyText() }}</div>
    <div v-if="isCc" class="pbox-modes">
      <button
        v-for="mode in [false, true]"
        :key="String(mode)"
        type="button"
        class="ui-btn ui-btn-slim"
        :class="{ 'pbox-on': mode === isEvent }"
        :aria-pressed="mode === isEvent"
        :data-help="(mode ? 'Event: acts on one value of the controller' : 'Level: follows the controller value') + ' · Ctrl/⌘+Shift+Up/Down switches'"
        @click="mode !== isEvent && switchMode()"
      >{{ mode ? 'Event' : 'Level' }}</button>
    </div>
    <div class="pbox-fields">
      <label v-for="(box, i) in boxes" :key="box.part" class="pbox-field">
        <span class="pbox-name">{{ box.name }}</span>
        <span class="pbox-line">
          <input
            v-model="typed[box.part]"
            class="pbox-input"
            type="text"
            inputmode="numeric"
            :aria-label="box.name"
            :data-table-undo="typed[box.part] === box.text || undefined"
            autocomplete="off"
            spellcheck="false"
            @focus="entered(i)"
          />
          <span class="pbox-dim">dec</span>
        </span>
        <span class="pbox-ghost" :class="{ 'pbox-refused': read(box).error }">{{ read(box).error ? 'not accepted' : read(box).ghost }}</span>
      </label>
    </div>
    <div class="pbox-foot">
      <button type="button" class="ui-btn ui-btn-slim" data-help="Set: writes the typed values and closes" @click="set">Set</button>
      <button type="button" class="ui-btn ui-btn-slim" data-help="Clear: empties the whole extra (Shift+Backspace)" @click="emit('clear')">Clear</button>
      <span class="pbox-keys">Enter → Set · Esc → Close</span>
    </div>
  </div>
</template>

<style scoped>
.pbox-box {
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
.pbox-right { left: auto; right: 0; }
.pbox-above { top: auto; bottom: 100%; }

.pbox-title { padding: 2px 8px; color: var(--accent); }
.pbox-locked { padding: 2px 8px; color: var(--locked); }
.pbox-modes, .pbox-foot { display: flex; align-items: center; gap: 6px; padding: 4px 8px; }
.pbox-fields { display: flex; gap: 8px; padding: 2px 8px; }
.pbox-field { display: flex; flex: 1; flex-direction: column; margin: 0; }
.pbox-name, .pbox-dim, .pbox-ghost, .pbox-keys { color: var(--dim); }
.pbox-line { display: flex; gap: 1ch; padding: 2px 6px; background: var(--sunken); border: 1px solid var(--line); }
.pbox-line:focus-within { border-color: var(--accent); }
.pbox-input { flex: 1; width: 8ch; background: transparent; color: var(--fg); border: 0; outline: none; font: inherit; }
.pbox-ghost { min-height: 20px; }
.pbox-refused { color: var(--danger); }
.pbox-on { background: var(--selection); border-color: var(--accent); }
.pbox-keys { margin-left: auto; padding-left: 1ch; font-size: var(--text-small); }
/* A locked slot greys what could change it, as the popup does */
.pbox-readonly :is(.pbox-modes, .pbox-fields, .pbox-foot) { opacity: 0.45; }
</style>
