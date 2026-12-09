<script setup lang="ts">
/**
 * The operand editor of a CALC or SKIP extra (plan 0004 step 5; Decisions 9, 21, 26): a list for A
 * and one for B, and under them the half's sentence. Each pick is written at once; the editor stays
 * open until Esc, a press outside, or both operands have been picked.
 */
import { computed, nextTick, onMounted, ref } from 'vue';
import {
  EMPTY_KEY, calcResult, editPackedExtra, fitExtra, halfSentence, operandHelp, unpackExtra,
  type MappingDocument, type Side, type Triplet, type Version,
} from '@/core';
import OperandList from './OperandList.vue';
import { createKeyMatcher } from '../composables/keyTable';
import type { OperandRow } from '../composables/operandList';
import { clearHelpNotice, showHelpError } from '../composables/useHelpLine';
import { usePressOutside } from '../composables/usePressOutside';
import { usePopupPlacement } from '../composables/usePopupPlacement';
import { rowNumber } from '../services/rowWords';
import { lockedText, readOnlyText } from '../composables/slotLock';

const props = defineProps<{
  side: Side;
  triplet: Triplet;
  version: Version;
  /** The row's index, which names the row a chained function reads. */
  row: number;
  document: MappingDocument;
  isLocked: boolean;
  alignRight?: boolean;
}>();

const emit = defineEmits<{
  /** A new extra word; the editor stays open. */
  write: [word: number];
  clear: [];
  close: [refocus: boolean];
}>();

const LETTERS = ['A', 'B'] as const;

const root = ref<HTMLElement | null>(null);
const columns = ref<InstanceType<typeof OperandList>[]>([]);
const codes = computed(() => (props.triplet.extra === EMPTY_KEY ? [EMPTY_KEY, EMPTY_KEY] : unpackExtra('operands', props.triplet.extra)));
const sentence = computed(() => [halfSentence(props.side, props.triplet, props.version, props.row), calcResult(props.side, props.triplet, props.document)]
  .filter(Boolean).join(' · '));

const looked = ref<OperandRow | undefined>();
const help = computed(() => {
  const r = looked.value;
  if (!r) return 'No operand matches · Backspace takes a letter back';
  if (r.kind === 'group') return `${r.name}: Right or Enter opens, Left folds · type to search all`;
  return operandHelp(r.code, props.document, rowNumber);
});

function look(row: OperandRow | undefined): void {
  looked.value = row;
  clearHelpNotice();
}

const picked = new Set<number>();
const active = ref(0);

function focusColumn(index: number): void {
  active.value = index;
  columns.value[index]?.focus();
}

async function pick(part: number, code: number): Promise<void> {
  if (props.isLocked) return showHelpError(lockedText.value);
  let word: number;
  try {
    // An edit starts from the extra fitted to its function (the device's rule)
    const fitted = { ...props.triplet, extra: fitExtra(props.side, props.triplet, props.version) };
    word = editPackedExtra(props.side, fitted, props.version, part, code);
  } catch (error) {
    return showHelpError('Not changed: ' + (error instanceof Error ? error.message : String(error)));
  }
  emit('write', word);
  picked.add(part);
  if (picked.size === LETTERS.length) return emit('close', true);
  await nextTick();
  focusColumn(1 - part);
}

const match = createKeyMatcher();

/** The keys the lists leave: Tab switches A and B (Decision 28), Esc closes, Shift+Backspace clears. */
function onKey(event: KeyboardEvent): void {
  if (event.isComposing) return;
  if (event.key === 'Tab') {
    event.preventDefault();
    focusColumn(1 - active.value);
    return;
  }
  const binding = match(event, false, 'picker');
  if (!binding || binding === 'pending') return;
  // With letters typed, Shift+Backspace belongs to the search box
  if (binding.action === 'pickClear' && (event.target as HTMLInputElement).value) return;
  if (binding.action === 'pickClear') emit('clear');
  else if (binding.action === 'pickAbort') emit('close', true);
  else return;
  event.preventDefault();
  event.stopPropagation();
}

usePressOutside(root, () => emit('close', false));
// Full height: the 240px lists with title, heads, sentence and footer
const { above } = usePopupPlacement(root, 360);

onMounted(() => {
  focusColumn(0);
});
</script>

<template>
  <div
    ref="root"
    class="oped-box"
    :class="{ 'oped-right': alignRight, 'oped-above': above, 'oped-readonly': isLocked }"
    role="dialog"
    :aria-label="'Operands of the ' + side"
    :data-help="help"
    @keydown="onKey"
    @click.stop
  >
    <div class="oped-title">Select {{ side }} operands</div>
    <div v-if="isLocked" class="oped-locked">{{ readOnlyText() }}</div>
    <div class="oped-columns">
      <OperandList
        v-for="(letter, part) in LETTERS"
        :key="letter"
        ref="columns"
        :letter="letter"
        :code="codes[part]"
        @focusin="active = part"
        @pick="(code) => pick(part, code)"
        @look="look"
      />
    </div>
    <div class="oped-sentence">{{ sentence }}</div>
    <div class="oped-foot">
      <button type="button" class="oped-btn" data-help="Clear: empties both operands (Shift+Backspace)" @click="emit('clear')">Clear</button>
      <span class="oped-keys">Enter → Set · Tab → A / B · Esc → Close</span>
    </div>
  </div>
</template>

<style scoped>
.oped-box {
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 20;
  width: max-content;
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
.oped-right { left: auto; right: 0; }
.oped-above { top: auto; bottom: 100%; }

.oped-title, .oped-locked { padding: 2px 8px; color: var(--accent); }
.oped-columns { display: flex; gap: 1px; background: var(--line); }
.oped-columns > * { background: var(--surface); }
.oped-sentence { padding: 4px 8px; min-height: 28px; border-top: 1px solid var(--line); white-space: normal; }
.oped-foot { display: flex; align-items: center; gap: 6px; padding: 4px 8px; border-top: 1px solid var(--line); }
.oped-btn { padding: 0 8px; background: transparent; color: var(--fg); border: 1px solid var(--line); font: inherit; cursor: pointer; }
.oped-btn:hover, .oped-btn:focus-visible { border-color: var(--accent); }
.oped-keys { margin-left: auto; padding-left: 1ch; color: var(--dim); font-size: 12px; }
/* A locked slot greys what could change it; the lists stay readable */
.oped-readonly .oped-foot button { opacity: 0.45; }
</style>
