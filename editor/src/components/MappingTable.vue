<script setup lang="ts">
/**
 * The mapping table (plan 0004 step 1): the 70 rows as the device draws them, the cursor over their
 * fields, and what edits one (FieldEditor: field picker, number box or popup).
 * A set value walks on to the next field. Keys arrive from useKeyboardShortcuts through move / open / clear / step.
 * No column headers (Decision 13): the help line names the field.
 */
import { nextTick, ref, watch } from 'vue';
import {
  EMPTY_KEY,
  cellText, columnOf, type FieldName, type Mark, type Row, type Side, type Version,
} from '@/core';
import MappingRowLine from './MappingRowLine.vue';
import FieldEditor from './FieldEditor.vue';
import { fieldAt, moveCursor, type CursorPos } from '../composables/tableCursor';
import type { MoveAction } from '../composables/keyTable';
import { useTableStepping } from '../composables/useTableStepping';
import { useMarkMouse } from '../composables/useMarkMouse';
import { extraOptions, extraControlOf, functionOptions } from '../composables/fieldChoices';
import { showHelpError, showHelpResult } from '../composables/useHelpLine';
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
  selected: number | null;
  colors: Map<number, string>;
  hasWarning: (index: number) => boolean;
  skippedBy: (row: Row) => number | null;
  numberHelp: (index: number) => string;
  rowClass: (index: number) => string | null;
}>();

const emit = defineEmits<{
  rowClick: [index: number, event: MouseEvent | KeyboardEvent];
  clearRow: [index: number];
  markStart: [];
  markChange: [mark: Mark | null];
  cursorRow: [index: number];
}>();

const root = ref<HTMLElement | null>(null);
const cursor = ref<CursorPos>({ row: 0, col: 1 });
const open = ref<CursorPos | null>(null);

// Leaving a field ends its run of steps: coming back starts a new undo entry
watch(cursor, () => props.editing.endStepRun());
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

const marking = useTableMark({ props, cursor, focusCursor, started: () => emit('markStart') });
const { mark, markedStops } = marking;

function move(action: MoveAction): boolean {
  if (marking.stretch(action)) return true;
  const next = moveCursor(cursor.value, action);
  if (!next) return false;
  cursor.value = next;
  void focusCursor();
  return true;
}

const LEARN_HINT = 'LRN: press Start Learning under the row';

/** The Learn button of a LRN field takes the focus, so the keyboard reaches it too. */
function focusLearn({ row, col }: CursorPos): void {
  const buttons = root.value?.querySelectorAll<HTMLElement>(`[data-row-index="${row}"] .mt-learn button:not(:disabled)`);
  if (!buttons?.length) return;
  buttons[fieldAt(col)!.side === 'source' ? 0 : buttons.length - 1].focus({ preventScroll: true });
}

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

/** Ends editing with a reason on the help line; the focus settles first, or it would take the line back. */
async function endWalk(pos: CursorPos, reason: string): Promise<void> {
  open.value = null;
  await focusCursor();
  if (reason === LEARN_HINT) focusLearn(pos);
  showHelpResult(reason);
}

function openField(pos: CursorPos): void {
  const reason = nothingToEdit(pos);
  if (reason) void endWalk(pos, reason);
  else open.value = { ...pos };
}

const SLOT_LOCKED = 'Slot is locked';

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
    showHelpError(SLOT_LOCKED);
    return;
  }
  await focusCursor();
  openField(cursor.value);
}

/** Sets or clears a field of the row under the cursor; false in a locked slot. */
function write({ row, col }: CursorPos, value: number): boolean {
  if (props.isLocked) {
    showHelpError(SLOT_LOCKED);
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

/** Shift+Backspace in the table: the field and those after it, or the whole row on its number. */
function clearAtCursor(): void {
  const { row, col } = cursor.value;
  if (col > 0) write(cursor.value, EMPTY_KEY);
  else if (props.isLocked) showHelpError(SLOT_LOCKED);
  else emit('clearRow', row);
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

function clickField(row: number, col: number, event: MouseEvent): void {
  if (mouse.takes(event, { row, col })) return;
  marking.end();
  cursor.value = { row, col };
  openField(cursor.value);
}

function clickNumber(row: number, event: MouseEvent): void {
  if (mouse.takes(event, { row, col: 0 })) return;
  marking.end();
  cursor.value = { row, col: 0 };
  emit('rowClick', row, event);
}

/** Enter: edits the field under the cursor; on the row number it selects the row, as a click does. */
function openAtCursor(event: KeyboardEvent): void {
  if (cursor.value.col === 0) emit('rowClick', cursor.value.row, event);
  else openField(cursor.value);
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

defineExpose({
  move, open: openAtCursor, openAt, clear: clearAtCursor, step, switchMode, markKey: marking.key, close,
  isEditing: () => open.value !== null,
  isMarking: () => mark.value !== null,
  runBlock: marking.run, shiftRows, endMark: marking.end,
});
</script>

<template>
  <div ref="root" class="mt-table" :class="{ 'mt-marking': mark }" @mousedown="mouse.down" @mouseover="mouse.over">
    <div v-for="row in rows" :key="row.index" class="mt-row" :data-row-index="row.index" :class="rowClass(row.index)">
      <MappingRowLine
        :row="row"
        :version="version"
        :display-row-index-as-hex="displayRowIndexAsHex"
        :cursor-col="cursor.row === row.index ? cursor.col : null"
        :open-col="open?.row === row.index ? open.col : null"
        :selected="selected === row.index"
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
      <div class="mt-learn"><slot name="beside" :row="row" /></div>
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

/* The Learn controls under their row, until they move to the Selection panel (plan 0005 step 6) */
.mt-learn {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px;
  white-space: nowrap;
  font-size: 12px;
}
</style>
