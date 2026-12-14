<script setup lang="ts">
/**
 * The mapping table (plan 0004 step 1): the 70 rows as the device draws them, the cursor over their
 * fields, and what edits one (FieldEditor: field picker, number box or popup).
 * A set value walks on to the next field. Keys arrive from useKeyboardShortcuts through move / open / clear / step.
 * No column headers (Decision 13): the help line names the field.
 */
import { nextTick, onMounted, onBeforeUnmount, ref, watch } from 'vue';
import {
  EMPTY_KEY,
  cellText, columnOf, manualLink, type FieldName, type Mark, type Row, type Side, type Version,
} from '@/core';
import MappingRowLine from './MappingRowLine.vue';
import FieldEditor from './FieldEditor.vue';
import { fieldAt, moveCursor, type CursorPos } from '../composables/tableCursor';
import { moveGroup, newGroupMemory, rememberGroup } from '../composables/focusZones';
import type { MoveAction } from '../composables/keyTable';
import { useTableStepping } from '../composables/useTableStepping';
import { useMarkMouse } from '../composables/useMarkMouse';
import { isBesideRows } from '../composables/besideRows';
import { extraOptions, extraControlOf, functionOptions } from '../composables/fieldChoices';
import { showHelpResult, showHelpLocked } from '../composables/useHelpLine';
import type { useRowEditing } from '../composables/useRowEditing';
import { tripletOf } from '../services/rowWords';
import type { useBlockActions } from '../composables/useBlockActions';
import { useTableMark } from '../composables/useTableMark';

const props = defineProps<{
  rows: Row[];
  version: Version;
  isLocked: boolean;
  displayRowIndexAsHex: boolean;
  editing: ReturnType<typeof useRowEditing>;
  blocks: ReturnType<typeof useBlockActions>;
  vimKeys: boolean;
  colors: Map<number, string>;
  hasWarning: (index: number) => boolean;
  skippedBy: (row: Row) => number | null;
  numberHelp: (index: number) => string;
  rowClass: (index: number) => string | null;
}>();

const emit = defineEmits<{
  markChange: [mark: Mark | null];
  cursorRow: [index: number];
  /** Enter or a click on a LRN field: its learn controls are the Selection panel's. */
  learnField: [row: number, side: Side];
}>();

const root = ref<HTMLElement | null>(null);
const cursor = ref<CursorPos>({ row: 0, col: 1 });
const open = ref<CursorPos | null>(null);

// Each half remembers the field it was left on; Tab comes back to it (Decision 58)
const groups = newGroupMemory();
// Leaving a field ends its run of steps: coming back starts a new undo entry
watch(cursor, (pos) => { rememberGroup(groups, pos); props.editing.endStepRun(); });
watch(() => cursor.value.row, (row) => emit('cursorRow', row), { immediate: true });

const cellElement = (pos: CursorPos): HTMLElement | null =>
  root.value?.querySelector(`[data-stop="${pos.row}:${pos.col}"]`) ?? null;

/** Focus makes the help line speak the cell; the row scrolls fully into view. */
async function focusCursor(): Promise<void> {
  await nextTick();
  const el = cellElement(cursor.value);
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: 'nearest' });
}

const marking = useTableMark({ props, cursor, focusCursor });
const { mark, markedStops } = marking;

function move(action: MoveAction): boolean {
  if (marking.stretch(action)) return true;
  const next = action === 'nextGroup' || action === 'prevGroup'
    ? moveGroup(cursor.value, action === 'nextGroup' ? 1 : -1, groups)
    : moveCursor(cursor.value, action);
  if (!next) return false;
  cursor.value = next;
  void focusCursor();
  return true;
}

const LEARN_HINT = 'LRN: press Start Learning in the Selection panel';

/** Why a field has nothing to edit, or null when its picker or control opens. */
function nothingToEdit({ row, col }: CursorPos): string | null {
  const { side, field } = fieldAt(col)!;
  const triplet = tripletOf(props.rows[row][side]);
  if (field === 'base') return null;
  if (triplet.base === EMPTY_KEY) return `---- has no ${field} · pick a base first`;
  if (field === 'function') {
    return functionOptions(side, triplet, props.version).length > 1 ? null
      : `${cellText(side, 'base', triplet, props.version).text} has no function`;
  }
  const control = extraControlOf(side, triplet);
  if (control === 'learn') return LEARN_HINT;
  if (control !== 'list' || extraOptions(side, triplet, props.version).length > 1) return null;
  const name = cellText(side, triplet.function === EMPTY_KEY ? 'base' : 'function', triplet, props.version).text;
  return `${name} has no extra`;
}

