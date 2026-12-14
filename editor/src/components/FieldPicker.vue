<script setup lang="ts">
/**
 * The field picker for a base, a function or a list extra (plan 0004 steps 2, 3 and 7), modelled on the device's Mapping
 * Selector: title and position, "LABEL  long name" per entry, typing filters; a long list folds into
 * Appendix A's ranges. It only reports what
 * was chosen; the table sets the field and walks on. Its keys are the key table's `picker` rows.
 */
import SymbolIcon from './SymbolIcon.vue';
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { EMPTY_KEY, type FieldName, type MappingDocument, type Triplet, type Version, type Side } from '@/core';
import { createKeyMatcher } from '../composables/keyTable';
import { entryHelp, entryManual, foldOf, foldsOf, longNameOf, pickerOptions, pickerRows, pickerTitle, positionText, type PickerRow } from '../composables/pickerList';
import { clearHelpNotice } from '../composables/useHelpLine';
import { usePressOutside } from '../composables/usePressOutside';
import { lockedText, readOnlyText } from '../composables/slotLock';
import { scrollWithin, usePopupPlacement } from '../composables/usePopupPlacement';

const props = defineProps<{
  side: Side;
  field: FieldName;
  triplet: Triplet;
  version: Version;
  document: MappingDocument;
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
const folds = computed(() => foldsOf(props.side, props.field, props.triplet));
// The range holding the value is open from the start
const held = foldOf(folds.value, props.triplet[props.field]);
const open = ref(new Set<number>(held ? [held.first] : []));
const rows = computed(() => pickerRows(options.value, folds.value, open.value, typed.value));
const rowOf = (value: number): number => rows.value.findIndex((r) => r.kind === 'entry' && r.option.key === value);
const highlighted = ref(Math.max(0, rowOf(props.triplet[props.field])));
const looked = computed<PickerRow | undefined>(() => rows.value[highlighted.value]);
const entry = computed(() => (looked.value?.kind === 'entry' ? looked.value.option : undefined));
const help = computed(() => (looked.value?.kind === 'fold'
  ? `${looked.value.fold.name}: ${looked.value.count} entries · Right or Enter opens, Left folds`
  : entryHelp(props.side, props.field, props.triplet, props.version, props.document, entry.value)));

const manual = computed(() => entryManual(props.side, props.field, props.triplet, props.version, entry.value));

watch(typed, () => {
  highlighted.value = Math.max(0, rows.value.findIndex((r) => r.kind === 'entry'));
  void scrollToHighlight(true);
});

/** `fromTop`: after filtering, so the headers above the first match stay in view. */
async function scrollToHighlight(fromTop = false): Promise<void> {
  await nextTick();
  if (fromTop && list.value) list.value.scrollTop = 0;
  scrollWithin(list.value, highlighted.value);
}

/** A refusal ("Slot is locked") gives way to the help of the next entry looked at. */
function highlight(index: number): void {
  const next = Math.min(Math.max(index, 0), rows.value.length - 1);
  if (next === highlighted.value || next < 0) return;
  highlighted.value = next;
  clearHelpNotice();
}

function fold(first: number, show: boolean): void {
  const next = new Set(open.value);
  if (show) next.add(first);
  else next.delete(first);
  open.value = next;
  highlighted.value = rows.value.findIndex((r) => r.kind === 'fold' && r.fold.first === first);
  clearHelpNotice();
}

/** Enter or a click: sets an entry, opens or folds a range. */
function choose(row: PickerRow | undefined): void {
  if (row?.kind === 'entry') emit('set', row.option.key);
  else if (row && !typed.value) fold(row.fold.first, !row.open);
}

/** Right opens a range, Left folds it; on anything else Left steps back a field. */
function foldByArrow(event: KeyboardEvent): boolean {
  const row = looked.value;
  if (typed.value || event.shiftKey || !row?.fold) return false;
  if (event.key === 'ArrowRight' && row.kind === 'fold') fold(row.fold.first, true);
  else if (event.key === 'ArrowLeft' && (row.kind === 'entry' || row.open)) fold(row.fold.first, false);
  else return false;
  return true;
}

const match = createKeyMatcher();

function onKey(event: KeyboardEvent): void {
  if (event.isComposing) return;
  // Tab would leave the picker while it stays open
  if (event.key === 'Tab' && !event.shiftKey) { event.preventDefault(); return; }
  if (foldByArrow(event)) {
    event.preventDefault();
    event.stopPropagation();
    void scrollToHighlight();
    return;
  }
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
    case 'pickSet': if (!event.repeat) { choose(looked.value); void scrollToHighlight(); } return;
    case 'pickClear': emit('clear'); return;
    case 'pickBack': emit('back'); return;
    case 'pickAbort': emit('close', true); return;
  }
  void scrollToHighlight();
}

