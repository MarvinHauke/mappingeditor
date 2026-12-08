<script setup lang="ts">
/**
 * The field picker for a base, a function or a list extra (plan 0004 steps 2 and 3), modelled on the device's Mapping
 * Selector: title and position, "LABEL  long name" per entry, typing filters. It only reports what
 * was chosen; the table sets the field and walks on. Its keys are the key table's `picker` rows.
 */
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import type { FieldName, Triplet, Version, Side } from '@/core';
import { createKeyMatcher } from '../composables/keyTable';
import { entryHelp, filterOptions, longNameOf, pickerOptions, pickerTitle, positionText } from '../composables/pickerList';
import { clearHelpNotice } from '../composables/useHelpLine';
import { usePressOutside } from '../composables/usePressOutside';

const props = defineProps<{
  side: Side;
  field: FieldName;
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

const PAGE = 10;

const box = ref<HTMLElement | null>(null);
const input = ref<HTMLInputElement | null>(null);
const list = ref<HTMLElement | null>(null);
const typed = ref('');

const options = computed(() => pickerOptions(props.side, props.field, props.triplet, props.version));
const shown = computed(() => filterOptions(options.value, typed.value));
const highlighted = ref(Math.max(0, options.value.findIndex((o) => o.key === props.triplet[props.field])));
const entry = computed(() => shown.value[highlighted.value]);
const help = computed(() => entryHelp(props.side, props.field, props.triplet, props.version, entry.value));

watch(typed, () => { highlighted.value = 0; });

async function scrollToHighlight(): Promise<void> {
  await nextTick();
  list.value?.children[highlighted.value]?.scrollIntoView({ block: 'nearest' });
}

/** A refusal ("Slot is locked") gives way to the help of the next entry looked at. */
function highlight(index: number): void {
  const next = Math.min(Math.max(index, 0), shown.value.length - 1);
  if (next === highlighted.value || next < 0) return;
  highlighted.value = next;
  clearHelpNotice();
}

const match = createKeyMatcher();

function onKey(event: KeyboardEvent): void {
  if (event.isComposing) return;
  // Tab would leave the picker while it stays open
  if (event.key === 'Tab' && !event.shiftKey) { event.preventDefault(); return; }
  const binding = match(event, false, 'picker');
  if (!binding || binding === 'pending') return;
  // With letters typed, Left and Shift+Backspace belong to the filter box
  const editsFilter = typed.value !== '' && (event.key === 'ArrowLeft' || binding.action === 'pickClear');
  if (editsFilter) return;
  event.preventDefault();
  event.stopPropagation();
  switch (binding.action) {
    case 'pickUp': highlight(highlighted.value - 1); break;
    case 'pickDown': highlight(highlighted.value + 1); break;
    case 'pickPageUp': highlight(highlighted.value - PAGE); break;
    case 'pickPageDown': highlight(highlighted.value + PAGE); break;
    case 'pickSet': if (entry.value && !event.repeat) emit('set', entry.value.key); return;
    case 'pickClear': emit('clear'); return;
    case 'pickBack': emit('back'); return;
    case 'pickAbort': emit('close', true); return;
  }
  void scrollToHighlight();
}

usePressOutside(box, () => emit('close', false));

onMounted(async () => {
  input.value?.focus({ preventScroll: true });
  box.value?.scrollIntoView({ block: 'nearest' });
  await scrollToHighlight();
});
</script>

<template>
  <div
    ref="box"
    class="fpick-box"
    :class="{ 'fpick-right': alignRight }"
    role="dialog"
    :aria-label="pickerTitle(side, field)"
    :data-help="help"
    @keydown="onKey"
    @click.stop
  >
    <div class="fpick-title">
      <span>{{ pickerTitle(side, field) }}</span>
      <span>{{ positionText(options, entry) }}</span>
    </div>
    <div v-if="isLocked" class="fpick-locked">Read-only: slot is locked</div>
    <input
      ref="input"
      v-model="typed"
      class="fpick-filter"
      type="text"
      placeholder="type to filter"
      aria-label="Filter the list"
      :data-table-undo="typed === '' || undefined"
      autocomplete="off"
      spellcheck="false"
    />
    <ul ref="list" class="fpick-list" role="listbox">
      <li
        v-for="(o, i) in shown"
        :key="o.key"
        class="fpick-entry"
        :class="{ 'fpick-highlight': i === highlighted, 'fpick-current': o.key === triplet[field], 'fpick-unknown': o.unknown }"
        role="option"
        :aria-selected="i === highlighted"
        @mousemove="highlight(i)"
        @mousedown.prevent
        @click="emit('set', o.key)"
      >
        <span class="fpick-label">{{ o.abbr }}</span>
        <span v-if="longNameOf(o)">{{ longNameOf(o) }}</span>
      </li>
    </ul>
    <div class="fpick-foot">Enter → Set · Esc → Abort · Shift+Backspace → Clear</div>
  </div>
</template>

<style scoped>
.fpick-box {
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 20;
  width: max-content;
  min-width: 46ch;
  background: var(--surface);
  border: 1px solid var(--dim);
  box-shadow: 0 6px 20px var(--shadow);
  color: var(--fg);
  font-size: var(--text-small);
  line-height: 20px;
  text-align: left;
  white-space: nowrap;
  cursor: default;
  scroll-margin-bottom: calc(var(--help-line-space) + 8px);
  scroll-margin-top: 48px;
}
.fpick-right { left: auto; right: 0; }

.fpick-title { display: flex; justify-content: space-between; gap: 2ch; padding: 2px 8px; color: var(--accent); }
.fpick-title span + span { color: var(--fg); }
.fpick-locked { padding: 0 8px; color: var(--accent); }
.fpick-filter {
  width: 100%;
  padding: 2px 8px;
  background: var(--sunken);
  color: var(--fg);
  border: 0;
  border-block: 1px solid var(--line);
  outline: none;
  font: inherit;
}
.fpick-list { max-height: 300px; overflow-y: auto; margin: 0; padding: 0; list-style: none; }
.fpick-entry { display: flex; gap: 1ch; padding: 0 8px; cursor: pointer; }
.fpick-label { min-width: 6ch; white-space: pre; }
.fpick-current .fpick-label { color: var(--accent); }
.fpick-unknown { color: var(--unknown); }
.fpick-highlight { background: var(--selection); }
.fpick-foot { padding: 2px 8px; border-top: 1px solid var(--line); color: var(--dim); font-size: 12px; }
</style>
