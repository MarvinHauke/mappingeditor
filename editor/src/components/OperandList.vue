<script setup lang="ts">
/**
 * One column of the operand editor (plan 0004 step 5): the operands by category. Right or Enter opens
 * a category, Left folds it, typing searches all (Decision 21). Keys it does not use go on to the
 * editor.
 */
import SymbolIcon from './SymbolIcon.vue';
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { EMPTY_KEY, EMPTY_LABEL, operandOf, type OperandGroup } from '@/core';
import { createKeyMatcher } from '../composables/keyTable';
import { operandLongName, operandRows, type OperandRow } from '../composables/operandList';
import { scrollWithin } from '../composables/usePopupPlacement';

const props = defineProps<{
  letter: 'A' | 'B';
  /** The operand the row holds; EMPTY_KEY for an empty extra. */
  code: number;
}>();

const emit = defineEmits<{
  pick: [code: number];
  /** What is looked at, for the help line. */
  look: [row: OperandRow | undefined];
}>();

const PAGE = 8;

const held = computed(() => (props.code === EMPTY_KEY ? null : operandOf(props.code)));

const list = ref<HTMLElement | null>(null);
const input = ref<HTMLInputElement | null>(null);
const typed = ref('');
// The category holding the value is open from the start
const open = ref(new Set<OperandGroup>(held.value ? [held.value.group] : []));
const rows = computed(() => operandRows(open.value, typed.value));
const highlighted = ref(Math.max(0, rows.value.findIndex((r) => r.kind === 'entry' && r.code === props.code)));
const looked = computed(() => rows.value[highlighted.value]);

watch(typed, () => {
  highlighted.value = Math.max(0, rows.value.findIndex((r) => r.kind === 'entry'));
  void scroll(true);
});
watch(looked, (row) => emit('look', row));

/** `fromTop`: after searching, so the category above the first match stays in view. */
async function scroll(fromTop = false): Promise<void> {
  await nextTick();
  if (fromTop && list.value) list.value.scrollTop = 0;
  scrollWithin(list.value, highlighted.value);
}

function highlight(index: number): void {
  highlighted.value = Math.min(Math.max(index, 0), rows.value.length - 1);
}

function fold(group: OperandGroup, show: boolean): void {
  const next = new Set(open.value);
  if (show) next.add(group);
  else next.delete(group);
  open.value = next;
  highlight(rows.value.findIndex((r) => r.kind === 'group' && r.group === group));
}

function choose(row: OperandRow | undefined): void {
  if (!row) return;
  if (row.kind === 'entry') emit('pick', row.code);
  else if (!typed.value) fold(row.group, !row.open);
}

const match = createKeyMatcher();

/** Left and Right fold while nothing is typed; then they move the caret. */
function folds(event: KeyboardEvent): boolean {
  const row = looked.value;
  if (typed.value || event.shiftKey || !row) return false;
  if (event.key === 'ArrowRight' && row.kind === 'group') fold(row.group, true);
  else if (event.key === 'ArrowLeft') fold(row.group, false);
  else return false;
  return true;
}

function onKey(event: KeyboardEvent): void {
  if (event.isComposing) return;
  if (!folds(event)) {
    const binding = match(event, false, 'picker');
    if (!binding || binding === 'pending') return;
    switch (binding.action) {
      case 'pickUp': highlight(highlighted.value - 1); break;
      case 'pickDown': highlight(highlighted.value + 1); break;
      case 'pickPageUp': highlight(highlighted.value - PAGE); break;
      case 'pickPageDown': highlight(highlighted.value + PAGE); break;
      case 'pickSet': if (!event.repeat) choose(looked.value); break;
      default: return;
    }
  }
  event.preventDefault();
  event.stopPropagation();
  void scroll();
}

function focus(): void {
  input.value?.focus({ preventScroll: true });
  emit('look', looked.value);
}

defineExpose({ focus });

onMounted(() => scroll());
</script>

<template>
  <div class="opl-column" @keydown="onKey">
    <div class="opl-head">
      <span class="opl-letter">{{ letter }}</span>
      <span :class="{ 'opl-inverted': held?.inverted }">{{ held?.label ?? EMPTY_LABEL }}</span>
      <span class="opl-dim">{{ held ? operandLongName(held.code) : '' }}</span>
    </div>
    <input
      ref="input"
      v-model="typed"
      class="opl-filter"
      type="text"
      placeholder="type to search"
      :aria-label="'Search operand ' + letter"
      :data-table-undo="typed === '' || undefined"
      autocomplete="off"
      spellcheck="false"
      @focus="emit('look', looked)"
    />
    <ul ref="list" class="opl-list" role="listbox" :aria-label="'Operand ' + letter">
      <li
        v-for="(r, i) in rows"
        :key="r.kind === 'entry' ? r.code : r.group"
        class="opl-row"
        :class="[r.kind === 'group' ? 'opl-group' : 'opl-entry', { 'opl-highlight': i === highlighted, 'opl-current': r.kind === 'entry' && r.code === code }]"
        role="option"
        :aria-selected="i === highlighted"
        @mousemove="highlight(i)"
        @mousedown.prevent
        @click="highlight(i); choose(r)"
      >
        <template v-if="r.kind === 'group'"><SymbolIcon :name="r.open ? 'chevron-down' : 'chevron-right'" /><span>{{ r.name }}</span></template>
        <template v-else>
          <span class="opl-label"><span :class="{ 'opl-inverted': r.inverted }">{{ r.label }}</span></span>
          <span>{{ r.longName }}</span>
        </template>
      </li>
      <li v-if="!rows.length" class="opl-row opl-dim">No operand matches</li>
    </ul>
  </div>
</template>

<style scoped>
/* An entry: 3ch indent + 8px, a 3ch label, 1ch, then the 28ch name column (plan 0004 Decision 59) */
.opl-column { display: flex; flex-direction: column; width: calc(35ch + 8px); min-width: 0; }
.opl-head { display: flex; gap: 1ch; padding: 2px 8px; }
.opl-letter { color: var(--accent); }
.opl-dim { color: var(--dim); }
.opl-filter {
  width: 100%;
  padding: 2px 8px;
  background: var(--sunken);
  color: var(--fg);
  border: 0;
  border-block: 1px solid var(--line);
  outline: none;
  font: inherit;
}
.opl-filter:focus { border-block-color: var(--accent); }
.opl-list { height: 240px; overflow-y: auto; margin: 0; padding: 0; list-style: none; }
.opl-row { display: flex; gap: 1ch; padding: 0 8px; overflow: hidden; cursor: pointer; }
/* The long name is cut with "…" when the column is narrower; the help line has it whole */
.opl-row > :last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.opl-group { color: var(--dim); }
.opl-entry { padding-left: 3ch; }
.opl-label { flex: none; min-width: 3ch; }
.opl-inverted { background: var(--fg); color: var(--bg); }
.opl-current .opl-label { color: var(--accent); }
.opl-highlight { background: var(--selection); }
</style>