/** F1: an open picker's highlighted entry, else the field being edited or under the cursor. */
function manualUrl(): string | null {
  const picker = root.value?.querySelector('.fpick-box');
  if (picker) return picker.getAttribute('data-manual');
  const { row, col } = open.value ?? cursor.value;
  const { side, field } = fieldAt(col)!;
  return manualLink(side, field, tripletOf(props.rows[row][side]), props.version);
}

/** Ends editing with a reason on the help line; the focus settles first, or it would take the line back. */
async function endWalk(pos: CursorPos, reason: string): Promise<void> {
  open.value = null;
  await focusCursor();
  // The Learn button takes the focus, so the keyboard reaches it too; the host says so then
  if (reason === LEARN_HINT) emit('learnField', pos.row, fieldAt(pos.col)!.side);
  else showHelpResult(reason);
}

function openField(pos: CursorPos): void {
  const reason = nothingToEdit(pos);
  if (reason) void endWalk(pos, reason);
  else open.value = { ...pos };
}


/** The cursor's row comes into view; the focus stays where it is. */
async function showCursor(): Promise<void> {
  await nextTick();
  cellElement(cursor.value)?.scrollIntoView({ block: 'nearest' });
}

/**
 * The Selection panel's field click: the cursor goes there and the field opens. A locked slot says so
 * and leaves the focus in the panel, or the pointer resting there would take the help line back.
 */
async function openAt(row: number, side: Side, field: FieldName): Promise<void> {
  marking.end();
  open.value = null;
  cursor.value = { row, col: columnOf(side, field) + 1 };
  if (props.isLocked) {
    await showCursor();
    showHelpLocked();
    return;
  }
  await focusCursor();
  openField(cursor.value);
}

/** Sets or clears a field of the row under the cursor; false in a locked slot. */
function write({ row, col }: CursorPos, value: number): boolean {
  if (props.isLocked) {
    showHelpLocked();
    return false;
  }
  const { side, field } = fieldAt(col)!;
  props.editing.setFieldValue(row, side, field, value);
  return true;
}

const NEXT_FIELD: Record<FieldName, FieldName | null> = { base: 'function', function: 'extra', extra: null };

/** A value was set: on to the next field of the half (`----` leaves nothing to pick there); the extra ends it. */
function setAndWalk(value: number): void {
  const pos = open.value;
  if (!pos || !write(pos, value)) return;
  const next = NEXT_FIELD[fieldAt(pos.col)!.field];
  if (!next) return close(true);
  cursor.value = { row: pos.row, col: pos.col + 1 };
  if (value === EMPTY_KEY) void endWalk(cursor.value, `---- has no ${next}`);
  else openField(cursor.value);
}

/** Clear in the picker or number box: clears and closes. */
function clearAndClose(): void {
  if (open.value && write(open.value, EMPTY_KEY)) close(true);
}

/** Shift+Tab or Left: one field back within the half; a base has nothing before it. */
function stepBack(): void {
  const pos = open.value;
  if (!pos || fieldAt(pos.col)!.field === 'base') return;
  cursor.value = { row: pos.row, col: pos.col - 1 };
  openField(cursor.value);
}

/** Shift+Backspace in the table: the field and those after it. */
function clearAtCursor(): void {
  write(cursor.value, EMPTY_KEY);
}

function close(refocus: boolean): void {
  open.value = null;
  if (refocus) void focusCursor();
}

// A drag or Shift+click marks (an open editor gives way); a plain click ends a mark
const mouse = useMarkMouse(
  (from, to) => { open.value = null; marking.between(from, to); },
  (to) => { open.value = null; marking.extend(to); },
);

// A press in the empty space beside or below the rows ends a mark (Decision 25): marks nothing, moves nothing;
// without a mark it only keeps the focus on the cursor cell
let scrollArea: HTMLElement | null = null;
function pressBeside(event: MouseEvent): void {
  if (!scrollArea) return;
  const empty = (el: unknown): boolean =>
    el === scrollArea || el === root.value || (el as HTMLElement).classList?.contains('mt-row') === true;
  if (!isBesideRows(event, scrollArea, empty)) return;
  event.preventDefault(); // else the default action moves the focus to the body
  if (!mark.value) return; // no mark: nothing happens, the focus stays where it was
  open.value = null;
  marking.endAndSay();
}
onMounted(() => {
  scrollArea = root.value?.closest<HTMLElement>('[data-scroll-area]') ?? null;
  scrollArea?.addEventListener('mousedown', pressBeside);
});
onBeforeUnmount(() => scrollArea?.removeEventListener('mousedown', pressBeside));