usePressOutside(box, () => emit('close', false));
// Full height: the 300px list with title, filter and footer
const { above } = usePopupPlacement(box, 380);

onMounted(async () => {
  input.value?.focus({ preventScroll: true });
  await scrollToHighlight();
});
</script>

<template>
  <div
    ref="box"
    class="fpick-box"
    :class="{ 'fpick-right': alignRight, 'fpick-above': above }"
    role="dialog"
    :aria-label="pickerTitle(side, field)"
    :data-help="help"
    :data-manual="manual ?? undefined"
    @keydown="onKey"
    @click.stop
  >
    <div class="fpick-title">
      <span>{{ pickerTitle(side, field) }}</span>
      <span>{{ positionText(options, entry) }}</span>
    </div>
    <div v-if="isLocked" class="fpick-locked">{{ readOnlyText() }}</div>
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
        v-for="(r, i) in rows"
        :key="r.kind === 'entry' ? r.option.key : 'fold' + r.fold.first"
        class="fpick-entry"
        :class="r.kind === 'fold'
          ? { 'fpick-fold': true, 'fpick-highlight': i === highlighted }
          : { 'fpick-folded': r.fold, 'fpick-highlight': i === highlighted, 'fpick-current': r.option.key === triplet[field], 'fpick-unknown': r.option.unknown }"
        role="option"
        :aria-selected="i === highlighted"
        @mousemove="highlight(i)"
        @mousedown.prevent
        @click="choose(r)"
      >
        <template v-if="r.kind === 'fold'"><SymbolIcon :name="r.open ? 'chevron-down' : 'chevron-right'" /> <span class="fpick-name">{{ r.fold.name }}</span></template>
        <template v-else>
          <span class="fpick-label">{{ r.option.abbr }}</span>
          <span v-if="r.option.key === EMPTY_KEY" class="fpick-name fpick-hint">(clear)</span>
          <span v-else-if="longNameOf(r.option)" class="fpick-name">{{ longNameOf(r.option) }}</span>
        </template>
      </li>
    </ul>
    <div class="fpick-foot">Enter → Set · Esc → Abort</div>
  </div>
</template>

<style scoped>
.fpick-box {
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 20;
  /* One width for every list (plan 0004 Decision 59): label 6ch, 1ch, the long-name column 28ch, the padding.
     Never wider than the table area (usePopupPlacement sets --popup-max); longer names end in "…" and the
     help line has them whole. The 46ch minimum is gone: it only made short lists wider than their entries. */
  width: calc(35ch + 18px);
  max-width: var(--popup-max, none);
  background: var(--surface);
  border: 1px solid var(--dim);
  box-shadow: 0 6px 20px var(--shadow);
  color: var(--fg);
  font-size: var(--text-small);
  line-height: 20px;
  text-align: left;
  white-space: nowrap;
  cursor: default;
  scroll-margin: var(--scroll-room);
}
.fpick-right { left: auto; right: 0; }
.fpick-above { top: auto; bottom: 100%; }

.fpick-title { display: flex; justify-content: space-between; gap: 2ch; padding: 2px 8px; color: var(--accent); }
.fpick-title span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.fpick-title span + span { color: var(--fg); }
.fpick-locked { padding: 0 8px; color: var(--locked); }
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
.fpick-entry { display: flex; gap: 1ch; padding: 0 8px; overflow: hidden; cursor: pointer; }
.fpick-label { flex: none; min-width: 6ch; white-space: pre; }
.fpick-name { flex: 0 1 28ch; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
/* The `----` line's "(clear)" (Decision 62), in the long-name column */
.fpick-hint { color: var(--dim); }
.fpick-fold { color: var(--dim); }
.fpick-folded { padding-left: 3ch; }
.fpick-current .fpick-label { color: var(--accent); }
.fpick-unknown { color: var(--unknown); }
.fpick-highlight { background: var(--selection); }
.fpick-foot { overflow: hidden; text-overflow: ellipsis; padding: 2px 8px; border-top: 1px solid var(--line); color: var(--dim); font-size: var(--text-small); }
</style>