function clickField(row: number, col: number, event: MouseEvent): void {
  if (mouse.takes(event, { row, col })) return;
  marking.end();
  cursor.value = { row, col };
  openField(cursor.value);
}

/** A click on a row number marks the row, as `V` does; Shift+click or a drag extends it (Decision 24). */
function clickNumber(row: number, event: MouseEvent): void {
  if (mouse.takes(event, { row, col: 0 })) return;
  open.value = null;
  marking.between({ row, col: 0 }, { row, col: 0 });
  void focusCursor();
}

/** Enter: edits the field under the cursor. */
function openAtCursor(): void {
  openField(cursor.value);
}

/**
 * A click on a problem or a row badge: the cursor goes to the row, which scrolls into view. The focus
 * goes to the cursor too, unless a learn is moving on and keeps it on its button.
 */
async function goTo(row: number, focus: boolean): Promise<void> {
  marking.end();
  open.value = null;
  cursor.value = { row, col: cursor.value.col };
  if (focus) await focusCursor();
  else await showCursor();
}

const { step, switchMode } = useTableStepping({
  props, cursor, focusCursor, write,
  nothingToStep: (pos) => {
    const reason = nothingToEdit(pos);
    return reason === LEARN_HINT ? null : reason;
  },
});

// The Selection panel works on the mark; a mark that ends ends its run of steps
watch(mark, (now) => {
  emit('markChange', now);
  if (!now) props.editing.endStepRun();
});

/** The Selection panel's Move Up / Down take the mark, or else the cursor, along. */
function shiftRows(rows: number): void {
  marking.shift(rows);
  void showCursor();
}

/** A click on a History entry: its rows are shown, one row by the cursor, several as a row mark with the cursor at the first. */
async function showRows(first: number, last: number): Promise<void> {
  if (first === last) return goTo(first, true);
  open.value = null;
  marking.between({ row: last, col: 0 }, { row: first, col: 0 });
  await showCursor();
}

defineExpose({
  showRows, move, focusCursor, open: openAtCursor, openAt, goTo, clear: clearAtCursor, step, switchMode, markKey: marking.key, close, manualUrl,
  isEditing: () => open.value !== null,
  isMarking: () => mark.value !== null,
  runBlock: marking.run, shiftRows,
});
</script>

<template>
  <!-- data-help-quiet: under an open editor the cells don't speak (plan 0004 Decision 60) -->
  <div ref="root" class="mt-table" :class="{ 'mt-marking': mark }" :data-help-quiet="open ? '' : undefined" @mousedown="mouse.down" @mouseover="mouse.over">
    <div v-for="row in rows" :key="row.index" class="mt-row" :data-row-index="row.index" :class="rowClass(row.index)">
      <MappingRowLine
        :row="row"
        :version="version"
        :display-row-index-as-hex="displayRowIndexAsHex"
        :cursor-col="cursor.row === row.index ? cursor.col : null"
        :open-col="open?.row === row.index ? open.col : null"
        :warning="hasWarning(row.index)"
        :skipped-by="skippedBy(row)"
        :document="editing.currentDocument()"
        :number-help="numberHelp(row.index)"
        :color="colors.get(row.index)"
        :marked="markedStops(row.index)"
        @number="(event) => clickNumber(row.index, event)"
        @field="(col, event) => clickField(row.index, col, event)"
      >
        <template #popup="{ col }">
          <FieldEditor
            :row="row"
            :side="fieldAt(col)!.side"
            :field="fieldAt(col)!.field"
            :version="version"
            :is-locked="isLocked"
            :editing="editing"
            :align-right="col > 3"
            @set="setAndWalk"
            @clear="clearAndClose"
            @back="stepBack"
            @close="close"
          />
        </template>
        <slot name="overlay" :row="row" />
      </MappingRowLine>
    </div>
  </div>
</template>

<style scoped>
.mt-table {
  font-family: var(--font-mono);
  font-size: var(--text-size);
  color: var(--fg);
  user-select: none;
}

/* Mark mode: the table's border changes colour, as the device's screen does */
.mt-marking :deep(.mrl-line) { box-shadow: inset 2px 0 0 var(--accent), inset -2px 0 0 var(--accent); }
.mt-marking > .mt-row:first-child :deep(.mrl-line) { box-shadow: inset 2px 0 0 var(--accent), inset -2px 0 0 var(--accent), inset 0 2px 0 var(--accent); }
.mt-marking > .mt-row:last-child :deep(.mrl-line) { box-shadow: inset 2px 0 0 var(--accent), inset -2px 0 0 var(--accent), inset 0 -2px 0 var(--accent); }

.mt-row {
  display: flex;
  flex-direction: column;
  align-items: center;
}

</style>
